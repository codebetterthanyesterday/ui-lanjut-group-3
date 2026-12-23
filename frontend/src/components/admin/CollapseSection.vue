<script setup>
/**
 * Satu bagian editor yang bisa dibuka-tutup (Modul 3).
 * Saat tertutup, `summary` memperlihatkan isinya sehingga tidak perlu dibuka hanya untuk
 * memeriksa. Isi tetap berada di DOM (tidak kehilangan ketikan) tetapi tidak bisa difokuskan.
 *
 * v-model:open; slot: default (isi), before (kendali di kiri judul), after (di kanan judul)
 */
import { useId } from 'vue'
import AppIcon from '@/components/AppIcon.vue'

defineProps({
  title: { type: String, required: true },
  summary: { type: String, default: '' },
  /** Tandai bila ada isian yang perlu diperbaiki di dalamnya. */
  invalid: { type: Boolean, default: false },
  muted: { type: Boolean, default: false },
})
const open = defineModel('open', { type: Boolean, default: false })
const id = `bagian-${useId()}`
</script>

<template>
  <section class="collapse" :class="{ open, muted }">
    <div class="collapse-head">
      <slot name="before" />
      <h2>
        <button type="button" :aria-expanded="open" :aria-controls="id" @click="open = !open">
          <span class="collapse-title">{{ title }}</span>
          <span v-if="invalid" class="collapse-flag">Perlu diperbaiki</span>
          <span class="collapse-summary">{{ open ? '' : summary }}</span>
          <AppIcon name="chevD" :size="18" class="chev" />
        </button>
      </h2>
      <slot name="after" />
    </div>
    <div :id="id" class="collapse-fold">
      <div class="collapse-clip">
        <div class="collapse-body"><slot /></div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.collapse + .collapse {
  border-top: 1px solid var(--color-line);
}

.collapse {
  min-width: 0;
}

.collapse-head {
  display: flex;
  align-items: center;
  transition: background var(--duration-fast);
}

.collapse-head:hover {
  background: var(--panel-hover);
}

h2 {
  flex: 1;
  min-width: 0;
  font-size: var(--text-base);
  letter-spacing: 0;
}

h2 button {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  min-height: 66px;
  padding: 10px 20px 10px 22px;
  border: 0;
  background: none;
  text-align: left;
  cursor: pointer;
}

h2 button:focus-visible {
  outline-offset: -4px;
  border-radius: var(--radius-lg);
}

.collapse-title {
  flex: 0 0 164px;
  font-weight: 700;
  line-height: 1.3;
}

.collapse-summary {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--color-muted);
  font-size: 15px;
  font-weight: var(--weight-regular);
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.collapse-flag {
  color: var(--color-danger);
  font-size: var(--text-sm);
  font-weight: 700;
  white-space: nowrap;
}

.muted :is(.collapse-title, .collapse-summary) {
  opacity: 0.5;
}

.chev {
  flex: none;
  color: var(--color-muted);
  transition: rotate var(--duration-base) var(--ease-out);
}

.open > .collapse-head .chev {
  rotate: 180deg;
}

.collapse-fold {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.32s var(--ease-out);
}

.open > .collapse-fold {
  grid-template-rows: 1fr;
}

.collapse-clip {
  min-width: 0;
  overflow: hidden;
  visibility: hidden;
  transition: visibility 0.32s;
}

/* Langsung terlihat saat dibuka supaya isiannya bisa segera difokuskan. */
.open > .collapse-fold > .collapse-clip {
  visibility: visible;
  transition: none;
}

.collapse-body {
  display: grid;
  gap: 18px;
  min-width: 0;
  padding: 4px 22px 24px;
}

@media (max-width: 860px) {
  h2 button {
    position: relative;
    flex-wrap: wrap;
    align-content: center;
    gap: 0 12px;
    padding: 10px 48px 10px 18px;
  }

  .collapse-title {
    flex: 0 1 auto;
  }

  .collapse-summary {
    flex: 1 0 100%;
    font-size: var(--text-sm);
  }

  .collapse-summary:empty {
    display: none;
  }

  .chev {
    position: absolute;
    top: calc(50% - 9px);
    right: 18px;
  }

  .collapse-body {
    padding: 4px 18px 20px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .collapse-fold,
  .collapse-clip {
    transition: none;
  }
}
</style>
