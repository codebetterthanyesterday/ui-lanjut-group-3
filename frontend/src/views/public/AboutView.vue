<script setup>
import PageBreadcrumb from '@/components/public/PageBreadcrumb.vue'
import TeamPhoto from '@/components/public/TeamPhoto.vue'
import { useSiteSettings } from '@/composables/useSiteSettings'
import { ABOUT } from '@/config/about'

const settings = useSiteSettings()

const TONES = {
  blue: 'var(--palette-blue)',
  sage: 'var(--palette-sage)',
  lime: 'var(--palette-lime)',
}
// Kartu tahap ke-4 gelap, tiga lainnya pastel (seperti prototype)
const STEP_CLASSES = ['lime', 'sage', 'blue', 'dark']
</script>

<template>
  <div class="wrap page about">
    <PageBreadcrumb />
    <h1 class="ptitle">Tentang<br /><span class="thin">kami.</span></h1>

    <p v-if="settings.about?.manifesto" class="manifesto">{{ settings.about.manifesto }}</p>
    <p v-else class="manifesto">
      Kami percaya produk yang baik dimulai dari <span class="thin">pertanyaan</span> yang tepat,
      lalu dirawat dengan kode yang <span class="thin">rapi.</span>
    </p>

    <!-- F-pattern: judul kiri atas, manifesto, lalu tiga nilai berjajar horizontal -->
    <div class="vals">
      <div v-for="v in ABOUT.values" :key="v.title" class="val">
        <svg class="sh" viewBox="0 0 56 56" aria-hidden="true">
          <path :d="v.shape" :fill="TONES[v.tone]" />
        </svg>
        <h3>{{ v.title }}</h3>
        <p>{{ v.text }}</p>
      </div>
    </div>

    <!-- Tambahan dari backlog (tidak ada di prototype): foto tim -->
    <TeamPhoto v-bind="ABOUT.teamPhoto" />

    <section class="sec no-bottom">
      <div class="sec-t">
        <h2 class="h2">Cara<br /><span class="thin">kerja</span></h2>
        <p class="note">Empat tahap yang sama di setiap proyek.</p>
      </div>
      <ol class="steps">
        <li v-for="(s, i) in ABOUT.steps" :key="s[0]" class="step" :class="STEP_CLASSES[i]">
          <b>{{ i + 1 }}</b>
          <h3>{{ s[0] }}</h3>
          <p>{{ s[1] }}</p>
        </li>
      </ol>
    </section>

    <section class="sec no-bottom">
      <div class="sec-t"><h2 class="h2">Perjalanan</h2></div>
      <div class="years">
        <div v-for="t in ABOUT.timeline" :key="t[0]" class="yr-i">
          <b>{{ t[0] }}</b>
          <h3>{{ t[1] }}</h3>
          <p>{{ t[2] }}</p>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.no-bottom {
  padding-bottom: 0;
}

.manifesto {
  font-size: clamp(30px, 4.2vw, 62px);
  font-weight: 700;
  letter-spacing: -0.04em;
  line-height: 1.05;
  margin-top: 40px;
  max-width: 20ch;
}

.manifesto .thin {
  color: var(--color-muted);
}

.vals {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: 64px;
  border-top: 1.5px solid var(--color-ink);
}

.val {
  padding: 24px 24px 28px 0;
  display: grid;
  gap: 12px;
  align-content: start;
}

.val + .val {
  padding-left: 24px;
  border-left: 1px solid var(--color-line-strong);
}

.sh {
  width: 56px;
  height: 56px;
}

.val h3 {
  font-size: 26px;
  font-weight: var(--weight-bold);
}

.val p {
  color: var(--color-muted);
  font-size: 16.5px;
}

.steps {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin: 24px 0 0;
  padding: 0;
  list-style: none;
}

.step {
  border-radius: 24px;
  padding: 22px;
  min-height: 230px;
  display: flex;
  flex-direction: column;
  color: var(--color-on-accent);
  transition: transform 0.5s var(--ease-spring);
}

.step:hover {
  transform: translateY(-6px) rotate(-1deg);
}

.step.lime {
  background: var(--color-accent-lime);
}

.step.sage {
  background: var(--color-accent-sage);
}

.step.blue {
  background: var(--color-accent-blue);
}

.step.dark {
  background: var(--palette-dark);
  color: var(--palette-paper);
}

.step b {
  font-size: 56px;
  font-weight: var(--weight-black);
  letter-spacing: -0.05em;
  line-height: 1;
}

.step h3 {
  font-size: 24px;
  font-weight: var(--weight-bold);
  margin-top: auto;
}

.step p {
  color: var(--color-step-text);
  font-size: 15.5px;
  margin-top: 6px;
}

.step.dark p {
  color: var(--color-art-grey);
}

.years {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: 24px;
}

.yr-i {
  padding: 18px 18px 18px 0;
  border-top: 1.5px solid var(--color-ink);
}

.yr-i + .yr-i {
  padding-left: 18px;
}

.yr-i b {
  font-size: clamp(40px, 5vw, 72px);
  font-weight: var(--weight-black);
  letter-spacing: -0.05em;
  line-height: 1;
}

.yr-i h3 {
  font-size: 19px;
  margin-top: 10px;
}

.yr-i p {
  color: var(--color-muted);
  font-size: 15.5px;
}

@media (max-width: 900px) {
  .vals {
    grid-template-columns: 1fr;
  }

  .val + .val {
    padding-left: 0;
    border-left: 0;
    border-top: 1px solid var(--color-line-strong);
  }

  .steps {
    grid-template-columns: 1fr 1fr;
  }

  .years {
    grid-template-columns: 1fr;
  }

  .yr-i + .yr-i {
    padding-left: 0;
  }
}
</style>
