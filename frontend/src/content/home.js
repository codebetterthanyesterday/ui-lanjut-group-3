import {
  heading,
  image,
  list,
  members,
  number,
  section,
  seoSection,
  tags,
  text,
  textarea,
} from './fields'

export default {
  key: 'home',
  label: 'Beranda',
  route: 'home',
  description: 'Hero, pita anggota, teknologi, karya pilihan, layanan, dan ajakan kontak.',
  // Seksi yang bisa diurutkan dan disembunyikan (E9-14). Hero selalu paling atas.
  layout: ['members', 'stack', 'featured', 'services', 'contact_cta'],
  sections: {
    hero: section('Hero', {
      title_lead: text('Judul awal', 24),
      words: tags('Kata berganti', 8, 24, { hint: 'Berganti otomatis setelah judul awal.' }),
      title_thin: text('Judul baris tipis', 40),
      title_tail: text('Judul akhir', 60),
      lede: textarea('Kalimat pembuka', 400),
      cities: tags('Kota', 8, 40),
      since: number('Tahun mulai', 1990, 2100),
      primary_cta: text('Tombol utama', 30),
      secondary_cta: text('Tombol kedua', 30),
      image: image('Gambar hero', {
        hint: 'Opsional. Tampil sebagai foto lebar di bawah judul. Ideal 2400 x 1000 piksel; kosongkan untuk hero tanpa gambar.',
      }),
    }),
    members: section('Pita anggota', {
      error_title: text('Judul saat gagal memuat', 80),
      empty_title: text('Judul saat kosong', 80),
    }),
    stack: section('Teknologi berjalan', {
      items: tags('Teknologi', 24, 40),
    }),
    featured: section('Karya pilihan', {
      ...heading(),
      note: textarea('Catatan', 160),
      cta: text('Tautan semua karya', 30),
    }),
    services: section('Layanan', {
      ...heading(),
      subtitle: textarea('Subjudul', 160),
      items: list('Layanan', 6, {
        title: text('Nama layanan', 60, { required: true }),
        text: textarea('Penjelasan', 240),
        who: members('Pengampu', 6),
        tags: tags('Tag', 6, 30),
      }),
    }),
    contact_cta: section('Ajakan kontak', {
      kicker: text('Kalimat kecil', 60),
      ...heading(),
      text: textarea('Kalimat', 200),
      button: text('Tombol', 30),
    }),
    seo: seoSection(),
  },
  defaults: {
    hero: {
      title_lead: 'Kami',
      words: ['merancang', 'membangun', 'menguji', 'merawat'],
      title_thin: 'produk digital',
      title_tail: 'yang enak dipakai.',
      lede: "3's Studio adalah enam mahasiswa dengan peran berbeda. Kami mengerjakan riset, desain, frontend Vue, backend Laravel, sampai pengujian.",
      // TODO isi dari tim: kota dan tahun mulai yang sebenarnya.
      cities: ['Bandung', 'Yogyakarta', 'Malang', 'Surabaya', 'Semarang'],
      since: 2024,
      primary_cta: 'Lihat karya',
      secondary_cta: 'Ngobrol dulu',
      image: { url: '', alt: '' },
    },
    members: {
      error_title: 'Gagal memuat anggota',
      empty_title: 'Belum ada anggota',
    },
    stack: {
      items: [
        'Vue 3',
        'Laravel',
        'Figma',
        'Composable',
        'REST API',
        'Sanctum',
        'Vitest',
        'Playwright',
        'GitHub',
      ],
    },
    featured: {
      title: 'Karya',
      title_thin: 'pilihan',
      note: 'Dipilih tim dari dashboard admin. Scroll, kartunya akan menumpuk.',
      cta: 'Semua karya',
    },
    services: {
      title: 'Yang kami',
      title_thin: 'kerjakan',
      subtitle: 'Tiga keahlian yang saling menyambung di setiap proyek.',
      items: [
        {
          title: 'Riset & UI/UX',
          text: 'User flow, wireframe, prototype, dan design system yang siap diterjemahkan ke kode.',
          who: [],
          tags: ['Figma', 'User flow', 'Design token'],
        },
        {
          title: 'Frontend Vue',
          text: 'Komponen reusable, routing, state dengan composable, dan transisi yang halus.',
          who: [],
          tags: ['Vue 3', 'Vue Router', 'Composable'],
        },
        {
          title: 'Backend & QA',
          text: 'REST API Laravel, autentikasi Sanctum, unit test, dan end-to-end test.',
          who: [],
          tags: ['Laravel', 'Sanctum', 'Playwright'],
        },
      ],
    },
    contact_cta: {
      kicker: 'Punya ide yang mau diwujudkan?',
      title: 'Ayo',
      title_thin: 'ngobrol.',
      text: 'Ceritakan kebutuhanmu dalam satu kalimat. Kami balas dalam 1 sampai 2 hari kerja.',
      button: 'Mulai menulis',
    },
    layout: { order: ['members', 'stack', 'featured', 'services', 'contact_cta'], hidden: [] },
    seo: {
      title: '',
      description: '',
      image: { url: '', alt: '' },
    },
  },
}
