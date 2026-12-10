<script setup>
/**
 * Avatar akun admin (E10-08): foto dari Media, atau inisial nama bernada lime bila kosong /
 * gagal dimuat (gaya avatar inisial yang sudah ada di menu admin dan MemberInitials).
 *
 * Props: user ({ name, avatar? }), size (px)
 */
import { computed } from 'vue'
import MediaImage from '@/components/MediaImage.vue'

const props = defineProps({
  user: { type: Object, default: null },
  size: { type: Number, default: 40 },
})

const initials = computed(() => {
  const words = (props.user?.name ?? 'Admin').trim().split(/\s+/).filter(Boolean)
  return words
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('')
})
</script>

<template>
  <span class="admin-avatar" :style="{ '--size': `${size}px` }" aria-hidden="true">
    <MediaImage :src="user?.avatar?.url || ''" alt="" tone="lime">
      <template #placeholder>
        <span class="initials" :data-initials="initials"></span>
      </template>
    </MediaImage>
  </span>
</template>

<style scoped>
/* Dekoratif: nama admin selalu tampil sebagai teks di dekatnya. */
.admin-avatar {
  position: relative;
  display: inline-block;
  flex: none;
  width: var(--size);
  height: var(--size);
  border-radius: 50%;
  overflow: hidden;
  background: var(--color-accent-lime);
}

.initials {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: var(--color-accent-lime);
  color: var(--color-on-accent);
  font-weight: var(--weight-black);
  font-size: calc(var(--size) * 0.38);
  letter-spacing: -0.02em;
}

.initials::before {
  content: attr(data-initials);
}
</style>
