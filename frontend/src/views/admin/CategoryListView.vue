<script setup>
/**
 * Kelola kategori proyek beserta ikon (E10-07).
 * Daftar (ikon, nama, slug, jumlah proyek), tambah/ubah lewat AppModal (nama + ikon ringkas),
 * dan hapus dengan konfirmasi yang menyebut jumlah proyek terdampak. Proyeknya tidak ikut
 * terhapus, hanya menjadi tanpa kategori.
 */
import { computed, onMounted, reactive, ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import CategoryIcon from '@/components/CategoryIcon.vue'
import FormField from '@/components/FormField.vue'
import FormLock from '@/components/FormLock.vue'
import UiState from '@/components/UiState.vue'
import ActionMenu from '@/components/admin/ActionMenu.vue'
import AdminTable from '@/components/admin/AdminTable.vue'
import LogoField from '@/components/admin/LogoField.vue'
import { useCategories } from '@/composables/useCategories'
import { useFormState } from '@/composables/useFormState'
import { providePendingUploads } from '@/composables/usePendingUploads'
import { useToast } from '@/composables/useToast'

const { categories, loading, loaded, error, fieldErrors, load, save, remove } = useCategories()
const { toast } = useToast()

const columns = [
  { key: 'name', label: 'Kategori' },
  { key: 'slug', label: 'Slug' },
  { key: 'project_count', label: 'Proyek', mobile: true },
  { key: 'actions', label: 'Aksi' },
]

// ---- Tambah / ubah ----
const editing = ref(null) // null = tertutup, {} = baru, kategori = ubah
const form = reactive({ name: '', icon: null })
const isNew = computed(() => !editing.value?.id)
const localError = ref('')
const { uploading } = providePendingUploads()
const { submitting, isRunning, run, saveReason } = useFormState({
  dirty: () =>
    form.name !== (editing.value?.name ?? '') ||
    (form.icon?.id ?? null) !== (editing.value?.icon_media_id ?? editing.value?.icon?.id ?? null),
})
const saveBlock = computed(() => {
  if (uploading.value) return 'Tunggu sampai ikon selesai diunggah.'
  return isNew.value ? '' : saveReason.value
})

function openForm(category = {}) {
  editing.value = category
  form.name = category.name ?? ''
  form.icon = category.icon
    ? {
        id: category.icon_media_id ?? category.icon.id,
        url: category.icon.url,
        alt: category.icon.alt,
      }
    : null
  localError.value = ''
  fieldErrors.value = {}
}

const submit = () => (saveBlock.value ? toast(saveBlock.value) : run('save', saveCategory))

async function saveCategory() {
  localError.value = form.name.trim() ? '' : 'Nama kategori wajib diisi.'
  if (localError.value) return
  const {
    ok,
    category,
    error: err,
  } = await save(editing.value?.id, {
    name: form.name.trim(),
    icon_media_id: form.icon?.id ?? null,
  })
  if (ok) {
    toast(
      isNew.value
        ? `Kategori “${category.name}” ditambahkan.`
        : `Kategori “${category.name}” disimpan.`,
    )
    editing.value = null
  } else if (!Object.keys(fieldErrors.value).length) {
    toast(err?.message ?? 'Gagal menyimpan kategori.', { bad: true })
  }
}

const nameError = computed(() => localError.value || fieldErrors.value.name || '')

// ---- Hapus ----
const deleting = ref(null)

async function confirmDelete() {
  const target = deleting.value
  const result = await run('delete', () => remove(target.id))
  if (!result) return
  deleting.value = null
  const { ok, error: err } = result
  if (ok) toast(`Kategori “${target.name}” dihapus.`)
  else toast(err?.message ?? 'Gagal menghapus kategori.', { bad: true })
}

const deleteText = computed(() => {
  const count = deleting.value?.project_count ?? 0
  return count
    ? `${count} proyek memakai kategori ini. Proyeknya tidak ikut terhapus, tetapi menjadi tanpa kategori.`
    : 'Belum ada proyek yang memakai kategori ini.'
})

onMounted(load)
</script>

<template>
  <section class="page">
    <header class="ahead">
      <h1>Kategori</h1>
      <AppButton icon="plus" class="add" @click="openForm()">Tambah kategori</AppButton>
    </header>

    <div class="leaf">
      <UiState
        :loading="loading || (!loaded && !error)"
        :error="error"
        :empty="loaded && categories.length === 0"
        :rows="4"
        error-title="Gagal memuat kategori"
        empty-title="Belum ada kategori"
        empty-text="Tambahkan kategori pertama, lalu pilih di editor proyek."
        empty-icon="tag"
        @retry="load"
      >
        <template #empty-actions>
          <AppButton icon="plus" @click="openForm()">Tambah kategori</AppButton>
        </template>

        <AdminTable :columns="columns" :rows="categories" caption="Daftar kategori proyek">
          <template #cell-name="{ row }">
            <div class="name-cell">
              <CategoryIcon :icon="row.icon" :name="row.name" :slug="row.slug" class="icon" />
              <b>{{ row.name }}</b>
            </div>
          </template>
          <template #cell-slug="{ row }">
            <code>{{ row.slug }}</code>
          </template>
          <template #cell-project_count="{ row }">
            <span class="line-meta count">{{ row.project_count ?? 0 }} proyek</span>
          </template>
          <template #cell-actions="{ row }">
            <ActionMenu :label="`Aksi ${row.name}`">
              <button
                type="button"
                :aria-label="`Ubah kategori ${row.name}`"
                @click="openForm(row)"
              >
                <AppIcon name="edit" :size="18" />Ubah
              </button>
              <hr />
              <button
                type="button"
                class="danger"
                :aria-label="`Hapus kategori ${row.name}`"
                @click="deleting = row"
              >
                <AppIcon name="trash" :size="18" />Hapus
              </button>
            </ActionMenu>
          </template>
        </AdminTable>
      </UiState>
    </div>

    <AppModal
      :open="Boolean(editing)"
      :title="isNew ? 'Tambah kategori' : `Ubah kategori`"
      :busy="submitting"
      @close="editing = null"
    >
      <form class="cat-form" novalidate @submit.prevent="submit">
        <FormLock :locked="submitting">
          <FormField
            v-slot="{ id, invalid, describedBy }"
            label="Nama kategori"
            for-id="category-name"
            required
            :error="nameError"
          >
            <input
              :id="id"
              v-model="form.name"
              class="inp"
              maxlength="60"
              placeholder="Contoh: Web App"
              :aria-invalid="invalid"
              :aria-describedby="describedBy"
            />
          </FormField>
          <LogoField
            v-model="form.icon"
            :org="form.name"
            label="Ikon kategori"
            noun="ikon"
            :error="fieldErrors.icon_media_id || ''"
          />
          <p class="hint">
            Tanpa ikon, filter Karya memakai lingkaran berwarna dengan huruf awal kategori.
          </p>
        </FormLock>
      </form>
      <template #footer>
        <AppButton variant="ghost" :disabled="submitting" @click="editing = null">Batal</AppButton>
        <AppButton
          icon="check"
          class="save"
          :loading="isRunning('save')"
          :disabled="Boolean(saveBlock)"
          :disabled-reason="saveBlock"
          @click="submit"
        >
          {{ isNew ? 'Tambah' : 'Simpan' }}
        </AppButton>
      </template>
    </AppModal>

    <AppModal
      :open="Boolean(deleting)"
      :title="`Hapus kategori “${deleting?.name ?? ''}”?`"
      :busy="submitting"
      @close="deleting = null"
    >
      <p class="sb2">{{ deleteText }}</p>
      <template #footer>
        <AppButton variant="ghost" :disabled="submitting" @click="deleting = null">Batal</AppButton>
        <AppButton
          variant="danger"
          icon="trash"
          class="confirm-delete"
          :loading="isRunning('delete')"
          @click="confirmDelete"
        >
          Hapus kategori
        </AppButton>
      </template>
    </AppModal>
  </section>
</template>

<style scoped>
.name-cell {
  display: flex;
  align-items: center;
  gap: 14px;
}

.name-cell .icon {
  --size: 36px;
}

code {
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.cat-form {
  display: grid;
  gap: var(--space-4);
  padding: var(--space-3) var(--space-5) 0;
}

.hint {
  color: var(--color-muted);
  font-size: var(--text-sm);
}

@media (max-width: 860px) {
  .count {
    margin-left: 50px;
  }
}
</style>
