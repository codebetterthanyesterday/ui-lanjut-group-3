<script setup>
/**
 * Avatar anggota (E10-02). Bila anggota punya foto dari Media, foto ditampilkan lewat
 * MediaImage (lazy, object-fit cover). Tanpa foto, atau saat foto gagal dimuat, yang tampil
 * avatar inisial bernada tone (MemberInitials), jadi tampilan tetap rapi.
 *
 * Props sama seperti sebelumnya: member ({ name, slug, tone, photo? }), round.
 * Ukuran dan sudut diatur pemakai lewat class `.av`, seperti avatar inisial.
 */
import { computed } from 'vue'
import MediaImage from '@/components/MediaImage.vue'
import MemberInitials from '@/components/MemberInitials.vue'

const props = defineProps({
  member: { type: Object, default: null },
  round: { type: Boolean, default: false },
})

const photoUrl = computed(() => props.member?.photo?.url || '')
const alt = computed(() => props.member?.photo?.alt || props.member?.name || '')
</script>

<template>
  <MemberInitials v-if="!photoUrl" :member="member" :round="round" />
  <span v-else class="av av-photo" :class="{ round }">
    <MediaImage :src="photoUrl" :alt="alt" :tone="member?.tone">
      <template #placeholder>
        <MemberInitials :member="member" :round="round" />
      </template>
    </MediaImage>
  </span>
</template>

<style scoped>
.av-photo {
  position: relative;
  display: block;
  overflow: hidden;
  /* Sama dengan viewBox avatar inisial (100 x 120) bila pemakai tidak mengatur tinggi. */
  aspect-ratio: 100 / 120;
}

.av-photo.round {
  border-radius: 50%;
}

.av-photo :deep(.ph svg) {
  width: 100%;
  height: 100%;
}
</style>
