import { section, seoSection, text, textarea } from './fields'

export default {
  key: 'not-found',
  label: 'Halaman 404',
  route: 'not-found',
  description: 'Pesan saat alamat tidak ada.',
  sections: {
    message: section('Pesan', {
      code: text('Kode', 8),
      title: text('Judul', 60),
      text: textarea('Kalimat', 200, { hint: '{alamat} diganti alamat yang dibuka.' }),
      button: text('Tombol', 30),
    }),
    seo: seoSection(),
  },
  defaults: {
    message: {
      code: '404',
      title: 'Halaman tidak ditemukan',
      text: 'Alamat {alamat} tidak ada atau sudah dipindahkan.',
      button: 'Ke beranda',
    },
    seo: { title: '', description: '', image: { url: '', alt: '' } },
  },
}
