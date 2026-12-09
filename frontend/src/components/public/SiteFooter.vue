<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useSiteSettings } from '@/composables/useSiteSettings'
import { getDefaults } from '@/content'

const GLOBAL = getDefaults('global')

// Wordmark dipecah per huruf supaya tiap huruf bisa bergoyang sendiri saat hover.
const letters = computed(() => [...GLOBAL.identity.wordmark])
const settings = useSiteSettings()
const socials = [
  { key: 'github', name: 'GitHub' },
  { key: 'instagram', name: 'Instagram' },
  { key: 'linkedin', name: 'LinkedIn' },
]
const socialLinks = computed(() =>
  socials
    .map(({ key, name }) => ({ name, url: settings.value.social?.[key] }))
    .filter(({ url }) => url && /^https?:\/\//i.test(url)),
)
</script>

<template>
  <footer class="site">
    <div class="wrap">
      <div class="cols">
        <div>
          <p class="tagline">{{ GLOBAL.identity.tagline }}</p>
        </div>
        <div>
          <h4>Jelajah</h4>
          <RouterLink :to="{ name: 'about' }">Tentang</RouterLink>
          <RouterLink :to="{ name: 'team' }">Tim</RouterLink>
          <RouterLink :to="{ name: 'projects' }">Karya</RouterLink>
        </div>
        <div>
          <h4>Hubungi</h4>
          <RouterLink :to="{ name: 'contact' }">Form kontak</RouterLink>
          <span class="t">{{ settings.contact?.email ?? GLOBAL.contact.email }}</span>
          <a v-for="link in socialLinks" :key="link.name" :href="link.url">{{ link.name }}</a>
        </div>
        <div>
          <h4>Tim</h4>
          <RouterLink :to="{ name: 'admin-login' }">Masuk admin</RouterLink>
        </div>
      </div>

      <div class="wordmark" aria-hidden="true">
        <span v-for="(ch, i) in letters" :key="i">{{ ch }}</span>
      </div>

      <div class="fine">
        <span>{{ GLOBAL.footer.copyright }}</span>
        <span>{{ GLOBAL.identity.note }}</span>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.site {
  margin-top: 40px;
  border-top: 1.5px solid var(--color-ink);
  overflow: hidden;
}

.cols {
  display: grid;
  grid-template-columns: 1.6fr 1fr 1fr 1fr;
  gap: 28px;
  padding-top: 36px;
}

.tagline {
  font-size: clamp(22px, 2.4vw, 30px);
  font-weight: 700;
  letter-spacing: var(--tracking-tight);
  line-height: 1.15;
  max-width: 18ch;
}

h4 {
  font-size: var(--text-sm);
  font-weight: 700;
  color: var(--color-muted);
  margin-bottom: 10px;
}

a,
.t {
  display: block;
  font-weight: 700;
  font-size: 17px;
  padding: 3px 0;
  width: fit-content;
  text-decoration: none;
}

/* Garis bawah tumbuh dari kiri saat hover */
a {
  background: linear-gradient(currentColor, currentColor) left bottom / 0 2px no-repeat;
  transition: background-size 0.4s var(--ease-out);
}

a:hover {
  background-size: 100% 2px;
}

.wordmark {
  font-weight: var(--weight-black);
  font-size: clamp(90px, 24vw, 360px);
  letter-spacing: -0.07em;
  line-height: 0.74;
  margin-top: 40px;
  white-space: nowrap;
  user-select: none;
}

.wordmark span {
  display: inline-block;
  transition: transform 0.6s var(--ease-spring);
}

.wordmark:hover span:nth-child(odd) {
  transform: translateY(-6%);
}

.wordmark:hover span:nth-child(even) {
  transform: translateY(4%) rotate(2deg);
}

.fine {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  color: var(--color-muted);
  font-size: 13.5px;
  font-weight: var(--weight-semibold);
  padding-block: 16px 24px;
}

@media (max-width: 760px) {
  .cols {
    grid-template-columns: 1fr 1fr;
  }

  .cols > div:first-child {
    grid-column: 1 / -1;
  }
}
</style>
