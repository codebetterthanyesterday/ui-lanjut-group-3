<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'

/**
 * Baris indeks anggota untuk halaman Tim (E5-04), mengikuti desain MemberCard di prototype.
 */
const props = defineProps({
  member: { type: Object, required: true },
  no: { type: Number, required: true },
})

defineEmits(['peek'])

const TONES = {
  blue: 'var(--color-accent-blue)',
  sage: 'var(--color-accent-sage)',
  lime: 'var(--color-accent-lime)',
}

const toneColor = computed(() => TONES[props.member?.tone] ?? TONES.blue)
const numberLabel = computed(() => String(props.no).padStart(2, '0'))

const nameParts = computed(() => {
  const parts = String(props.member?.name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  return [parts[0] ?? '', parts.slice(1).join(' ')]
})

const isAvailable = computed(() => Boolean(props.member?.available))
</script>

<template>
  <RouterLink
    class="irow"
    :style="{ '--tone': toneColor }"
    :to="{ name: 'member-detail', params: { slug: member.slug } }"
    :aria-label="`Lihat portofolio ${member.name}`"
    @mouseenter="$emit('peek', member)"
    @mouseleave="$emit('peek', null)"
    @focus="$emit('peek', member)"
    @blur="$emit('peek', null)"
  >
    <span class="no">{{ numberLabel }}</span>
    <MemberAvatar class="mav" :member="member" />
    <span class="nm">
      {{ nameParts[0] }}
      <span v-if="nameParts[1]" class="thin">{{ nameParts[1] }}</span>
    </span>
    <span class="rl">{{ member.role }}</span>
    <span class="ct d">
      <span class="dot" :class="{ off: !isAvailable, pulse: isAvailable }"></span>
      {{ isAvailable ? 'Menerima proyek' : 'Sedang penuh' }}
    </span>
    <span class="ar" aria-hidden="true"><AppIcon name="arrowR" :size="20" /></span>
  </RouterLink>
</template>

<style scoped>
.irow {
  display: grid;
  grid-template-columns: 52px minmax(0, 1.7fr) minmax(0, 1fr) minmax(0, 0.9fr) 52px;
  gap: 18px;
  align-items: center;
  padding: 20px 10px;
  border-bottom: 1.5px solid var(--color-line-strong);
  position: relative;
  isolation: isolate;
  color: var(--color-ink);
  text-decoration: none;
  transition: color var(--duration-base);
}

.irow::before {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--tone);
  transform: scaleY(0);
  transform-origin: bottom;
  transition: transform 0.5s var(--ease-out);
  z-index: -1;
}

.irow:hover,
.irow:focus-visible {
  color: var(--color-on-accent);
}

.irow:hover::before,
.irow:focus-visible::before {
  transform: scaleY(1);
  transform-origin: top;
}

.no {
  font-weight: var(--weight-bold);
  font-size: 15px;
  font-variant-numeric: tabular-nums;
}

.nm {
  font-size: clamp(30px, 4.6vw, 66px);
  font-weight: var(--weight-bold);
  letter-spacing: -0.045em;
  line-height: 0.95;
  transition: transform 0.5s var(--ease-out);
}

.irow:hover .nm {
  transform: translateX(14px);
}

.nm .thin {
  font-weight: var(--weight-thin);
}

.rl {
  font-weight: 700;
  font-size: var(--text-base);
}

.ct {
  font-weight: var(--weight-semibold);
  font-size: 15px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-status-on);
  flex: none;
  display: inline-block;
}

.dot.off {
  background: var(--color-status-off);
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

.ar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  box-shadow: inset 0 0 0 1.5px currentColor;
  transition:
    transform 0.5s var(--ease-spring),
    background var(--duration-base);
}

.irow:hover .ar {
  transform: rotate(-45deg);
  background: var(--palette-dark);
  color: var(--palette-lime);
  box-shadow: none;
}

.mav {
  display: none;
}

@media (max-width: 900px) {
  .irow {
    grid-template-columns: 64px minmax(0, 1fr) auto;
    gap: 14px;
    padding: 14px 4px;
  }

  .no,
  .ct.d {
    display: none;
  }

  .mav {
    display: block;
    width: 64px;
    height: 76px;
    border-radius: var(--radius-md);
  }

  .nm {
    font-size: 28px;
  }

  .rl {
    grid-column: 2;
    font-size: 14.5px;
    margin-top: -10px;
    color: var(--color-muted);
  }

  .irow:hover .rl {
    color: var(--color-on-accent);
  }

  .ar {
    grid-row: 1 / 3;
    grid-column: 3;
    width: 42px;
    height: 42px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .irow::before,
  .nm,
  .ar {
    transition: none;
  }

  .dot.pulse {
    animation: none;
  }
}
</style>
