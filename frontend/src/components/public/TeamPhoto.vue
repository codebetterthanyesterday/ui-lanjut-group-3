<script setup>
import { watchEffect } from 'vue'
import MemberAvatar from '@/components/MemberAvatar.vue'
import SkeletonBlock from '@/components/SkeletonBlock.vue'
import { useMembers } from '@/composables/useMembers'

/**
 * Foto tim di halaman Tentang.
 * Jika `src` diisi -> tampilkan foto asli. Jika kosong -> kolase avatar anggota dari API
 * sebagai pengganti sementara, dengan gaya kartu yang sama.
 */
const props = defineProps({
  src: { type: String, default: '' },
  alt: { type: String, default: 'Foto bersama anggota tim' },
  caption: { type: String, default: '' },
})

const { members, loading, loaded, fetchMembers } = useMembers()

// Foto bisa dikosongkan dari CMS kapan saja; kolase memuat anggota begitu dibutuhkan.
// Diminta sekali saja per komponen, supaya API yang galat tidak dipanggil berulang.
let requested = false
watchEffect(() => {
  if (props.src || requested || loaded.value) return
  requested = true
  fetchMembers()
})
</script>

<template>
  <figure class="team-photo">
    <img v-if="src" :src="src" :alt="alt" class="frame" loading="lazy" />

    <SkeletonBlock v-else-if="loading || !loaded" class="frame" />

    <div v-else class="frame collage" role="img" :aria-label="alt">
      <MemberAvatar v-for="m in members" :key="m.slug" :member="m" />
    </div>

    <figcaption v-if="caption">
      <span class="chip">{{ caption }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
.team-photo {
  position: relative;
  margin: 64px 0 0;
}

.frame {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 7;
  border-radius: 26px;
  object-fit: cover;
  overflow: hidden;
}

.collage {
  aspect-ratio: auto;
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  background: var(--color-surface-2);
}

/* Seperti lembar kontak foto: tiap anggota satu potret 5:6 */
.collage :deep(.av) {
  width: 100%;
  height: auto;
  aspect-ratio: 5 / 6;
}

figcaption {
  position: absolute;
  left: 18px;
  bottom: 18px;
}

.chip {
  display: inline-flex;
  align-items: center;
  height: 28px;
  padding: 0 11px;
  border-radius: var(--radius-pill);
  font-size: var(--text-xs);
  font-weight: 700;
  background: var(--palette-dark);
  color: var(--palette-lime);
}

@media (max-width: 900px) {
  .team-photo {
    margin-top: 40px;
  }

  img.frame {
    aspect-ratio: 4 / 3;
  }

  .collage {
    grid-auto-flow: row;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
