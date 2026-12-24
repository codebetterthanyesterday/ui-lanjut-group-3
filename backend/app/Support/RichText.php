<?php

namespace App\Support;

use League\CommonMark\Environment\Environment;
use League\CommonMark\Event\DocumentParsedEvent;
use League\CommonMark\Extension\CommonMark\CommonMarkCoreExtension;
use League\CommonMark\Extension\CommonMark\Node\Inline\Image;
use League\CommonMark\Extension\CommonMark\Node\Inline\Link;
use League\CommonMark\MarkdownConverter;
use League\CommonMark\Node\Node;

/**
 * Ubah Markdown dari isian richtext menjadi HTML yang aman ditampilkan (E14-01).
 * Hasilnya hanya untuk respons; yang disimpan selalu Markdown aslinya.
 */
class RichText
{
    /** Hanya tautan web, email, dan alamat di situs ini. Skema lain (javascript, data, file) ditolak. */
    private const SAFE_URL = '~^(https?://|mailto:|/|#)~i';

    private static ?MarkdownConverter $converter = null;

    public static function toHtml(?string $markdown): ?string
    {
        if (blank($markdown)) {
            return null;
        }

        return trim(self::converter()->convert($markdown)->getContent()) ?: null;
    }

    /** Judul saja, misalnya kerangka yang belum diisi, belum dihitung sebagai isi. Sama dengan hasContent di frontend. */
    public static function hasContent(?string $markdown): bool
    {
        return filled(preg_replace('/^ {0,3}#{1,6}(\s.*)?$/m', '', $markdown ?? ''));
    }

    /** Tambahkan pasangan `{kolom}_html` untuk kolom Markdown yang ada di data. */
    public static function append(array $data, string $field): array
    {
        return array_key_exists($field, $data) ? $data + ["{$field}_html" => self::toHtml($data[$field])] : $data;
    }

    private static function converter(): MarkdownConverter
    {
        if (self::$converter) {
            return self::$converter;
        }

        $environment = new Environment([
            'html_input' => 'escape',
            'allow_unsafe_links' => false,
            'max_nesting_level' => 20,
            // Teks polos lama memakai baris baru biasa, jadi baris baru tunggal tetap terlihat.
            'renderer' => ['soft_break' => "<br />\n"],
        ]);
        $environment->addExtension(new CommonMarkCoreExtension);
        $environment->addEventListener(DocumentParsedEvent::class, self::clean(...));

        return self::$converter = new MarkdownConverter($environment);
    }

    private static function clean(DocumentParsedEvent $event): void
    {
        foreach (iterator_to_array($event->getDocument()->iterator(), false) as $node) {
            if ($node instanceof Image || ($node instanceof Link && ! preg_match(self::SAFE_URL, $node->getUrl()))) {
                self::unwrap($node);
            } elseif ($node instanceof Link && preg_match('~^(https?:)?//~i', $node->getUrl())) {
                $node->data->set('attributes/target', '_blank');
                $node->data->set('attributes/rel', 'noopener noreferrer');
            }
        }
    }

    /** Gambar dan tautan yang ditolak menyisakan teksnya saja. */
    private static function unwrap(Node $node): void
    {
        foreach ([...$node->children()] as $child) {
            $node->insertBefore($child);
        }
        $node->detach();
    }
}
