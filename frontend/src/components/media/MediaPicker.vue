<script setup>
/**
 * Dialog memilih berkas dari pustaka Media.
 * Props: open, endpoint, exclude (id yang tidak ditawarkan), multiple (dialog tetap terbuka)
 * Emit : select(media), close
 */
import { computed, watch } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppModal from '@/components/AppModal.vue'
import FilterBar from '@/components/admin/FilterBar.vue'
import MediaImage from '@/components/MediaImage.vue'
import UiState from '@/components/UiState.vue'
import { useMediaLibrary } from '@/composables/useMediaLibrary'

const props = defineProps({
  open: { type: Boolean, default: false },
  endpoint: { type: String, default: '/admin/media' },
  exclude: { type: Array, default: () => [] },
  multiple: { type: Boolean, default: false },
})
const emit = defineEmits(['select', 'close'])

const library = useMediaLibrary(props.endpoint, { type: 'image' })
const { filters, items, hasMore, loading, loadingMore, error, load, loadMore } = library
const available = computed(() => items.value.filter((item) => !props.exclude.includes(item.id)))

watch(
  () => props.open,
  (open) => open && load(),
  { immediate: true },
)

function pick(media) {
  emit('select', media)
  if (!props.multiple) emit('close')
}
</script>

<template>
  <AppModal :open="open" title="Pilih dari Media" wide @close="emit('close')">
    <div class="picker">
      <FilterBar
        :model-value="{ search: filters.search }"
        search-placeholder="Cari nama berkas atau teks alternatif"
        @update:model-value="filters.search = $event.search"
      />
      <UiState
        :loading="loading"
        :error="error"
        :empty="!available.length && !hasMore"
        :rows="2"
        error-title="Gagal memuat media"
        :empty-title="filters.search ? 'Tidak ada gambar yang cocok' : 'Tidak ada gambar lain'"
        empty-text="Unggah gambar baru dari isian ini atau dari halaman Media."
        empty-icon="image"
        @retry="load"
      >
        <ul class="grid">
          <li v-for="media in available" :key="media.id">
            <button
              type="button"
              :aria-label="`Pilih ${media.alt_text || media.original_name}`"
              @click="pick(media)"
            >
              <MediaImage :src="media.url" alt="" ratio="1" />
              <small>{{ media.alt_text || media.original_name }}</small>
            </button>
          </li>
        </ul>
        <AppButton
          v-if="hasMore"
          class="more"
          variant="soft"
          size="sm"
          :loading="loadingMore"
          @click="loadMore"
        >
          Muat lebih banyak
        </AppButton>
      </UiState>
    </div>
    <template #footer>
      <AppButton variant="ghost" @click="emit('close')">{{
        multiple ? 'Selesai' : 'Batal'
      }}</AppButton>
    </template>
  </AppModal>
</template>

<style scoped>
.picker {
  display: grid;
  gap: var(--space-4);
  padding: var(--space-4) var(--space-5) 0;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.grid button {
  display: grid;
  gap: var(--space-1);
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-ink);
  text-align: left;
  cursor: pointer;
}

.grid button:hover small {
  text-decoration: underline;
}

.grid small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.more {
  margin: var(--space-4) auto 0;
}
</style>
