<script setup>
/** Pengajuan proyek yang menunggu keputusan admin. Tidak tampil bila antreannya kosong. */
import { computed, onMounted, ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import FormField from '@/components/FormField.vue'
import RichText from '@/components/RichText.vue'
import MediaImage from '@/components/MediaImage.vue'
import { apiFetch } from '@/composables/useApi'
import { useFormState } from '@/composables/useFormState'
import { useToast } from '@/composables/useToast'

const props = defineProps({
  /** Langsung buka pengajuan proyek ini, mis. dari tautan di editor. */
  projectId: { type: Number, default: null },
})
const emit = defineEmits(['decided'])
const { toast } = useToast()

const LABELS = {
  title: 'Judul',
  summary: 'Ringkasan',
  body: 'Cerita',
  category_id: 'Kategori',
  year: 'Tahun',
  client: 'Klien',
  tone: 'Warna pita',
  highlights: 'Poin sorotan',
  stack: 'Teknologi',
  cover_media_id: 'Sampul',
  gallery: 'Galeri',
}
const TONES = { blue: 'Biru', sage: 'Sage', lime: 'Lime' }

const reviews = ref([])
const failed = ref(false)
const current = ref(null)
const note = ref('')
const noteError = ref('')
const problem = ref('')
const { submitting: busy, isRunning, run } = useFormState()
const reloading = ref(false)

const kindOf = (review) => {
  if (review.kind === 'archive') return 'Minta ditarik dari situs'
  if (review.project.status === 'published') return 'Perubahan isi'
  return review.project.status === 'archived' ? 'Terbit lagi' : 'Terbit pertama'
}

async function load() {
  reloading.value = true
  try {
    reviews.value = (await apiFetch('/admin/project-reviews')).data ?? []
    failed.value = false
  } catch {
    failed.value = true
  } finally {
    reloading.value = false
  }
}
onMounted(async () => {
  await load()
  const linked = reviews.value.find((review) => review.project.id === props.projectId)
  if (linked) show(linked)
})

function show(review) {
  current.value = review
  note.value = noteError.value = problem.value = ''
}

/** Nilai kolom sebagai gambar atau teks yang bisa dibaca admin. */
function display(field, side) {
  const value = side[field]
  const { images, categories } = current.value
  if (field === 'cover_media_id') return { images: value ? [{ ...images[value] }] : [] }
  if (field === 'gallery')
    return { images: (value ?? []).map((g) => ({ ...images[g.media_id], caption: g.caption })) }
  if (field === 'category_id') return { text: categories[value] }
  if (field === 'tone') return { text: TONES[value] }
  if (field === 'body') return { text: value, html: side.body_html }
  return { text: Array.isArray(value) ? value.join(', ') : value }
}

const rows = computed(() => {
  const review = current.value
  if (!review || review.kind === 'archive') return []
  return Object.keys(LABELS)
    .filter((field) => field in review.content)
    .map((field) => {
      const after = display(field, review.content)
      const before = field in review.before ? display(field, review.before) : null
      const same = Boolean(before?.html) && before.html === after.html
      return { label: LABELS[field], after, before, same }
    })
    .filter(({ before, after }) => before || after.text || after.images?.length)
})

const decide = (action) => run(action, () => send(action))

async function send(action) {
  noteError.value = problem.value = ''
  if (action === 'return' && !note.value.trim()) {
    noteError.value = 'Tulis apa yang perlu diperbaiki.'
    return
  }
  const { project, conflict } = current.value
  try {
    await apiFetch(`/admin/projects/${project.id}/review`, {
      method: 'POST',
      body: {
        action,
        note: action === 'return' ? note.value.trim() : null,
        version: project.version,
        draft_version: project.draft_version,
        rebase: conflict,
      },
    })
    current.value = null
    toast(action === 'approve' ? 'Pengajuan disetujui' : 'Dikembalikan ke ketua')
    emit('decided')
    await load()
  } catch (err) {
    problem.value =
      Object.values(err.fieldErrors ?? {}).join(' ') || err.payload?.message || err.message
  }
}
</script>

<template>
  <section v-if="reviews.length || failed" class="leaf reviews" aria-labelledby="reviews-title">
    <header class="leaf-head">
      <h2 id="reviews-title">Menunggu tinjauan</h2>
      <span v-if="reviews.length" class="line-meta">{{ reviews.length }} pengajuan</span>
    </header>
    <div v-if="failed" class="line">
      <span class="line-text">Antrean tinjauan gagal dimuat.</span>
      <AppButton size="sm" variant="soft" :loading="reloading" @click="load">Coba lagi</AppButton>
    </div>
    <ul v-else class="plain-list">
      <li v-for="review in reviews" :key="review.id" class="line-item">
        <button type="button" class="line" @click="show(review)">
          <span class="line-text">
            <b>{{ review.content.title ?? review.project.title }}</b>
            <small>{{ [kindOf(review), review.lead?.name].filter(Boolean).join(' · ') }}</small>
          </span>
          <span class="line-meta">Tinjau</span>
          <AppIcon name="chevR" :size="18" />
        </button>
      </li>
    </ul>

    <AppModal
      :open="Boolean(current)"
      :title="current?.project.title"
      wide
      :busy="busy"
      @close="current = null"
    >
      <div v-if="current" class="review">
        <p>
          {{ kindOf(current) }}. Ketua: {{ current.lead?.name ?? 'belum ada' }}.
          <template v-if="current.kind === 'archive'">
            Jika disetujui, proyek pindah ke arsip dan hilang dari situs.
          </template>
        </p>
        <p v-if="current.conflict" class="alert" role="status">
          Versi terbit sudah diubah sejak perubahan ini dibuat. Menyetujui akan menimpanya.
        </p>
        <dl v-if="rows.length" class="content">
          <div v-for="row in rows" :key="row.label" :class="{ compare: row.before }">
            <dt>
              {{ row.label }}
              <small v-if="row.same">
                Tampilannya sama, hanya penulisan Markdown-nya yang berbeda.
              </small>
            </dt>
            <dd
              v-for="(side, key) in { before: row.before, after: row.after }"
              v-show="side"
              :key="key"
              :class="key"
            >
              <template v-if="side">
                <small v-if="row.before">{{ key === 'before' ? 'Sekarang' : 'Menjadi' }}</small>
                <ul v-if="side.images?.length" class="images">
                  <li v-for="(image, i) in side.images" :key="i">
                    <MediaImage :src="image.url" :alt="image.alt || row.label" ratio="4 / 3" />
                    <small v-if="image.caption">{{ image.caption }}</small>
                  </li>
                </ul>
                <RichText v-else-if="side.html && !row.same" :html="side.html" />
                <span v-else>{{ side.text || 'Kosong' }}</span>
              </template>
            </dd>
          </div>
        </dl>
        <FormField
          v-slot="{ id, invalid, describedBy }"
          label="Catatan untuk ketua"
          hint="Wajib diisi bila dikembalikan"
          :error="noteError"
        >
          <textarea
            :id="id"
            v-model="note"
            class="inp"
            rows="3"
            maxlength="2000"
            :disabled="busy"
            :aria-invalid="invalid"
            :aria-describedby="describedBy"
          ></textarea>
        </FormField>
        <p v-if="problem" class="alert" role="alert">{{ problem }}</p>
      </div>
      <template #footer>
        <AppButton
          variant="ghost"
          :loading="isRunning('return')"
          :disabled="busy"
          @click="decide('return')"
          >Kembalikan</AppButton
        >
        <AppButton
          icon="check"
          :loading="isRunning('approve')"
          :disabled="busy"
          @click="decide('approve')"
          >Setujui</AppButton
        >
      </template>
    </AppModal>
  </section>
</template>

<style scoped>
.reviews {
  margin-bottom: var(--space-4);
}

.review {
  display: grid;
  gap: var(--space-4);
  padding: 8px 24px 0;
}

.content {
  display: grid;
  margin: 0;
}

.content > div {
  padding: 12px 0;
  border-top: 1px solid var(--color-line-strong);
}

dt {
  font-size: var(--text-sm);
  font-weight: 700;
}

dt small {
  font-weight: var(--weight-regular);
}

dd {
  margin: 4px 0 0;
  overflow-wrap: anywhere;
  white-space: pre-line;
}

dt small,
dd small {
  display: block;
  color: var(--color-muted);
  font-size: var(--text-sm);
}

@media (max-width: 699px) {
  dd.before + dd.after {
    margin-top: var(--space-4);
  }
}

/* Layar lebar: isi lama dan baru bersebelahan. */
@media (min-width: 700px) {
  .compare {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: var(--space-5);
  }

  .compare > dt {
    grid-column: 1 / -1;
  }
}

dd.before {
  color: var(--color-muted);
}

.images {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: var(--space-2);
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
  white-space: normal;
}

.images :deep(.media-image) {
  border-radius: var(--radius-md);
}

.alert {
  color: var(--color-danger);
  font-weight: var(--weight-semibold);
}
</style>
