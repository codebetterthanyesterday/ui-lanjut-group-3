import { notFoundSection, section, seoSection, text } from './fields'

export default {
  key: 'member-detail',
  label: 'Detail anggota',
  route: 'member-detail',
  description: 'Label tab, judul blok, tombol, dan teks saat profil tidak ditemukan.',
  sections: {
    labels: section('Label', {
      about_tab: text('Tab tentang', 24),
      projects_tab: text('Tab proyek', 24),
      experiences_tab: text('Tab pengalaman', 24),
      skills: text('Judul keahlian', 40),
      links: text('Judul tautan', 40),
      contact_button: text('Tombol hubungi', 40, { hint: '{nama} diganti nama depan anggota.' }),
      unavailable: text('Status sibuk', 60),
    }),
    not_found: notFoundSection(),
    seo: seoSection(),
  },
  defaults: {
    labels: {
      about_tab: 'Tentang',
      projects_tab: 'Proyek',
      experiences_tab: 'Pengalaman',
      skills: 'Keahlian',
      links: 'Tautan',
      contact_button: 'Hubungi {nama}',
      unavailable: 'Sedang tidak menerima proyek',
    },
    not_found: {
      title: 'Anggota tidak ditemukan',
      text: 'Profil “{slug}” tidak ada di tim. Mungkin sudah dihapus atau tautannya salah.',
      button: 'Kembali ke tim',
      error_title: 'Gagal memuat profil',
    },
    seo: { title: '', description: '', image: { url: '', alt: '' } },
  },
}
