// Konten halaman Tentang. TODO isi dari tim: foto tim dan perjalanan (tahun & peristiwa nyata).
export const ABOUT = {
  // Taruh foto di frontend/public/images/ lalu isi src, mis. '/images/tim.jpg'.
  // Selama kosong, halaman menampilkan kolase avatar anggota dari API.
  teamPhoto: {
    src: '',
    alt: "Foto bersama enam anggota 3's Studio",
    caption: "Tim 3's Studio, 2026",
  },
  values: [
    {
      title: 'Mulai dari pengguna',
      text: 'Setiap fitur berawal dari tujuan pengguna yang jelas.',
      shape: 'M28 4a24 24 0 1 1 0 48 24 24 0 0 1 0-48z',
      tone: 'sage',
    },
    {
      title: 'Rapi di dalam',
      text: 'Komponen kecil, nama yang jelas, dan test yang lolos.',
      shape: 'M8 8h40v40H8z',
      tone: 'blue',
    },
    {
      title: 'Terbuka soal progres',
      text: 'Status kerja selalu terlihat di GitHub Issues dan Projects.',
      shape: 'M28 4l24 44H4z',
      tone: 'lime',
    },
  ],
  steps: [
    ['Temukan', 'Wawancara singkat dan pemetaan user flow.'],
    ['Rancang', 'Wireframe, prototype, dan uji cepat.'],
    ['Bangun', 'Vue di depan, Laravel di belakang, satu PR per fitur.'],
    ['Uji & rilis', 'Unit test, E2E, lalu rilis.'],
  ],
  timeline: [
    ['2024', 'Tim terbentuk', 'Proyek pertama: Ruang Kelas untuk sekolah mitra.'],
    ['2025', 'Klien pertama', 'Sehatku dan Kopi Kala jadi proyek luar kampus pertama.'],
    ['2026', 'Portofolio ini', 'Vue 3 + Laravel dengan data dinamis dari API.'],
  ],
}
