<script setup>
/** Pustaka gambar bersama untuk proyek, anggota, dan halaman (E5). */
import MediaLibrary from '@/components/media/MediaLibrary.vue'
</script>

<template>
  <MediaLibrary
    endpoint="/admin/media"
    hint="Gambar yang diunggah di sini atau di editor proyek, anggota, dan halaman muncul di sini."
  />
</template>
