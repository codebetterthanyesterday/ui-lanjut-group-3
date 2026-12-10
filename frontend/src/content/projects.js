import { heading, section, seoSection, statesSection, text, textarea } from './fields'

export default {
  key: 'projects',
  label: 'Karya',
  route: 'projects',
  description: 'Judul katalog, kotak cari, filter, dan teks status daftar proyek.',
  sections: {
    intro: section('Pembuka', {
      ...heading(),
      lede: textarea('Kalimat pembuka', 200, {
        hint: 'Kosongkan untuk memakai jumlah proyek terbit secara otomatis.',
      }),
    }),
    filter: section('Cari & filter', {
      search_placeholder: text('Placeholder cari', 60),
      all_label: text('Label filter semua', 24),
      no_match_title: text('Judul saat tidak cocok', 80),
      no_match_text: textarea('Kalimat saat tidak cocok', 200),
      clear_label: text('Tombol hapus filter', 30),
    }),
    states: statesSection(),
    seo: seoSection(),
  },
  defaults: {
    intro: { title: 'Karya', title_thin: 'kami.', lede: '' },
    filter: {
      search_placeholder: 'Cari proyek atau teknologi',
      all_label: 'Semua',
      no_match_title: 'Proyek tidak ditemukan',
      no_match_text: 'Belum ada proyek yang cocok dengan pencarian atau kategori yang dipilih.',
      clear_label: 'Hapus filter',
    },
    states: {
      error_title: 'Gagal memuat karya',
      empty_title: 'Belum ada karya',
      empty_text: 'Karya yang sudah diterbitkan akan muncul di sini.',
    },
    seo: { title: '', description: '', image: { url: '', alt: '' } },
  },
}
