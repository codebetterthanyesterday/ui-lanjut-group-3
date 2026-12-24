import {
  TONE_OPTIONS,
  heading,
  image,
  list,
  section,
  seoSection,
  select,
  text,
  textarea,
  thinText,
} from './fields'

export const SHAPE_OPTIONS = [
  { value: 'circle', label: 'Lingkaran' },
  { value: 'square', label: 'Persegi' },
  { value: 'triangle', label: 'Segitiga' },
]

export default {
  key: 'about',
  label: 'Tentang',
  route: 'about',
  description: 'Manifesto, nilai, foto tim, cara kerja, dan perjalanan tim.',
  layout: ['values', 'team_photo', 'steps', 'timeline'],
  sections: {
    intro: section('Pembuka', {
      ...heading(),
      manifesto: thinText('Manifesto', 500, { hint: 'Pilih kata, lalu tekan Huruf tipis.' }),
    }),
    values: section('Nilai', {
      ...heading(),
      items: list('Nilai', 6, {
        title: text('Nama nilai', 60, { required: true }),
        text: textarea('Penjelasan', 200),
        shape: select('Bentuk', SHAPE_OPTIONS),
        tone: select('Warna', TONE_OPTIONS),
      }),
    }),
    team_photo: section('Foto tim', {
      image: image('Foto', { hint: 'Kosongkan untuk menampilkan kolase avatar anggota.' }),
      caption: text('Keterangan', 120),
    }),
    steps: section('Cara kerja', {
      ...heading(),
      note: textarea('Catatan', 160),
      items: list('Tahap', 8, {
        title: text('Nama tahap', 40, { required: true }),
        text: textarea('Penjelasan', 200),
      }),
    }),
    timeline: section('Perjalanan', {
      ...heading(),
      items: list('Peristiwa', 20, {
        year: text('Tahun', 10, { required: true }),
        title: text('Judul', 60, { required: true }),
        text: textarea('Penjelasan', 200),
      }),
    }),
    seo: seoSection(),
  },
  defaults: {
    intro: {
      title: 'Tentang',
      title_thin: 'kami.',
      manifesto:
        'Kami percaya produk yang baik dimulai dari _pertanyaan_ yang tepat, lalu dirawat dengan kode yang _rapi._',
    },
    values: {
      // Judul seksi nilai tidak tampil di prototype; dipakai sebagai label aksesibel.
      title: 'Nilai',
      title_thin: 'kami',
      items: [
        {
          title: 'Mulai dari pengguna',
          text: 'Setiap fitur berawal dari tujuan pengguna yang jelas.',
          shape: 'circle',
          tone: 'sage',
        },
        {
          title: 'Rapi di dalam',
          text: 'Komponen kecil, nama yang jelas, dan test yang lolos.',
          shape: 'square',
          tone: 'blue',
        },
        {
          title: 'Terbuka soal progres',
          text: 'Status kerja selalu terlihat di GitHub Issues dan Projects.',
          shape: 'triangle',
          tone: 'lime',
        },
      ],
    },
    team_photo: {
      // TODO isi dari tim: taruh foto di frontend/public/images/ lalu isi url, mis. '/images/tim.jpg'.
      image: { url: '', alt: "Foto bersama enam anggota 3's Studio" },
      caption: "Tim 3's Studio, 2026",
    },
    steps: {
      title: 'Cara',
      title_thin: 'kerja',
      note: 'Empat tahap yang sama di setiap proyek.',
      items: [
        { title: 'Temukan', text: 'Wawancara singkat dan pemetaan user flow.' },
        { title: 'Rancang', text: 'Wireframe, prototype, dan uji cepat.' },
        { title: 'Bangun', text: 'Vue di depan, Laravel di belakang, satu PR per fitur.' },
        { title: 'Uji & rilis', text: 'Unit test, E2E, lalu rilis.' },
      ],
    },
    timeline: {
      title: 'Perjalanan',
      title_thin: '',
      // TODO isi dari tim: tahun dan peristiwa nyata.
      items: [
        {
          year: '2024',
          title: 'Tim terbentuk',
          text: 'Proyek pertama: Ruang Kelas untuk sekolah mitra.',
        },
        {
          year: '2025',
          title: 'Klien pertama',
          text: 'Sehatku dan Kopi Kala jadi proyek luar kampus pertama.',
        },
        {
          year: '2026',
          title: 'Portofolio ini',
          text: 'Vue 3 + Laravel dengan data dinamis dari API.',
        },
      ],
    },
    layout: { order: ['values', 'team_photo', 'steps', 'timeline'], hidden: [] },
    seo: { title: '', description: '', image: { url: '', alt: '' } },
  },
}
