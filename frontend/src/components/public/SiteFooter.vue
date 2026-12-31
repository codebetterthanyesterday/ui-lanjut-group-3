<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import LogoMark from '@/components/LogoMark.vue'
import { useSiteNav } from '@/composables/useSiteNav'

const { global, labels } = useSiteNav()
// Footer selalu memuat peta situs lengkap, walau ada menu yang disembunyikan dari header.
const EXPLORE = ['about', 'team', 'projects']

// Wordmark dipecah per huruf supaya tiap huruf bisa bergoyang sendiri saat hover.
const letters = computed(() => [...global.value.identity.wordmark])
const socials = [
  { key: 'github', name: 'GitHub' },
  { key: 'instagram', name: 'Instagram' },
  { key: 'linkedin', name: 'LinkedIn' },
]
const socialLinks = computed(() =>
  socials
    .map(({ key, name }) => ({ name, url: global.value.social[key] }))
    .filter(({ url }) => url && /^https?:\/\//i.test(url)),
)
</script>

<template>
  <footer class="site">
    <div class="wrap">
      <div class="cols">
        <div class="brand-col">
          <LogoMark />
          <p class="tagline">{{ global.identity.tagline }}</p>
        </div>
        <div>
          <h4>{{ global.footer.explore_title }}</h4>
          <RouterLink v-for="name in EXPLORE" :key="name" :to="{ name }">{{
            labels[name]
          }}</RouterLink>
        </div>
        <div>
          <h4>{{ global.footer.contact_title }}</h4>
          <RouterLink :to="{ name: 'contact' }">{{ global.footer.contact_link }}</RouterLink>
          <RouterLink :to="{ name: 'messages' }">Pesan saya</RouterLink>
          <span v-if="global.contact.email" class="t">{{ global.contact.email }}</span>
          <a v-for="link in socialLinks" :key="link.name" :href="link.url">{{ link.name }}</a>
        </div>
        <div>
          <h4>{{ global.footer.team_title }}</h4>
          <RouterLink :to="{ name: 'login' }">Masuk ke Studio</RouterLink>
        </div>
      </div>

      <div class="wordmark" aria-hidden="true">
        <span v-for="(ch, i) in letters" :key="i">{{ ch }}</span>
      </div>

      <div class="fine">
        <span>{{ global.footer.copyright }}</span>
        <span>{{ global.identity.note }}</span>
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

.brand-col {
  --logo-size: 56px;
}

.tagline {
  margin-top: 16px;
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

  a {
    min-width: 44px;
    padding-block: 8px;
  }
}
</style>
