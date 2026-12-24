// Pembuat skema isian CMS. Setiap isian punya `type` (menentukan komponen di editor
// lewat <component :is>), `label`, dan batas yang sama dengan aturan Laravel
// (backend/app/Support/PageContentRules.php). Ubah keduanya bersamaan.

export const text = (label, max, opts = {}) => ({ type: 'text', label, max, ...opts })
export const textarea = (label, max, opts = {}) => ({ type: 'textarea', label, max, ...opts })
/** Satu paragraf dengan tombol Huruf tipis; tersimpan sebagai teks berpenanda _kata_ (thin.js). */
export const thinText = (label, max, opts = {}) => ({ type: 'thin', label, max, ...opts })
export const number = (label, min, max, opts = {}) => ({ type: 'number', label, min, max, ...opts })
export const email = (label, opts = {}) => ({ type: 'email', label, max: 254, ...opts })
export const url = (label, opts = {}) => ({ type: 'url', label, max: 500, ...opts })

/** Gambar {url, alt}. Editor memakai ImageUploader (E4-04) lewat cms/fields/ImageField.vue. */
export const image = (label, opts = {}) => ({ type: 'image', label, ...opts })

/** Pilihan dari daftar tetap, mis. warna atau bentuk. */
export const select = (label, options, opts = {}) => ({ type: 'select', label, options, ...opts })

/** Daftar teks pendek (ChipInput), mis. kata berganti atau tag. */
export const tags = (label, max, itemMax, opts = {}) => ({
  type: 'tags',
  label,
  max,
  itemMax,
  ...opts,
})

/** Daftar slug anggota (pilih dari anggota yang ada). */
export const members = (label, max, opts = {}) => ({ type: 'members', label, max, ...opts })

/** Daftar objek (RepeaterField). `fields` adalah skema satu item. */
export const list = (label, max, fields, opts = {}) => ({
  type: 'list',
  label,
  max,
  fields,
  ...opts,
})

/** Menu navigasi: rute tetap, hanya label, urutan, dan tampil yang bisa diubah. */
export const nav = (label, routes, opts = {}) => ({ type: 'nav', label, routes, ...opts })

export const section = (label, fields, opts = {}) => ({ label, fields, ...opts })

/** Judul dua baris ala prototype: baris tebal lalu baris tipis. */
export const heading = () => ({
  title: text('Judul', 40),
  title_thin: text('Judul baris tipis', 40),
})

/** Gambar berbagi / Open Graph (E10-04): tampil saat tautan dibagikan ke WhatsApp, X, dsb. */
export const SEO_IMAGE_HINT =
  'Tampil saat tautan dibagikan. Ideal 1200 x 630 piksel. Kosongkan untuk memakai gambar bawaan.'

export const seoSection = () =>
  section('SEO', {
    title: text('Judul tab', 120, { hint: 'Tampil di tab browser dan hasil pencarian.' }),
    description: textarea('Deskripsi meta', 320, { hint: 'Idealnya 120 sampai 160 karakter.' }),
    image: image('Gambar berbagi', { hint: SEO_IMAGE_HINT }),
  })

export const notFoundSection = () =>
  section('Saat tidak ditemukan', {
    title: text('Judul', 60),
    text: textarea('Kalimat', 200, { hint: '{slug} diganti alamat yang dicari.' }),
    button: text('Tombol kembali', 30),
    error_title: text('Judul saat gagal memuat', 80),
  })

export const statesSection = () =>
  section('Teks status daftar', {
    error_title: text('Judul saat gagal memuat', 80),
    empty_title: text('Judul saat kosong', 80),
    empty_text: textarea('Kalimat saat kosong', 200),
  })

export const TONE_OPTIONS = [
  { value: 'blue', label: 'Biru' },
  { value: 'sage', label: 'Hijau sage' },
  { value: 'lime', label: 'Lime' },
]
