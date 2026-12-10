import { heading, list, section, seoSection, text, textarea } from './fields'

// Teks halaman Kontak, tiket sukses, dan Pesan saya (E9-10). Logika form, pilihan
// kebutuhan, dan validasinya tetap milik E6 (Rizki); CMS hanya mengubah kata-katanya.
export default {
  key: 'contact',
  label: 'Kontak',
  route: 'contact',
  description: 'Judul, kalimat form kontak, tiket terkirim, dan halaman Pesan saya.',
  sections: {
    intro: section('Pembuka', {
      ...heading(),
      lede: textarea('Kalimat pembuka', 240, { hint: 'Kosongkan bila tidak perlu.' }),
    }),
    form: section('Form kalimat', {
      greeting: text('Sapaan', 20),
      name_lead: text('Sebelum nama', 40),
      name_placeholder: text('Contoh nama', 30),
      email_lead: text('Sebelum email', 60),
      phone_lead: text('Sebelum nomor HP', 40),
      need_lead: text('Sebelum kebutuhan', 60),
      body_label: text('Label cerita', 40),
      body_placeholder: text('Contoh cerita', 160),
      send: text('Tombol kirim', 20),
      sending: text('Tombol saat mengirim', 20),
      ring: text('Teks melingkar tombol', 60),
      cancel: text('Tombol batal', 20),
      unavailable: text('Catatan anggota penuh', 160, {
        hint: '{nama} = anggota yang penuh, {tim} = nama situs.',
      }),
    }),
    flow: section('Alur pesan', {
      items: list('Langkah', 4, {
        title: text('Judul', 40, { required: true }),
        text: text('Penjelasan', 120),
      }),
    }),
    ticket: section('Tiket terkirim', {
      title: text('Judul', 40),
      lede: textarea('Kalimat', 240),
      home_button: text('Tombol beranda', 30),
      again_button: text('Tombol kirim lagi', 30),
      messages_button: text('Tombol Pesan saya', 30),
      error_title: text('Judul saat nomor tidak ditemukan', 60),
      empty_title: text('Judul saat tiket tidak ada', 60),
      empty_text: text('Teks saat tiket tidak ada', 160),
    }),
    messages: section('Pesan saya', {
      ...heading(),
      lede: textarea('Kalimat', 240),
      new_button: text('Tombol pesan baru', 30),
      empty_title: text('Judul saat kosong', 60),
      empty_text: text('Teks saat kosong', 160),
      empty_button: text('Tombol saat kosong', 30),
    }),
    seo: seoSection(),
  },
  defaults: {
    intro: {
      title: 'Halo,',
      title_thin: 'mari mulai.',
      lede: '',
    },
    form: {
      greeting: 'Halo',
      name_lead: 'nama saya',
      name_placeholder: 'nama lengkap',
      email_lead: 'Kamu bisa membalas ke',
      phone_lead: 'atau WhatsApp',
      need_lead: 'Saya butuh bantuan untuk',
      body_label: 'Ceritanya begini',
      body_placeholder: 'Masalah yang ingin diselesaikan, target waktu, dan kisaran anggaran.',
      send: 'Kirim',
      sending: 'Mengirim',
      ring: 'KIRIM PESAN · BALASAN 1-2 HARI ·',
      cancel: 'Batal',
      unavailable: '{nama} sedang penuh, jadi pesan diarahkan ke {tim}.',
    },
    flow: {
      items: [
        { title: 'Pesan masuk', text: 'Kamu langsung dapat nomor referensi.' },
        { title: 'Tim membaca', text: 'Status berubah jadi Dibaca di Pesan saya.' },
        { title: 'Kami membalas', text: 'Balasan muncul di Pesan saya.' },
      ],
    },
    ticket: {
      title: 'Terkirim!',
      lede: 'Simpan nomor referensi ini. Status balasan bisa kamu pantau kapan saja di halaman Pesan saya.',
      home_button: 'Ke beranda',
      again_button: 'Kirim pesan lagi',
      messages_button: 'Lihat pesan saya',
      error_title: 'Tiket tidak ditemukan',
      empty_title: 'Tiket tidak tersedia',
      empty_text: 'Periksa kembali nomor referensi pesanmu.',
    },
    messages: {
      title: 'Pesan',
      title_thin: 'saya.',
      lede: 'Tiket pesan yang kamu kirim dari perangkat ini, lengkap dengan statusnya.',
      new_button: 'Pesan baru',
      empty_title: 'Belum ada tiket',
      empty_text: 'Pesan yang kamu kirim lewat form kontak akan muncul di sini sebagai tiket.',
      empty_button: 'Kirim pesan pertama',
    },
    seo: { title: '', description: '', image: { url: '', alt: '' } },
  },
}
