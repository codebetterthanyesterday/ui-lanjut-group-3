<script setup>
import { computed } from 'vue'

/**
 * Chip status berwarna.
 * Props:
 *  - kind   : 'message' | 'project' | 'member' | 'page'
 *  - status : nilai status dari API (mis. 'sent', 'published', true/false untuk member)
 * Label dan warna diambil dari tabel di bawah; status tak dikenal tampil apa adanya.
 */
const STATUS = {
  message: {
    sent: ['Baru', 'lime'],
    read: ['Dibaca', 'blue'],
    replied: ['Dibalas', 'sage'],
  },
  project: {
    published: ['Terbit', 'sage'],
    draft: ['Draf', 'line'],
    archived: ['Arsip', 'blue'],
    // Panel anggota: gabungan status terbit dan tinjauan admin.
    review: ['Ditinjau', 'blue'],
    returned: ['Perlu diperbaiki', 'lime'],
    changed: ['Terbit, ada perubahan', 'lime'],
    invited: ['Undangan', 'lime'],
    offered: ['Tawaran ketua', 'lime'],
  },
  member: {
    true: ['Tersedia', 'sage'],
    false: ['Sibuk', 'line'],
  },
  // Konten halaman pengunjung (CMS Tampilan, E9)
  page: {
    default: ['Bawaan', 'line'],
    published: ['Terbit', 'sage'],
    draft: ['Ada draf belum terbit', 'lime'],
    scheduled: ['Terjadwal', 'blue'],
  },
}

const props = defineProps({
  kind: { type: String, required: true },
  status: { type: [String, Boolean], required: true },
})

const entry = computed(
  () => STATUS[props.kind]?.[String(props.status)] ?? [String(props.status), ''],
)
</script>

<template>
  <span class="chip" :class="entry[1]">
    <span v-if="kind === 'member'" class="dot" :class="{ off: !status }"></span>
    {{ entry[0] }}
  </span>
</template>

<style scoped>
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 11px;
  border-radius: var(--radius-pill);
  font-size: var(--text-xs);
  font-weight: 700;
  background: var(--color-surface-2);
  color: var(--color-ink);
  white-space: nowrap;
  flex: none;
}

.chip.blue {
  background: var(--color-accent-blue);
  color: var(--color-on-accent);
}

.chip.sage {
  background: var(--color-accent-sage);
  color: var(--color-on-accent);
}

.chip.lime {
  background: var(--color-accent-lime);
  color: var(--color-on-accent);
}

.chip.line {
  background: transparent;
  box-shadow: inset 0 0 0 1.5px var(--color-line-strong);
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-status-on);
}

.dot.off {
  background: var(--color-status-off);
}
</style>
