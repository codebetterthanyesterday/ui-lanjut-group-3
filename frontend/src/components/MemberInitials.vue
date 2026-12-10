<script setup>
import { computed } from 'vue'

/**
 * Avatar ilustrasi anggota: inisial besar di atas warna nada (tone) anggota.
 * round = versi bulat dengan dua huruf inisial (untuk daftar kecil).
 * Sejak E10-02 dipakai lewat MemberAvatar: tampil bila anggota belum punya foto
 * atau fotonya gagal dimuat (placeholder).
 */
const props = defineProps({
  member: { type: Object, default: null },
  round: { type: Boolean, default: false },
})

const TONES = {
  blue: 'var(--palette-blue)',
  sage: 'var(--palette-sage)',
  lime: 'var(--palette-lime)',
}

const initials = computed(() =>
  (props.member?.name || '?')
    .split(' ')
    .filter(Boolean)
    .map((word) => word[0]),
)
const bg = computed(() => TONES[props.member?.tone] ?? TONES.blue)
const accent = computed(() =>
  props.member?.tone === 'lime' ? 'var(--palette-dark)' : 'var(--palette-lime)',
)

// Posisi hiasan dibuat dari slug supaya tiap anggota punya komposisi tetap tapi berbeda.
const shape = computed(() => {
  let seed = 0
  for (const ch of String(props.member?.slug ?? props.member?.id ?? 'x')) {
    seed = (seed * 31 + ch.charCodeAt(0)) % 9973
  }
  return {
    cx: 56 + (seed % 30),
    cy: 30 + ((seed >> 3) % 20),
    rx: 66 + ((seed >> 2) % 14),
    rot: (seed % 50) - 25,
  }
})
</script>

<template>
  <svg
    class="av"
    :class="{ round }"
    viewBox="0 0 100 120"
    preserveAspectRatio="xMidYMid slice"
    role="img"
    :aria-label="member?.name"
  >
    <rect width="100" height="120" :fill="bg" />
    <text
      v-if="round"
      x="50"
      y="62"
      text-anchor="middle"
      dominant-baseline="middle"
      font-weight="800"
      font-size="40"
      fill="var(--palette-dark)"
      letter-spacing="-2"
    >
      {{ initials[0] }}{{ initials[1] }}
    </text>
    <template v-else>
      <circle :cx="shape.cx" :cy="shape.cy" r="34" fill="var(--palette-white)" opacity=".45" />
      <rect
        :x="shape.rx"
        y="14"
        width="22"
        height="22"
        rx="5"
        :fill="accent"
        :transform="`rotate(${shape.rot} ${shape.rx + 11} 25)`"
      />
      <text
        x="-6"
        y="128"
        font-weight="900"
        font-size="128"
        fill="var(--palette-dark)"
        letter-spacing="-8"
      >
        {{ initials[0] }}
      </text>
      <text x="70" y="112" font-weight="300" font-size="34" fill="var(--palette-dark)">
        {{ initials[1] }}
      </text>
    </template>
  </svg>
</template>

<style scoped>
.av {
  display: block;
  font-family: var(--font-sans);
}

.av.round {
  border-radius: 50%;
}
</style>
