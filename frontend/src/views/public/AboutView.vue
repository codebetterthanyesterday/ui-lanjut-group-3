<script setup>
import PageBreadcrumb from '@/components/public/PageBreadcrumb.vue'
import TeamPhoto from '@/components/public/TeamPhoto.vue'
import ThinText from '@/components/ThinText.vue'
import { computed } from 'vue'
import { usePageContent } from '@/composables/usePageContent'
import { getPage } from '@/content'
import { visibleSections } from '@/content/layout'

const { content: about } = usePageContent('about')
// Urutan dan visibilitas seksi dari CMS (E9-14). Judul dan manifesto selalu di atas.
const sections = computed(() => visibleSections(getPage('about').layout, about.value.layout))

const TONES = {
  blue: 'var(--palette-blue)',
  sage: 'var(--palette-sage)',
  lime: 'var(--palette-lime)',
}
const SHAPES = {
  circle: 'M28 4a24 24 0 1 1 0 48 24 24 0 0 1 0-48z',
  square: 'M8 8h40v40H8z',
  triangle: 'M28 4l24 44H4z',
}
// Kartu tahap ke-4 gelap, tiga lainnya pastel (seperti prototype)
const STEP_CLASSES = ['lime', 'sage', 'blue', 'dark']
</script>

<template>
  <div class="wrap page about">
    <PageBreadcrumb />
    <h1 class="ptitle">
      {{ about.intro.title }}<br /><span class="thin">{{ about.intro.title_thin }}</span>
    </h1>

    <p class="manifesto">
      <ThinText :text="about.intro.manifesto" />
    </p>

    <!-- F-pattern: judul kiri atas, manifesto, lalu nilai berjajar horizontal.
         Judul seksi nilai tidak tampil di prototype, jadi hanya untuk pembaca layar. -->
    <!-- Tambahan dari backlog (tidak ada di prototype): foto tim -->
    <template v-for="id in sections" :key="id">
      <section v-if="id === 'values' && about.values.items.length" aria-labelledby="about-values">
        <h2 id="about-values" class="sr-only">
          {{ about.values.title }} {{ about.values.title_thin }}
        </h2>
        <div class="vals">
          <div v-for="(v, i) in about.values.items" :key="i" class="val">
            <svg class="sh" viewBox="0 0 56 56" aria-hidden="true">
              <path :d="SHAPES[v.shape] ?? SHAPES.circle" :fill="TONES[v.tone] ?? TONES.blue" />
            </svg>
            <h3>{{ v.title }}</h3>
            <p v-if="v.text">{{ v.text }}</p>
          </div>
        </div>
      </section>

      <TeamPhoto
        v-else-if="id === 'team_photo'"
        :src="about.team_photo.image.url"
        :alt="about.team_photo.image.alt || undefined"
        :caption="about.team_photo.caption"
      />

      <section v-else-if="id === 'steps' && about.steps.items.length" class="sec no-bottom">
        <div class="sec-t">
          <h2 class="h2">
            {{ about.steps.title }}<br /><span class="thin">{{ about.steps.title_thin }}</span>
          </h2>
          <p v-if="about.steps.note" class="note">{{ about.steps.note }}</p>
        </div>
        <ol class="steps">
          <li
            v-for="(s, i) in about.steps.items"
            :key="i"
            class="step"
            :class="STEP_CLASSES[i % STEP_CLASSES.length]"
          >
            <b>{{ i + 1 }}</b>
            <h3>{{ s.title }}</h3>
            <p v-if="s.text">{{ s.text }}</p>
          </li>
        </ol>
      </section>

      <section v-else-if="id === 'timeline' && about.timeline.items.length" class="sec no-bottom">
        <div class="sec-t">
          <h2 class="h2">
            {{ about.timeline.title
            }}<template v-if="about.timeline.title_thin"
              ><br /><span class="thin">{{ about.timeline.title_thin }}</span></template
            >
          </h2>
        </div>
        <div class="years">
          <div v-for="(t, i) in about.timeline.items" :key="i" class="yr-i">
            <b>{{ t.year }}</b>
            <h3>{{ t.title }}</h3>
            <p v-if="t.text">{{ t.text }}</p>
          </div>
        </div>
      </section>
    </template>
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

.manifesto :deep(.thin) {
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
