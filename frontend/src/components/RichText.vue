<script setup>
/**
 * Menampilkan isian berformat dari API (E14-02).
 * `html` hanya untuk kolom `*_html` buatan backend, `text` untuk nilai aslinya sebagai cadangan.
 *
 * `html` aman dipasang lewat v-html karena App\Support\RichText meng-escape HTML mentah dan
 * membatasi tautan. Jangan pernah mengisinya dengan teks langsung dari pengguna.
 */
import '@/assets/rich-text.css'

defineProps({
  html: { type: String, default: '' },
  text: { type: String, default: '' },
})
</script>

<template>
  <div v-if="html" class="rich-text" v-html="html"></div>
  <p v-else-if="text" class="rich-text plain">{{ text }}</p>
</template>

<style scoped>
.plain {
  white-space: pre-line;
}
</style>
