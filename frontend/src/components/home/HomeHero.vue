<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import AppButton from '@/components/AppButton.vue'

/**
 * Hero Beranda (Z-pattern): baris meta -> judul raksasa -> pengantar + CTA di kanan bawah.
 * Props: words (kata yang bergantian), lede, cities, since, availableCount, memberCount
 */
const props = defineProps({
  words: { type: Array, required: true },
  lede: { type: String, required: true },
  cities: { type: Array, default: () => [] },
  since: { type: [Number, String], required: true },
  availableCount: { type: Number, default: null },
  memberCount: { type: Number, default: null },
})

const index = ref(0)
let timer

onMounted(() => {
  timer = setInterval(() => (index.value = (index.value + 1) % props.words.length), 2300)
})
onUnmounted(() => clearInterval(timer))

// Kata terpanjang dipakai sebagai "hantu" tak terlihat agar lebar stabilo tidak melompat.
const longest = props.words.reduce((a, b) => (b.length > a.length ? b : a), '')
</script>

<template>
  <section class="wrap intro">
    <div class="meta-row">
      <span v-if="memberCount">
        <i class="dot pulse"></i>
        <b>{{ availableCount }} dari {{ memberCount }}</b> anggota menerima proyek
      </span>
      <span v-if="cities.length" class="d-only">{{ cities.join(', ') }}</span>
      <span>Sejak {{ since }}</span>
    </div>

    <h1 class="mega">
      Kami
      <span class="rot">
        <span class="ghost" aria-hidden="true">{{ longest }}</span>
        <Transition name="word" mode="out-in">
          <em :key="index">{{ words[index] }}</em>
        </Transition>
      </span>
      <br />
      <span class="thin">produk digital</span> yang enak dipakai.
    </h1>

    <div class="intro-foot">
      <p class="lede">{{ lede }}</p>
      <div class="ctas">
        <AppButton :to="{ name: 'projects' }" icon-right="arrowR">Lihat karya</AppButton>
        <AppButton :to="{ name: 'contact' }" variant="ghost">Ngobrol dulu</AppButton>
      </div>
    </div>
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
}
</style>
