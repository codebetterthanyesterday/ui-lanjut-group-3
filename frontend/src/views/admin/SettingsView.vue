<script setup>
/**
 * Pengaturan aplikasi: sakelar fitur yang tersimpan di server (Modul 6).
 * Kontak, media sosial, dan nama situs tetap di Tampilan situs > Global.
 */
import { onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import UiState from '@/components/UiState.vue'
import { useFeatures } from '@/composables/useFeatures'
import { useFormState } from '@/composables/useFormState'
import { useToast } from '@/composables/useToast'

const { features, loading, error, loadFeatures, setFeature } = useFeatures()
const { submitting, run } = useFormState()
const { toast } = useToast()

onMounted(loadFeatures)

const togglePresentation = () =>
  run('presentation', async () => {
    const enabled = !features.presentation
    try {
      await setFeature('presentation', enabled)
      toast(enabled ? 'Mode presentasi tersedia.' : 'Mode presentasi dinonaktifkan.')
    } catch (err) {
      toast(err?.message ?? 'Pengaturan gagal disimpan.', { bad: true })
    }
  })
</script>

<template>
  <section class="page settings">
    <header class="ahead">
      <h1>Pengaturan</h1>
    </header>

    <UiState :loading="loading && !submitting" :error="error" @retry="loadFeatures">
      <div class="leaf">
        <div class="setting">
          <div>
            <h2 id="set-presentation">Mode presentasi</h2>
            <p id="set-presentation-hint">
              Menampilkan tombol Presentasi di header situs dan menu panel. Tombol itu membuka
              panduan demo, komponen penilaian, dan peta modul. Selama aktif, semua pengunjung
              melihat tombolnya.
            </p>
          </div>
          <button
            type="button"
            class="switch"
            role="switch"
            :aria-checked="features.presentation"
            aria-labelledby="set-presentation"
            aria-describedby="set-presentation-hint"
            :aria-busy="submitting"
            :disabled="submitting"
            @click="togglePresentation"
          ></button>
        </div>
        <RouterLink :to="{ name: 'admin-page-edit', params: { key: 'global' } }" class="setting">
          <div>
            <h2>Identitas, kontak, dan media sosial</h2>
            <p>Diatur di Tampilan situs, bagian Global.</p>
          </div>
          <AppIcon name="chevR" />
        </RouterLink>
      </div>
    </UiState>
  </section>
</template>

<style scoped>
.setting {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-6);
  padding: 20px 22px;
  color: inherit;
  text-decoration: none;
}

.setting + .setting {
  border-top: 1px solid var(--color-line);
}

a.setting:hover {
  background: var(--panel-hover);
}

a.setting svg {
  flex: none;
  color: var(--color-muted);
}

h2 {
  font-size: var(--text-base);
  letter-spacing: 0;
}

p {
  max-width: 60ch;
  margin-top: 4px;
  color: var(--color-muted);
  font-size: var(--text-sm);
}
</style>
