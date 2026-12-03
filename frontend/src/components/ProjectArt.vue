<script setup>
import { computed } from 'vue'

/**
 * Ilustrasi proyek yang digambar dari data (tanpa file gambar):
 * bentuk mengikuti kategori (Mobile, UI/UX, API, lainnya = Web App), warna mengikuti tone.
 */
const props = defineProps({
  project: { type: Object, required: true },
  fit: { type: String, default: 'slice' },
})

const TONES = {
  blue: 'var(--palette-blue)',
  sage: 'var(--palette-sage)',
  lime: 'var(--palette-lime)',
}
const DARK = 'var(--palette-dark)'
const PAPER = 'var(--palette-paper)'
const WHITE = 'var(--palette-white)'
const GREY = 'var(--color-art-grey)'
const GREY_DARK = 'var(--color-art-grey-dark)'

// Angka acak tetapi tetap per proyek (dari slug), supaya komposisi tiap proyek berbeda.
const seed = computed(() => {
  let n = 7
  for (const ch of String(props.project.slug ?? props.project.id ?? 'x')) {
    n = (n * 17 + ch.charCodeAt(0)) % 997
  }
  return n
})
const bg = computed(() => TONES[props.project.tone] ?? TONES.blue)
const acc = computed(() => (props.project.tone === 'lime' ? TONES.sage : TONES.lime))
const bars = computed(() => Array.from({ length: 7 }, (_, i) => 16 + ((seed.value * (i + 3)) % 46)))
const highlight = computed(() => seed.value % 7)
const swatches = [DARK, TONES.lime, TONES.sage, TONES.blue]
const codeColor = (i) => (i % 3 === 0 ? TONES.lime : i % 3 === 1 ? TONES.sage : TONES.blue)
</script>

<template>
  <svg
    class="project-art"
    viewBox="0 0 400 250"
    :preserveAspectRatio="`xMidYMid ${fit}`"
    role="img"
    :aria-label="`Ilustrasi ${project.title}`"
  >
    <rect width="400" height="250" :fill="bg" />
    <circle :cx="330 - (seed % 60)" :cy="40 + (seed % 30)" r="80" :fill="WHITE" opacity=".35" />
    <circle :cx="40 + (seed % 50)" cy="230" r="50" :fill="acc" opacity=".9" />

    <g v-if="project.category === 'Mobile'">
      <g transform="translate(118 30) rotate(-6)">
        <rect width="104" height="200" rx="18" :fill="DARK" />
        <rect x="6" y="6" width="92" height="188" rx="13" :fill="PAPER" />
        <rect x="16" y="22" width="44" height="7" rx="3.5" :fill="DARK" />
        <rect x="16" y="38" width="72" height="54" rx="10" :fill="acc" />
        <rect x="16" y="100" width="72" height="20" rx="7" :fill="bg" />
        <rect x="16" y="126" width="72" height="20" rx="7" :fill="bg" />
        <rect x="16" y="160" width="72" height="22" rx="11" :fill="DARK" />
      </g>
      <g transform="translate(216 46) rotate(7)">
        <rect width="96" height="184" rx="17" :fill="WHITE" />
        <rect x="6" y="6" width="84" height="172" rx="12" :fill="PAPER" />
        <circle cx="48" cy="54" r="26" :fill="bg" />
        <rect x="20" y="92" width="56" height="8" rx="4" :fill="DARK" />
        <rect x="26" y="106" width="44" height="6" rx="3" :fill="GREY" />
        <rect x="14" y="134" width="68" height="30" rx="10" :fill="acc" />
      </g>
    </g>

    <g v-else-if="project.category === 'UI/UX'">
      <rect x="70" y="42" width="260" height="170" rx="18" :fill="PAPER" />
      <text
        x="92"
        y="118"
        font-family="var(--font-sans)"
        font-weight="900"
        font-size="66"
        :fill="DARK"
        letter-spacing="-4"
      >
        Aa
      </text>
      <rect
        v-for="(c, i) in swatches"
        :key="i"
        :x="200 + (i % 2) * 58"
        :y="64 + Math.floor(i / 2) * 48"
        width="50"
        height="40"
        rx="10"
        :fill="c"
      />
      <rect x="92" y="146" width="90" height="10" rx="5" :fill="DARK" />
      <rect x="92" y="164" width="70" height="8" rx="4" :fill="GREY" />
      <rect x="92" y="184" width="54" height="16" rx="8" :fill="acc" />
    </g>

    <g v-else-if="project.category === 'API'">
      <rect x="60" y="40" width="190" height="170" rx="16" :fill="DARK" />
      <rect
        v-for="i in 7"
        :key="i"
        :x="80 + (i % 3) * 12"
        :y="58 + i * 19"
        :width="40 + ((seed * i) % 80)"
        height="8"
        rx="4"
        :fill="codeColor(i)"
        :opacity="i % 2 ? 1 : 0.7"
      />
      <g fill="none" :stroke="DARK" stroke-width="2">
        <path d="M250 90 C285 90 285 70 312 70" />
        <path d="M250 125 C290 125 290 128 318 128" />
        <path d="M250 160 C285 160 285 184 312 184" />
      </g>
      <circle cx="320" cy="70" r="16" :fill="PAPER" :stroke="DARK" stroke-width="2" />
      <circle cx="326" cy="128" r="16" :fill="acc" :stroke="DARK" stroke-width="2" />
      <circle cx="320" cy="184" r="16" :fill="PAPER" :stroke="DARK" stroke-width="2" />
    </g>

    <g v-else>
      <rect x="50" y="38" width="300" height="186" rx="16" :fill="PAPER" />
      <rect x="50" y="38" width="300" height="26" rx="16" :fill="WHITE" />
      <rect x="50" y="52" width="300" height="12" :fill="WHITE" />
      <circle cx="66" cy="51" r="4" :fill="DARK" />
      <circle cx="80" cy="51" r="4" :fill="GREY" />
      <circle cx="94" cy="51" r="4" :fill="GREY" />
      <rect x="62" y="76" width="62" height="136" rx="10" :fill="DARK" />
      <rect x="72" y="90" width="38" height="6" rx="3" :fill="acc" />
      <rect x="72" y="106" width="30" height="6" rx="3" :fill="GREY_DARK" />
      <rect x="72" y="122" width="34" height="6" rx="3" :fill="GREY_DARK" />
      <rect x="136" y="76" width="96" height="44" rx="10" :fill="bg" />
      <rect x="242" y="76" width="96" height="44" rx="10" :fill="acc" />
      <rect x="136" y="130" width="202" height="82" rx="10" :fill="WHITE" />
      <rect
        v-for="(h, i) in bars"
        :key="i"
        :x="150 + i * 26"
        :y="200 - h"
        width="14"
        :height="h"
        rx="4"
        :fill="i === highlight ? DARK : bg"
      />
    </g>
  </svg>
</template>
