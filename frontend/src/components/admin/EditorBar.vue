<script setup>
/**
 * Bilah editor yang selalu terlihat (Modul 3): kembali, judul, status simpan, dan aksi.
 * Di HP, aksinya pindah ke bawah layar menggantikan dock agar terjangkau ibu jari.
 * Slot: status (keterangan di bawah judul), default (aksi)
 */
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'

defineProps({
  title: { type: String, required: true },
  back: { type: [String, Object], required: true },
  backLabel: { type: String, default: 'Kembali' },
})
</script>

<template>
  <header class="editor-bar">
    <RouterLink :to="back" class="iconbtn" :aria-label="backLabel" :title="backLabel">
      <AppIcon name="arrowL" />
    </RouterLink>
    <div class="editor-bar-text">
      <h1>{{ title }}</h1>
      <div class="editor-bar-status"><slot name="status" /></div>
    </div>
    <div class="editor-bar-actions"><slot /></div>
  </header>
</template>

<style scoped>
.editor-bar {
  position: sticky;
  top: 12px;
  z-index: var(--z-header);
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0 -8px 20px;
  padding: 8px 8px 8px 6px;
  border: 1px solid var(--glass-edge);
  border-radius: var(--radius-xl);
  background: var(--glass-surface);
  box-shadow: var(--glass-shadow);
  -webkit-backdrop-filter: var(--glass-filter);
  backdrop-filter: var(--glass-filter);
}

.editor-bar-text {
  flex: 1;
  min-width: 0;
  line-height: 1.25;
}

h1 {
  overflow: hidden;
  font-size: var(--text-md);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.editor-bar-status {
  overflow: hidden;
  color: var(--color-muted);
  font-size: 13.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.editor-bar-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

@media (max-width: 860px) {
  /* Tanpa backdrop-filter: filter membuat aksi `fixed` menempel ke bilah, bukan ke layar. */
  .editor-bar {
    top: 8px;
    margin: 0 -6px 16px;
    background: light-dark(rgb(250 250 253 / 0.95), rgb(38 40 44 / 0.96));
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }

  .editor-bar-actions {
    position: fixed;
    inset: auto 12px calc(12px + env(safe-area-inset-bottom, 0px));
    z-index: var(--z-dock);
    padding: var(--space-2);
    border: 1px solid var(--glass-edge);
    border-radius: var(--radius-2xl);
    background: var(--glass-pop);
    box-shadow: var(--glass-shadow);
    -webkit-backdrop-filter: var(--glass-filter);
    backdrop-filter: var(--glass-filter);
  }

  .editor-bar-actions :deep(.btn) {
    flex: 1;
    min-height: 46px;
    padding-inline: 14px;
  }
}

/* HP mendatar: aksi di pojok kanan bawah saja, tidak selebar layar. */
@media (max-width: 860px) and (max-height: 480px) {
  .editor-bar {
    position: static;
  }

  .editor-bar-actions {
    left: auto;
    bottom: calc(6px + env(safe-area-inset-bottom, 0px));
    padding: 4px;
  }
}

/* HP kecil (320px): empat aksi tetap muat dalam satu baris. */
@media (max-width: 359px) {
  .editor-bar-actions {
    gap: 2px;
    padding: 6px;
  }

  .editor-bar-actions :deep(.iconbtn) {
    width: 40px;
  }

  .editor-bar-actions :deep(.btn) {
    min-width: 0;
    padding-inline: 8px;
    font-size: var(--text-sm);
  }

  .editor-bar-actions :deep(.btn > svg) {
    display: none;
  }
}

@media (prefers-reduced-transparency: reduce) {
  .editor-bar,
  .editor-bar-actions {
    background: var(--panel-field);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}
</style>
