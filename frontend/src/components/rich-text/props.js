/** Prop bersama RichTextEditor, inti editornya, dan isian cadangannya. */
export const editorProps = {
  /** Isi sebagai Markdown. */
  modelValue: { type: String, default: '' },
  /** Id area edit, biasanya dari slot FormField. */
  id: { type: String, default: undefined },
  /** Nama untuk pembaca layar bila editor dipakai tanpa FormField. */
  label: { type: String, default: '' },
  invalid: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
  placeholder: { type: String, default: '' },
  /** Batas panjang Markdown, sama dengan aturan `max` di backend. 0 berarti tanpa penghitung. */
  maxLength: { type: Number, default: 0 },
  /** Daftar judul untuk tombol "Pakai kerangka", yang hanya tampil selama isi masih kosong. */
  outline: { type: Array, default: () => [] },
  disabled: { type: Boolean, default: false },
  /** `full` untuk cerita panjang, `compact` untuk isian singkat, `thin` untuk teks CMS _tipis_. */
  mode: {
    type: String,
    default: 'full',
    validator: (value) => ['full', 'compact', 'thin'].includes(value),
  },
}
