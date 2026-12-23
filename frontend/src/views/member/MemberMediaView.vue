<script setup>
/** Pustaka pribadi anggota: gambar dan PDF milik sendiri. */
import MediaLibrary from '@/components/media/MediaLibrary.vue'
</script>

<template>
  <MediaLibrary endpoint="/member/media" pdf />
</template>
