<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import MediaImage from '@/components/MediaImage.vue'

/**
 * Hero Beranda (Z-pattern): baris meta -> judul raksasa -> pengantar + CTA di kanan bawah.
 * Gambar hero opsional (E10-05): foto lebar di bawah pengantar. Kosong atau gagal dimuat ->
 * hero tetap seperti semula (tanpa gambar).
 * Props: hero (konten seksi hero dari CMS), availableCount, memberCount
 */
const props = defineProps({
  /** { title_lead, words, title_thin, title_tail, lede, cities, since, primary_cta, secondary_cta, image } */
  hero: { type: Object, required: true },
  availableCount: { type: Number, default: null },
  memberCount: { type: Number, default: null },
})

const words = computed(() => props.hero.words)
const index = ref(0)
// Daftar kata bisa berganti saat konten CMS tiba, jadi indeks selalu dibatasi panjangnya.
const word = computed(() => words.value[index.value % words.value.length] ?? '')
let timer

onMounted(() => {
  timer = setInterval(() => (index.value = (index.value + 1) % (words.value.length || 1)), 2300)
})
onUnmounted(() => clearInterval(timer))

// Kata terpanjang dipakai sebagai "hantu" tak terlihat agar lebar stabilo tidak melompat.
const longest = computed(() => words.value.reduce((a, b) => (b.length > a.length ? b : a), ''))

// Gambar hero: hanya URL http(s) atau jalur situs; gagal dimuat -> disembunyikan.
const SAFE_URL = /^(https?:\/\/|\/(?!\/))\S+$/i
const failedUrl = ref('')
const imageUrl = computed(() => {
  const url = props.hero.image?.url?.trim() ?? ''
  return SAFE_URL.test(url) && url !== failedUrl.value ? url : ''
})
</script>

<template>
  <section class="wrap intro">
    <div class="meta-row">
      <span v-if="memberCount">
        <i class="dot pulse"></i>
        <b>{{ availableCount }} dari {{ memberCount }}</b> anggota menerima proyek
      </span>
      <span v-if="hero.cities.length" class="d-only">{{ hero.cities.join(', ') }}</span>
      <span v-if="hero.since">Sejak {{ hero.since }}</span>
    </div>

    <h1 class="mega">
      {{ hero.title_lead }}
      <span v-if="words.length" class="rot">
        <span class="ghost" aria-hidden="true">{{ longest }}</span>
        <Transition name="word" mode="out-in">
          <em :key="word">{{ word }}</em>
        </Transition>
      </span>
      <br />
      <span class="thin">{{ hero.title_thin }}</span> {{ hero.title_tail }}
    </h1>

    <div class="intro-foot">
      <p class="lede">{{ hero.lede }}</p>
      <div class="ctas">
        <AppButton :to="{ name: 'projects' }" icon-right="arrowR">{{ hero.primary_cta }}</AppButton>
        <AppButton :to="{ name: 'contact' }" variant="ghost">{{ hero.secondary_cta }}</AppButton>
      </div>
    </div>

    <!-- data-cms-field: klik-untuk-ubah di pratinjau langsung menuju isian Gambar hero. -->
    <figure v-if="imageUrl" class="hero-media" data-cms-field="home:hero.image">
      <MediaImage
        :src="imageUrl"
        :alt="hero.image.alt || ''"
        tone="lime"
        eager
        priority
        @error="failedUrl = imageUrl"
      />
    </figure>
  </section>
</template>

<style scoped>
.intro {
  padding-top: clamp(18px, 4vw, 48px);
}

.meta-row {
  display: flex;
  justify-content: space-between;
  gap: 12px 24px;
  flex-wrap: wrap;
  font-weight: var(--weight-semibold);
  font-size: 15px;
  color: var(--color-muted);
  padding-bottom: 16px;
  border-bottom: 1.5px solid var(--color-ink);
}

.meta-row span {
  display: flex;
  align-items: center;
  gap: 8px;
}

.meta-row b {
  color: var(--color-ink);
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-status-on);
  flex: none;
  display: inline-block;
}

.dot.pulse {
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 var(--color-status-pulse);
  }

  70% {
    box-shadow: 0 0 0 9px var(--color-status-pulse-end);
  }

  100% {
    box-shadow: 0 0 0 0 var(--color-status-pulse-end);
  }
}

.mega {
  font-size: clamp(50px, 9.6vw, 150px);
  font-weight: var(--weight-black);
  letter-spacing: -0.055em;
  line-height: 0.9;
  margin-top: clamp(22px, 4vw, 48px);
}

.mega .thin {
  font-weight: var(--weight-thin);
}

/* Kata yang berganti, dengan stabilo lime miring di belakangnya */
.rot {
  display: inline-grid;
  vertical-align: bottom;
  position: relative;
  padding: 0 0.08em;
  margin: 0 -0.02em;
  isolation: isolate;
}

.rot::before {
  content: '';
  position: absolute;
  inset: 0.12em -0.02em 0.02em;
  background: var(--color-accent-lime);
  border-radius: 0.12em;
  transform: rotate(-2deg);
  z-index: -1;
  transition: transform 0.5s var(--ease-spring);
}

.rot em,
.rot .ghost {
  font-style: normal;
  display: inline-block;
  color: var(--color-on-accent);
  grid-area: 1 / 1;
  text-align: center;
}

.rot .ghost {
  visibility: hidden;
}

.word-enter-active,
.word-leave-active {
  transition:
    transform 0.5s var(--ease-out),
    opacity 0.35s;
}

.word-enter-from {
  transform: translateY(55%) rotate(4deg);
  opacity: 0;
}

.word-leave-to {
  transform: translateY(-55%) rotate(-4deg);
  opacity: 0;
}

.intro-foot {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 24px 48px;
  align-items: end;
  margin-top: clamp(24px, 4vw, 48px);
}

.lede {
  font-size: clamp(17px, 1.6vw, 21px);
  line-height: 1.45;
  max-width: 40ch;
}

.hero-media {
  position: relative;
  aspect-ratio: 2.4 / 1;
  margin: clamp(28px, 4vw, 48px) 0 0;
  border-radius: var(--radius-3xl);
  overflow: hidden;
  background: var(--color-surface-2);
}

.ctas {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

@media (max-width: 900px) {
  .d-only {
    display: none !important;
  }

  .intro-foot {
    grid-template-columns: 1fr;
  }

  .ctas {
    justify-content: flex-start;
  }

  .ctas :deep(.btn) {
    flex: 1;
  }

  .hero-media {
    aspect-ratio: 4 / 3;
    border-radius: var(--radius-2xl);
  }
}
</style>
