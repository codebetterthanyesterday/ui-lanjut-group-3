<script setup>
/**
 * Pustaka gambar yang dipakai proyek, anggota, dan halaman (E5).
 * Hanya untuk mencari dan membuka: unggah dan ganti gambar dilakukan di editor masing-masing,
 * dan API belum memeriksa pemakaian sehingga penghapusan tidak ditawarkan di sini.
 */
import { computed, onMounted, ref } from 'vue'
import FilterBar from '@/components/admin/FilterBar.vue'
import UiState from '@/components/UiState.vue'
import { useApi } from '@/composables/useApi'

const { data, error, loading, get } = useApi()
const load = () => get('/admin/media')
onMounted(load)

const filters = ref({ search: '' })
const files = computed(() => data.value?.data ?? [])
const visibleFiles = computed(() => {
  const query = filters.value.search.trim().toLocaleLowerCase()
  return files.value.filter((file) =>
    `${file.original_name} ${file.alt_text ?? ''}`.toLocaleLowerCase().includes(query),
  )
})
</script>

<template>
  <section class="page">
    <header class="ahead">
      <h1>Media</h1>
    </header>

    <div class="leaf">
      <FilterBar v-model="filters" search-placeholder="Cari nama berkas atau teks alternatif" />
      <UiState
        :loading="loading || (!data && !error)"
        :error="error"
        :empty="!files.length"
        :rows="3"
        error-title="Gagal memuat media"
        empty-title="Belum ada media"
        empty-text="Gambar yang diunggah di editor proyek, anggota, atau halaman muncul di sini."
        empty-icon="image"
        @retry="load"
      >
        <p v-if="!visibleFiles.length" class="filtered-empty">Tidak ada berkas yang cocok.</p>
        <ul v-else class="plain-list media-grid">
          <li v-for="file in visibleFiles" :key="file.id">
            <a :href="file.url" target="_blank" rel="noopener noreferrer">
              <img :src="file.url" :alt="file.alt_text || file.original_name" loading="lazy" />
              <span class="line-text">
                <b>{{ file.alt_text || file.original_name }}</b>
                <small v-if="file.width">{{ file.width }} × {{ file.height }}</small>
              </span>
            </a>
          </li>
        </ul>
      </UiState>
    </div>
  </section>
</template>

<style scoped>
.media-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 20px;
  padding: 20px 22px 24px;
}

.media-grid a {
  display: grid;
  gap: 8px;
  text-decoration: none;
}

.media-grid img {
  width: 100%;
  aspect-ratio: 8 / 5;
  border-radius: var(--radius-md);
  background: var(--panel-soft);
  object-fit: cover;
}

@media (max-width: 860px) {
  .media-grid {
    grid-template-columns: 1fr 1fr;
    gap: 18px 14px;
    padding: 18px;
  }
}
</style>
