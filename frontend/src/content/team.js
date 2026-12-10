import { heading, section, seoSection, statesSection, textarea } from './fields'

export default {
  key: 'team',
  label: 'Tim',
  route: 'team',
  description: 'Judul, kalimat pembuka, dan teks status daftar anggota.',
  sections: {
    intro: section('Pembuka', {
      ...heading(),
      lede: textarea('Kalimat pembuka', 200, {
        hint: 'Jumlah anggota yang menerima proyek ditambahkan otomatis di belakangnya.',
      }),
    }),
    states: statesSection(),
    seo: seoSection(),
  },
  defaults: {
    // Selama data anggota ada, judul berubah otomatis menjadi "Enam orang." dan seterusnya.
    intro: { title: 'Tim', title_thin: 'kami.', lede: 'Setiap orang punya peran yang jelas.' },
    states: {
      error_title: 'Gagal memuat anggota',
      empty_title: 'Belum ada anggota',
      empty_text: 'Tambahkan anggota dari dashboard admin.',
    },
    seo: { title: '', description: '', image: { url: '', alt: '' } },
  },
}
