<?php

namespace Tests\Unit;

use App\Support\RichText;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class RichTextTest extends TestCase
{
    public static function formats(): array
    {
        return [
            'judul' => ['## Masalah', '<h2>Masalah</h2>'],
            'subjudul' => ['### Rincian', '<h3>Rincian</h3>'],
            'tebal' => ['**kuat**', '<p><strong>kuat</strong></p>'],
            'miring' => ['*pelan*', '<p><em>pelan</em></p>'],
            'daftar' => ["- satu\n- dua", "<ul>\n<li>satu</li>\n<li>dua</li>\n</ul>"],
            'daftar bernomor' => ["1. satu\n2. dua", "<ol>\n<li>satu</li>\n<li>dua</li>\n</ol>"],
            'kutipan' => ['> kata', "<blockquote>\n<p>kata</p>\n</blockquote>"],
            'kode sebaris' => ['`npm`', '<p><code>npm</code></p>'],
            'kode blok' => ["```\na < b\n```", "<pre><code>a &lt; b\n</code></pre>"],
            'garis pemisah' => ['---', '<hr />'],
            'teks polos' => ['Cerita biasa.', '<p>Cerita biasa.</p>'],
            'baris baru tunggal' => ["satu\ndua", "<p>satu<br />\ndua</p>"],
            'paragraf' => ["satu\n\ndua", "<p>satu</p>\n<p>dua</p>"],
            'tautan luar' => ['[web](https://example.com)', '<p><a target="_blank" rel="noopener noreferrer" href="https://example.com">web</a></p>'],
            'tautan email' => ['[surel](mailto:a@example.com)', '<p><a href="mailto:a@example.com">surel</a></p>'],
            'tautan situs' => ['[karya](/projects)', '<p><a href="/projects">karya</a></p>'],
        ];
    }

    #[DataProvider('formats')]
    public function test_format_menjadi_html(string $markdown, string $html): void
    {
        $this->assertSame($html, RichText::toHtml($markdown));
    }

    /** Contoh yang sama dipakai test editor (markdown.spec.js), supaya yang ditulis dan yang tampil tetap sama. */
    public static function parity(): array
    {
        $cases = json_decode(file_get_contents(__DIR__.'/../Fixtures/rich-text.json'), true);

        return array_combine(array_column($cases, 'nama'), array_map(fn ($c) => [$c['markdown'], $c['html']], $cases));
    }

    #[DataProvider('parity')]
    public function test_hasil_editor_tampil_sama(string $markdown, string $html): void
    {
        $this->assertSame($html, RichText::toHtml($markdown));
    }

    public function test_judul_saja_belum_dihitung_sebagai_isi(): void
    {
        foreach ([null, '', "  \n", "## Latar belakang\n\n## Hasil", "#\r\n### a"] as $empty) {
            $this->assertFalse(RichText::hasContent($empty));
        }
        foreach (['Cerita', "## Hasil\n\nAda", '#tagar', '\# a', "## a\n- b"] as $filled) {
            $this->assertTrue(RichText::hasContent($filled));
        }
    }

    public function test_isi_kosong_menjadi_null(): void
    {
        foreach ([null, '', "  \n ", '[a]: https://example.com'] as $kosong) {
            $this->assertNull(RichText::toHtml($kosong));
        }
    }

    public function test_html_mentah_hanya_tampil_sebagai_teks(): void
    {
        $html = RichText::toHtml("<script>alert(1)</script>\n\nHalo <b onclick=\"x()\">a</b> <img src=x onerror=alert(1)>");

        $this->assertStringContainsString('&lt;script&gt;', $html);
        $this->assertStringContainsString('&lt;img src=x onerror=alert(1)&gt;', $html);
        $this->assertDoesNotMatchRegularExpression('~<(script|img|b)\b~i', $html);
    }

    public static function unsafeLinks(): array
    {
        return array_map(fn ($markdown) => [$markdown], [
            'javascript' => '[klik](javascript:alert(1))',
            'huruf campur' => '[klik](JaVaScRiPt:alert(1))',
            'entitas' => '[klik](&#106;avascript:alert(1))',
            'tab di skema' => '[klik](java&#9;script:alert(1))',
            'autolink' => '<javascript:alert(1)>',
            'rujukan' => "[klik][x]\n\n[x]: javascript:alert(1)",
            'data html' => '[klik](data:text/html;base64,PHNjcmlwdD4=)',
            'data gambar' => '[klik](data:image/png;base64,AAAA)',
            'vbscript' => '[klik](vbscript:x)',
            'berkas' => '[klik](file:///etc/passwd)',
        ]);
    }

    #[DataProvider('unsafeLinks')]
    public function test_tautan_berbahaya_menyisakan_teks(string $markdown): void
    {
        $html = RichText::toHtml($markdown);

        $this->assertNotNull($html);
        $this->assertStringNotContainsString('<a', $html);
        $this->assertStringNotContainsString('href', $html);
    }

    public function test_atribut_tidak_bisa_disisipkan_lewat_tautan(): void
    {
        $this->assertSame(
            '<p><a target="_blank" rel="noopener noreferrer" href="https://example.com/%22onmouseover=%22x" title="judul&quot; onclick=&quot;x">a</a></p>',
            RichText::toHtml('[a](https://example.com/"onmouseover="x "judul\" onclick=\"x")'),
        );
    }

    public function test_gambar_markdown_menyisakan_teks_alternatif(): void
    {
        $this->assertSame('<p>Lihat denah <strong>baru</strong> ini</p>', RichText::toHtml('Lihat ![denah **baru**](https://example.com/a.png) ini'));
        $this->assertSame(
            '<p><a target="_blank" rel="noopener noreferrer" href="https://example.com">logo</a></p>',
            RichText::toHtml('[![logo](https://example.com/a.png)](https://example.com)'),
        );
    }

    public function test_sarang_dalam_dibatasi(): void
    {
        $this->assertLessThanOrEqual(20, substr_count(RichText::toHtml(str_repeat('> ', 500).'dalam'), '<blockquote>'));
    }
}
