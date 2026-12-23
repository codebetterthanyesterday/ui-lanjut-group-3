import { email, image, nav, section, text, textarea, url } from './fields'

// Nama dashboard admin bukan bagian halaman pengunjung, jadi tidak diatur dari CMS.
export const ADMIN_NAME = "3's Admin"

export default {
  key: 'global',
  label: 'Global',
  description: 'Identitas situs, navigasi, footer, kontak, dan SEO bawaan.',
  sections: {
    identity: section('Identitas', {
      name: text('Nama situs', 40),
      wordmark: text('Wordmark footer', 12),
      tagline: textarea('Tagline', 160),
      note: text('Catatan footer', 80),
    }),
    contact: section('Kontak', {
      email: email('Email kontak'),
    }),
    social: section('Media sosial', {
      github: url('GitHub'),
      instagram: url('Instagram'),
      linkedin: url('LinkedIn'),
    }),
    nav: section('Navigasi', {
      header: nav('Menu header', ['about', 'team', 'projects', 'contact']),
      dock: nav('Dock HP', ['home', 'about', 'team', 'projects', 'contact']),
      admin_label: text('Label tombol admin', 24),
    }),
    footer: section('Footer', {
      explore_title: text('Judul kolom jelajah', 24),
      contact_title: text('Judul kolom hubungi', 24),
      team_title: text('Judul kolom tim', 24),
      contact_link: text('Tautan form kontak', 40),
      admin_link: text('Tautan masuk admin', 40),
      copyright: text('Hak cipta', 120),
    }),
    // SEO bawaan seluruh situs (E9-16). Halaman lain punya seksi SEO sendiri.
    seo: section('SEO bawaan', {
      title: text('Akhiran judul tab', 120, {
        hint: 'Mis. "Tim · <akhiran>". Kosongkan untuk memakai nama situs.',
      }),
      description: textarea('Deskripsi meta bawaan', 320, {
        hint: 'Dipakai halaman yang deskripsinya kosong. Idealnya 120 sampai 160 karakter.',
      }),
      image: image('Gambar berbagi bawaan', {
        hint: 'Dipakai halaman yang tidak punya gambar berbagi sendiri. Ideal 1200 x 630 piksel. Kosongkan untuk memakai gambar merek bawaan.',
      }),
    }),
  },
  defaults: {
    identity: {
      name: "3's Studio",
      wordmark: "3's.",
      tagline: 'Tugas besar Pengembangan UI Lanjut, dibuat sungguh-sungguh.',
      note: 'Pengembangan UI Lanjut',
    },
    contact: { email: 'halo@3s-studio.test' },
    social: { github: '', instagram: '', linkedin: '' },
    nav: {
      header: [
        { route: 'about', label: 'Tentang', visible: true },
        { route: 'team', label: 'Tim', visible: true },
        { route: 'projects', label: 'Karya', visible: true },
        { route: 'contact', label: 'Kontak', visible: true },
      ],
      dock: [
        { route: 'home', label: 'Beranda', visible: true },
        { route: 'about', label: 'Tentang', visible: true },
        { route: 'team', label: 'Tim', visible: true },
        { route: 'projects', label: 'Karya', visible: true },
        { route: 'contact', label: 'Kontak', visible: true },
      ],
      admin_label: 'Masuk admin',
    },
    footer: {
      explore_title: 'Jelajah',
      contact_title: 'Hubungi',
      team_title: 'Tim',
      contact_link: 'Form kontak',
      admin_link: 'Masuk admin',
      copyright: "© 2026 3's Studio",
    },
    seo: {
      title: '',
      description:
        'Portofolio tim 3’s Studio: enam mahasiswa yang merancang, membangun, dan menguji produk digital. Lihat karya, kenali anggota, dan cara kami bekerja.',
      image: { url: '', alt: '' },
    },
  },
}
