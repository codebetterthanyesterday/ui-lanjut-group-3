import { notFoundSection, section, seoSection, text } from './fields'

export default {
  key: 'project-detail',
  label: 'Detail proyek',
  route: 'project-detail',
  description: 'Judul blok, ajakan, dan teks saat proyek tidak ditemukan.',
  sections: {
    labels: section('Label', {
      tech: text('Judul teknologi', 40),
      team: text('Judul tim', 40),
      no_team: text('Saat belum ada anggota', 80),
      cta: text('Tombol ajakan', 60),
      related: text('Judul proyek terkait', 40),
      all_projects: text('Tautan semua karya', 30),
      gallery: text('Judul galeri', 40),
    }),
    not_found: notFoundSection(),
    seo: seoSection(),
  },
  defaults: {
    labels: {
      tech: 'Teknologi',
      team: 'Dikerjakan oleh',
      no_team: 'Belum ada anggota terhubung.',
      cta: 'Mau proyek seperti ini?',
      related: 'Proyek terkait',
      all_projects: 'Semua karya',
      gallery: 'Galeri',
    },
    not_found: {
      title: 'Proyek tidak ditemukan',
      text: 'Proyek “{slug}” tidak ada, masih draf, atau sudah dihapus.',
      button: 'Kembali ke karya',
      error_title: 'Gagal memuat detail proyek',
    },
    seo: { title: '', description: '', image: { url: '', alt: '' } },
  },
}
