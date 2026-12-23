<script setup>
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'
import SkillBadge from '@/components/SkillBadge.vue'

/**
 * Pita warna per anggota. Desktop: pita melebar saat di-hover. HP: akordeon,
 * ketukan pertama membuka pita, ketukan kedua membuka profil.
 */
defineProps({
  members: { type: Array, required: true },
})

const TONES = {
  blue: 'var(--palette-blue)',
  sage: 'var(--palette-sage)',
  lime: 'var(--palette-lime)',
}

const open = ref(-1)
const canHover = typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)').matches

onMounted(() => {
  if (canHover) open.value = 0
})

/* Layar sentuh: ketukan pertama membuka pita, ketukan kedua membuka profil. Dipasang di fase
   capture karena RouterLink sudah berpindah halaman sebelum handler klik biasa dijalankan. */
function onTap(event, index) {
  if (!canHover && open.value !== index) {
    event.preventDefault()
    open.value = index
  }
}

const firstName = (name) => name.split(' ')[0]
const skillName = (s) => (typeof s === 'string' ? s : (s?.name ?? s?.[0] ?? ''))
const number = (i) => String(i + 1).padStart(2, '0')
</script>

<template>
  <div class="bands" aria-label="Anggota tim" @mouseleave="canHover && (open = -1)">
    <RouterLink
      v-for="(m, i) in members"
      :key="m.slug"
      class="band"
      :class="{ open: open === i }"
      :to="{ name: 'member-detail', params: { slug: m.slug } }"
      :style="{ background: TONES[m.tone] ?? TONES.blue }"
      @mouseenter="canHover && (open = i)"
      @focus="canHover && (open = i)"
      @click.capture="onTap($event, i)"
    >
      <span class="art-shape"></span>
      <span class="b-no">{{ number(i) }}</span>
      <span class="b-st"><span class="dot" :class="{ off: !m.available }"></span></span>
      <span class="b-name">{{ firstName(m.name) }}</span>
      <div class="b-body">
        <MemberAvatar :member="m" />
        <div>
          <h3>{{ m.name }}</h3>
          <div class="role">
            {{ m.role }}<template v-if="m.city"> · {{ m.city }}</template>
          </div>
          <div v-if="m.skills?.length" class="skills">
            <SkillBadge
              v-for="s in m.skills.slice(0, 3)"
              :key="skillName(s)"
              :label="skillName(s)"
            />
          </div>
          <span class="go">Buka profil <AppIcon name="arrowR" :size="18" /></span>
        </div>
      </div>
    </RouterLink>
  </div>
</template>

<style scoped>
.bands {
  display: flex;
  height: clamp(360px, 58vh, 560px);
  margin-top: clamp(32px, 5vw, 64px);
}

.band {
  position: relative;
  flex: 1;
  overflow: hidden;
  color: var(--color-on-accent);
  transition: flex 0.7s var(--ease-out);
  display: block;
  border-right: 1px solid var(--color-band-line);
  text-decoration: none;
}

.band:last-child {
  border-right: 0;
}

.band.open {
  flex: 3.4;
}

.b-no {
  position: absolute;
  top: 18px;
  left: 18px;
  font-weight: var(--weight-bold);
  font-size: 15px;
}

.b-st {
  position: absolute;
  top: 20px;
  right: 18px;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-status-on);
  display: inline-block;
}

.dot.off {
  background: var(--color-status-off);
}

.b-name {
  position: absolute;
  left: 14px;
  bottom: 18px;
  font-weight: var(--weight-black);
  font-size: clamp(40px, 5vw, 76px);
  letter-spacing: -0.05em;
  line-height: 0.85;
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  transition: opacity var(--duration-base);
}

.band.open .b-name {
  opacity: 0;
}

.b-body {
  position: absolute;
  inset: auto 0 0 0;
  padding: 22px;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 20px;
  align-items: end;
  opacity: 0;
  transform: translateY(20px);
  transition:
    opacity 0.35s,
    transform 0.6s var(--ease-out);
  pointer-events: none;
}

.band.open .b-body {
  opacity: 1;
  transform: none;
  transition-delay: 0.18s;
  pointer-events: auto;
}

.b-body :deep(.av) {
  width: clamp(120px, 13vw, 190px);
  height: clamp(150px, 16vw, 230px);
  border-radius: var(--radius-lg);
}

h3 {
  font-size: clamp(30px, 3.4vw, 52px);
  font-weight: var(--weight-black);
  letter-spacing: -0.045em;
  line-height: 0.92;
}

.role {
  font-weight: 700;
  margin-top: 8px;
}

.skills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 14px;
}

.skills :deep(.chip) {
  background: var(--color-veil-strong);
  color: var(--color-on-accent);
}

.go {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
  font-weight: var(--weight-bold);
}

.art-shape {
  position: absolute;
  right: -40px;
  top: -40px;
  width: 220px;
  height: 220px;
  border-radius: 50%;
  background: var(--color-veil);
  transition: transform 0.9s var(--ease-out);
}

.band.open .art-shape {
  transform: scale(1.6) translate(-30px, 20px);
}

@media (max-width: 900px) {
  .bands {
    flex-direction: column;
    height: auto;
  }

  .band {
    flex: none;
    height: 76px;
    transition: height 0.6s var(--ease-out);
    border-right: 0;
    border-bottom: 1px solid var(--color-band-line);
  }

  .band.open {
    height: 340px;
    flex: none;
  }

  .b-name {
    writing-mode: horizontal-tb;
    transform: none;
    bottom: auto;
    top: 50%;
    translate: 0 -50%;
    left: 52px;
    font-size: 40px;
  }

  .b-no,
  .b-st {
    top: 50%;
    translate: 0 -50%;
  }

  .band.open .b-no,
  .band.open .b-st {
    top: 20px;
    translate: none;
  }

  .b-body {
    grid-template-columns: 1fr;
    gap: 12px;
    padding: 18px;
  }

  .b-body :deep(.av) {
    width: 96px;
    height: 112px;
  }
}
</style>
