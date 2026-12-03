<script setup>
import AppButton from '@/components/AppButton.vue'
import EmptyState from '@/components/EmptyState.vue'
import SkeletonBlock from '@/components/SkeletonBlock.vue'

/**
 * Empat keadaan UI saat mengambil data dari API (Modul 6):
 *   loading -> skeleton, error -> pesan + tombol Coba lagi, empty -> keadaan kosong, sukses -> slot default
 *
 * Props:
 *  - loading, error (objek/teks error atau null), empty
 *  - skeleton : 'rows' (daftar) | 'works' (kartu karya); rows = jumlah baris skeleton
 *  - errorTitle, emptyTitle, emptyText, emptyIcon : teks bawaan yang bisa diganti
 * Emit: retry  -> tombol "Coba lagi" ditekan
 * Slot: loading, error, empty (mengganti tampilan bawaan), empty-actions, default (data)
 */
const props = defineProps({
  loading: { type: Boolean, default: false },
  error: { type: [Object, String], default: null },
  empty: { type: Boolean, default: false },
  skeleton: { type: String, default: 'rows' },
  rows: { type: Number, default: 5 },
  errorTitle: { type: String, default: 'Gagal memuat data' },
  emptyTitle: { type: String, default: 'Belum ada data' },
  emptyText: { type: String, default: '' },
  emptyIcon: { type: String, default: 'search' },
})
const emit = defineEmits(['retry'])

function errorText() {
  if (typeof props.error === 'string') return props.error
  return props.error?.message ?? 'Server tidak merespons. Periksa koneksi lalu coba lagi.'
}

// Lebar baris skeleton dibuat bervariasi agar terlihat seperti teks sungguhan.
const rowWidth = (i) => `${50 + ((i * 9) % 35)}%`
</script>

<template>
  <div v-if="loading" class="ui-loading" aria-busy="true" aria-label="Memuat">
    <slot name="loading">
      <div v-if="skeleton === 'works'" class="sk-works">
        <div v-for="i in 4" :key="i">
          <SkeletonBlock class="art" />
          <SkeletonBlock style="height: 16px; width: 40%; margin-top: 16px" />
          <SkeletonBlock style="height: 34px; width: 70%; margin-top: 10px" />
        </div>
      </div>
      <div v-else>
        <div v-for="i in rows" :key="i" class="sk-row">
          <SkeletonBlock style="height: 16px" />
          <SkeletonBlock :style="{ height: '44px', width: rowWidth(i) }" />
          <SkeletonBlock style="height: 16px" />
        </div>
      </div>
    </slot>
  </div>

  <slot v-else-if="error" name="error" :retry="() => emit('retry')">
    <EmptyState err icon="alert" :title="errorTitle" :text="errorText()">
      <AppButton icon="refresh" @click="emit('retry')">Coba lagi</AppButton>
    </EmptyState>
  </slot>

  <slot v-else-if="empty" name="empty">
    <EmptyState :icon="emptyIcon" :title="emptyTitle" :text="emptyText">
      <slot name="empty-actions" />
    </EmptyState>
  </slot>

  <slot v-else />
</template>

<style scoped>
.sk-row {
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr) 120px;
  gap: 18px;
  align-items: center;
  padding: 24px 10px;
  border-bottom: 1.5px solid var(--color-line-strong);
}

.sk-works {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 72px 28px;
}

.sk-works .art {
  aspect-ratio: 4 / 3;
  border-radius: var(--radius-2xl);
}

@media (max-width: 900px) {
  .sk-works {
    grid-template-columns: 1fr;
    gap: 44px;
  }
}
</style>
