<?php

namespace App\Support;

use App\Models\Media;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

/**
 * Satu jalur simpan dan hapus berkas media untuk panel Admin dan Anggota.
 * Berkas dan baris database selalu seiring: bila salah satu gagal, keduanya dibatalkan.
 */
class MediaFiles
{
    /** Batas piksel agar gambar kecil di disk tetapi raksasa di memori tidak menjatuhkan server. */
    private const MAX_PIXELS = 40_000_000;

    public static function store(UploadedFile $file, string $disk, string $directory, ?string $altText, ?int $userId = null): Media
    {
        $mime = $file->getMimeType() ?: 'application/octet-stream';
        $isImage = str_starts_with($mime, 'image/');
        [$contents, $width, $height] = $isImage
            ? self::cleanImage($file, $mime)
            : [$file->getContent(), null, null];

        $path = $directory.'/'.$file->hashName();
        if (! Storage::disk($disk)->put($path, $contents)) {
            throw new RuntimeException('Berkas media gagal ditulis ke penyimpanan.');
        }

        try {
            $media = new Media([
                'disk' => $disk,
                'path' => $path,
                'original_name' => mb_substr($file->getClientOriginalName(), 0, 255),
                'mime_type' => $mime,
                'size' => strlen($contents),
                'alt_text' => $altText,
                'width' => $width,
                'height' => $height,
            ]);
            $media->user_id = $userId;
            $media->save();
        } catch (Throwable $e) {
            Storage::disk($disk)->delete($path);
            throw $e;
        }

        return $media;
    }

    /**
     * Hapus media yang tidak dipakai. Media yang hanya tersisa di riwayat boleh dihapus
     * bila $force (pemakai sudah diperingatkan); yang masih aktif dipakai selalu ditolak 409.
     */
    public static function delete(Media $media, bool $force = false): void
    {
        DB::transaction(function () use ($media, $force): void {
            $media = Media::lockForUpdate()->findOrFail($media->id);
            $usages = MediaUsage::for($media);
            $active = array_filter($usages, fn (array $usage) => $usage['scope'] === MediaUsage::ACTIVE);

            if ($active || ($usages && ! $force)) {
                abort(response()->json([
                    'message' => $active
                        ? 'Media masih digunakan. Lepas dulu dari tempat pemakaiannya.'
                        : 'Media masih tercatat di riwayat. Versi lama akan tampil tanpa berkas ini.',
                    'usages' => $usages,
                    'can_force' => ! $active,
                ], 409));
            }

            $media->delete();
            $storage = Storage::disk($media->disk);
            if ($storage->exists($media->path) && ! $storage->delete($media->path)) {
                throw new RuntimeException('Berkas media gagal dihapus dari penyimpanan.');
            }
        });
    }

    /**
     * Gambar ditulis ulang lewat GD: membuktikan gambar bisa dibaca, membuang metadata
     * (termasuk lokasi GPS), dan menerapkan orientasi kamera.
     *
     * @return array{string, int, int}
     */
    private static function cleanImage(UploadedFile $file, string $mime): array
    {
        $path = $file->getRealPath();
        $dimensions = @getimagesize($path);
        if (! $dimensions) {
            self::reject('Gambar rusak atau tidak bisa dibaca.');
        }
        if ($dimensions[0] * $dimensions[1] > self::MAX_PIXELS) {
            self::reject('Dimensi gambar terlalu besar, maksimal 40 megapiksel.');
        }
        self::allowMemory();

        $image = @match ($mime) {
            'image/jpeg' => imagecreatefromjpeg($path),
            'image/png' => imagecreatefrompng($path),
            'image/webp' => imagecreatefromwebp($path),
            default => false,
        };
        if (! $image) {
            self::reject('Gambar rusak atau tidak bisa dibaca. WebP animasi tidak didukung.');
        }

        if ($mime === 'image/jpeg') {
            $image = self::applyOrientation($image, $path);
        } else {
            if ($mime === 'image/webp') {
                imagepalettetotruecolor($image);
            }
            imagealphablending($image, false);
            imagesavealpha($image, true);
        }

        ob_start();
        $written = match ($mime) {
            'image/jpeg' => imagejpeg($image, null, 90),
            'image/png' => imagepng($image, null, 9),
            'image/webp' => imagewebp($image, null, 90),
        };
        $contents = (string) ob_get_clean();
        if (! $written || $contents === '') {
            throw new RuntimeException('Gambar gagal diproses.');
        }

        return [$contents, imagesx($image), imagesy($image)];
    }

    private static function applyOrientation(\GdImage $image, string $path): \GdImage
    {
        $exif = function_exists('exif_read_data') ? @exif_read_data($path) : false;
        $orientation = (int) ($exif['Orientation'] ?? 1);

        if (in_array($orientation, [2, 5, 7], true)) {
            imageflip($image, IMG_FLIP_HORIZONTAL);
        } elseif ($orientation === 4) {
            imageflip($image, IMG_FLIP_VERTICAL);
        }
        // imagerotate berputar berlawanan arah jarum jam.
        $angle = match ($orientation) {
            3 => 180,
            5, 8 => 90,
            6, 7 => 270,
            default => 0,
        };

        return $angle ? imagerotate($image, $angle, 0) : $image;
    }

    private static function allowMemory(): void
    {
        $limit = ini_parse_quantity((string) ini_get('memory_limit'));
        if ($limit > 0 && $limit < 512 * 1024 * 1024) {
            ini_set('memory_limit', '512M');
        }
    }

    private static function reject(string $message): never
    {
        throw ValidationException::withMessages(['file' => $message]);
    }
}
