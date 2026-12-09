import { heading, section, seoSection, textarea } from './fields'

// Isian form, tiket, dan Pesan saya ditambahkan di E9-10 setelah E6-02/E6-03/E6-09 (Rizki) merged.
export default {
  key: 'contact',
  label: 'Kontak',
  route: 'contact',
  description: 'Judul dan kalimat pembuka halaman kontak.',
  sections: {
    intro: section('Pembuka', {
      ...heading(),
      lede: textarea('Kalimat pembuka', 240),
    }),
    seo: seoSection(),
  },
  defaults: {
    intro: {
      title: 'Kontak',
      title_thin: '',
      lede: 'Kirim pesan atau ajakan kolaborasi kepada tim.',
    },
    seo: { title: '', description: '' },
  },
}
