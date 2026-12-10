<script setup>
/**
 * Editor satu halaman pengunjung (E9-11 s.d. E9-15, Modul 3, 4, 5).
 * Form tidak ditulis tangan: setiap seksi dan isian dibangkitkan dari skema
 * src/content/<halaman>.js lewat CmsField (<component :is>).
 * Alur konten: Simpan draf -> Terbitkan (pengunjung baru melihatnya) atau Buang draf.
 * Meninggalkan editor dengan perubahan belum disimpan memunculkan dialog konfirmasi.
 * Riwayat revisi: pulihkan versi terbit lama ke draf, lalu toast Urungkan 6 detik.
 * Bandingkan revisi (E9-20): pulihkan satu isian ke form (belum disimpan), dengan Urungkan.
 * Klik-untuk-ubah: klik teks di pratinjau -> isiannya digulir ke tengah dan difokuskan.
 * Jadwal terbit (E9-21): draf diterbitkan otomatis pada waktu yang dipilih; bisa dibatalkan.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import FormField from '@/components/FormField.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UiState from '@/components/UiState.vue'
import CmsField from '@/components/cms/CmsField.vue'
import FieldSearch from '@/components/cms/FieldSearch.vue'
import PagePreview from '@/components/cms/PagePreview.vue'
import RevisionPanel from '@/components/cms/RevisionPanel.vue'
import SectionOrder from '@/components/cms/SectionOrder.vue'
import SeoPreview from '@/components/cms/SeoPreview.vue'
import { fieldId } from '@/components/cms/fieldId'
import { setBreadcrumbLabel } from '@/composables/useBreadcrumb'
import { getPage } from '@/content'
import { clone, getPath } from '@/content/diff'
import { normalizeLayout } from '@/content/layout'
import { usePageEditor } from '@/composables/usePageEditor'
import { useToast } from '@/composables/useToast'

const props = defineProps({
  /** Kunci halaman dari URL /admin/pages/:key (nama `key` dicadangkan Vue). */
  pageKey: { type: String, required: true },
})

const editor = usePageEditor(props.pageKey)
const {
  page,
  defaults,
  record,
  form,
  loading,
  saving,
  publishing,
  discarding,
  restoring,
  scheduling,
  busy,
  error,
  saveError,
  fieldErrors,
  dirty,
  hasDraft,
  scheduledAt,
} = editor
const { toast } = useToast()

const status = computed(() => {
  if (hasDraft.value && scheduledAt.value) return 'scheduled'
  if (hasDraft.value) return 'draft'
  if (record.value?.published_at) return 'published'
  return 'default'
})

// Seksi yang disembunyikan lewat Susunan seksi (E9-14) ditandai di judul fieldset-nya.
const hiddenSections = computed(() =>
  page.layout ? normalizeLayout(page.layout, form.value.layout).hidden : [],
)

const errorCount = computed(() => Object.keys(fieldErrors.value).length)
const canPublish = computed(() => hasDraft.value || dirty.value)

async function save() {
  if (busy.value) return false
  const ok = await editor.save()
  if (ok) toast('Draf disimpan. Pengunjung belum melihat perubahan ini.')
  else toast('Periksa kembali isian yang ditandai.', { bad: true })
  return ok
}

// ---- Pratinjau langsung (E9-13) ----
// Layar lebar: panel di kanan, terbuka sejak awal. Layar sempit: lembar penuh lewat tombol.
const WIDE = '(min-width: 1200px)'
const showPreview = ref(typeof window !== 'undefined' && window.matchMedia?.(WIDE).matches)
// Layar penuh (E9-23): wadah pratinjau dinaikkan ke lapisan modal agar menutupi bar editor.
const previewFullscreen = ref(false)
watch(showPreview, (open) => {
  if (!open) previewFullscreen.value = false
})

// ---- Klik-untuk-ubah (E9-19) ----
// Pratinjau mengirim { key, path } teks yang diklik. Isian halaman ini langsung difokuskan;
// teks milik halaman lain (mis. header/footer = Global) ditawarkan untuk dibuka.
const route = useRoute()
const router = useRouter()
const flashed = ref(null)

async function focusField(path) {
  // Layar sempit: pratinjau menutupi form, jadi tutup dulu.
  if (!window.matchMedia?.(WIDE).matches) showPreview.value = false
  await nextTick()
  // Jalur paling spesifik dulu; bila isiannya tidak punya elemen sendiri (mis. label di
  // dalam isian menu), naik ke induknya: "nav.header.0.label" -> "nav.header".
  let el = null
  for (let parts = path.split('.'); parts.length && !el; parts.pop()) {
    el = document.getElementById(fieldId(parts.join('.')))
  }
  const box = el?.closest('.cms-field')
  if (!box) return false
  box.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const control = el.matches('input, textarea, select, button')
    ? el
    : el.querySelector('input, textarea, select, button')
  control?.focus({ preventScroll: true })
  flashed.value?.classList.remove('flash')
  box.classList.add('flash')
  flashed.value = box
  return true
}

async function onPreviewFocus({ key, path }) {
  if (key === page.key) {
    if (!(await focusField(path))) toast('Isian untuk teks ini tidak ditemukan.', { bad: true })
    return
  }
  const other = getPage(key)
  toast(`Teks ini diatur di halaman ${other.label}.`, {
    action: {
      label: `Buka ${other.label}`,
      onClick: () =>
        router.push({ name: 'admin-page-edit', params: { key }, query: { field: path } }),
    },
  })
}

// Dibuka dari halaman lain lewat ?field=jalur: fokuskan isiannya setelah konten dimuat.
watch(record, async (value) => {
  const path = route.query.field
  if (!value || typeof path !== 'string') return
  await nextTick()
  focusField(path)
  router.replace({ query: {} })
})

// ---- Terbitkan & buang draf (konfirmasi lewat AppModal) ----
const confirm = ref(null) // 'publish' | 'discard' | 'schedule' | null

async function publish() {
  confirm.value = null
  const ok = await editor.publish()
  if (ok) toast(`${page.label} diterbitkan. Pengunjung sekarang melihat versi ini.`)
  else if (errorCount.value) toast('Periksa kembali isian yang ditandai.', { bad: true })
  else toast(saveError.value?.message ?? 'Gagal menerbitkan.', { bad: true })
}

async function discard() {
  confirm.value = null
  const ok = await editor.discard()
  if (ok) toast('Draf dibuang. Isian kembali ke versi yang sedang terbit.')
  else toast(saveError.value?.message ?? 'Gagal membuang draf.', { bad: true })
}

// ---- Riwayat revisi (E9-15) ----
// Pulihkan = isi draf dari revisi lama (bukan langsung terbit). Toast Urungkan 6 detik
// mengembalikan draf sebelumnya; bila sebelumnya tidak ada draf, draf dibuang lagi.
const UNDO_DURATION = 6000
const showHistory = ref(false)
const pendingRestore = ref(null) // revisi yang menunggu konfirmasi karena ada perubahan belum disimpan
const DATE = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })

function askRestore(revision) {
  if (dirty.value) pendingRestore.value = revision
  else restoreRevision(revision)
}

async function restoreRevision(revision) {
  pendingRestore.value = null
  showHistory.value = false
  const { ok, previous } = await editor.restore(revision.id)
  if (!ok) {
    toast(saveError.value?.message ?? 'Gagal memulihkan revisi.', { bad: true })
    return
  }
  const when = revision.published_at ? DATE.format(new Date(revision.published_at)) : 'lama'
  toast(`Revisi ${when} dipulihkan ke draf.`, {
    duration: UNDO_DURATION,
    action: { label: 'Urungkan', onClick: () => undoRestore(previous) },
  })
}

async function undoRestore(previous) {
  const ok = await editor.restoreDraft(previous)
  if (ok) toast('Pemulihan diurungkan. Draf kembali seperti sebelumnya.')
  else toast(saveError.value?.message ?? 'Gagal mengurungkan pemulihan.', { bad: true })
}

// ---- Pulihkan satu isian dari tampilan Bandingkan (E9-20) ----
// Hanya mengubah form (tidak menyimpan), jadi editor menjadi "belum disimpan".
function setField(path, value) {
  const keys = path.split('.')
  const last = keys.pop()
  const parent = keys.length ? getPath(form.value, keys.join('.')) : form.value
  if (parent) parent[last] = value
}

function restoreField({ path, value, label }) {
  const previous = clone(getPath(form.value, path))
  setField(path, value)
  toast(`Isian “${label}” dipulihkan dari revisi. Simpan draf untuk menyimpannya.`, {
    duration: UNDO_DURATION,
    action: {
      label: 'Urungkan',
      onClick: () => {
        setField(path, previous)
        toast(`Isian “${label}” dikembalikan seperti sebelumnya.`)
      },
    },
  })
}

// ---- Jadwal terbit otomatis (E9-21) ----
const SCHEDULE_DATE = new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeStyle: 'short' })
const scheduleInput = ref('') // nilai <input type="datetime-local">, zona waktu lokal
const scheduleNow = ref(Date.now())

/** Date -> "YYYY-MM-DDTHH:mm" dalam zona waktu lokal, format datetime-local. */
function toLocalInput(date) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const scheduleMin = computed(() => toLocalInput(new Date(scheduleNow.value + 60_000)))
const scheduleDate = computed(() => (scheduleInput.value ? new Date(scheduleInput.value) : null))
const scheduleError = computed(() => {
  const date = scheduleDate.value
  if (!date || Number.isNaN(date.getTime())) return 'Pilih tanggal dan jam terbit.'
  if (date.getTime() <= scheduleNow.value) return 'Waktu terbit harus setelah sekarang.'
  return ''
})
const scheduledLabel = computed(() =>
  scheduledAt.value ? DATE.format(new Date(scheduledAt.value)) : '',
)

function openSchedule() {
  scheduleNow.value = Date.now()
  // Usulan awal: satu jam lagi, dibulatkan ke menit.
  scheduleInput.value = scheduledAt.value
    ? toLocalInput(new Date(scheduledAt.value))
    : toLocalInput(new Date(scheduleNow.value + 60 * 60_000))
  confirm.value = 'schedule'
}

async function schedule() {
  scheduleNow.value = Date.now()
  if (scheduleError.value) return
  confirm.value = null
  const ok = await editor.schedule(scheduleDate.value.toISOString())
  if (ok) {
    toast(`${page.label} dijadwalkan terbit ${SCHEDULE_DATE.format(scheduleDate.value)}.`)
  } else if (errorCount.value) {
    toast('Periksa kembali isian yang ditandai.', { bad: true })
  } else {
    toast(saveError.value?.message ?? 'Gagal menjadwalkan.', { bad: true })
  }
}

async function cancelSchedule() {
  const ok = await editor.cancelSchedule()
  if (ok) toast('Jadwal terbit dibatalkan. Draf tetap tersimpan.')
  else toast(saveError.value?.message ?? 'Gagal membatalkan jadwal.', { bad: true })
}

// Editor terbuka saat jadwal tiba: muat ulang supaya status berubah menjadi Terbit.
// Tidak dimuat ulang bila ada perubahan yang belum disimpan, agar ketikan tidak hilang.
const MAX_TIMER = 2_147_483_647
let scheduleTimer = null
watch(scheduledAt, (value) => {
  clearTimeout(scheduleTimer)
  if (!value) return
  const delay = new Date(value).getTime() - Date.now() + 2000
  if (delay > MAX_TIMER) return
  scheduleTimer = setTimeout(
    async () => {
      if (dirty.value || busy.value) return
      await editor.load()
      if (!scheduledAt.value) toast(`${page.label} sudah terbit sesuai jadwal.`)
    },
    Math.max(delay, 0),
  )
})

// ---- Peringatan perubahan belum disimpan (Modul 5: navigation guard) ----
const leaving = ref(null) // fungsi resolve dari guard yang sedang menunggu jawaban

onBeforeRouteLeave(() => {
  if (!dirty.value) return true
  return new Promise((resolve) => {
    leaving.value = resolve
  })
})

function answerLeave(go) {
  leaving.value?.(go)
  leaving.value = null
}

async function saveAndLeave() {
  const ok = await save()
  answerLeave(ok)
}

function onBeforeUnload(event) {
  if (!dirty.value) return
  event.preventDefault()
  event.returnValue = ''
}

onMounted(() => {
  setBreadcrumbLabel(page.label)
  editor.load()
  window.addEventListener('beforeunload', onBeforeUnload)
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', onBeforeUnload)
  clearTimeout(scheduleTimer)
})
</script>

<template>
  <section class="page editor">
    <header class="ahead">
      <div>
        <small>Tampilan situs</small>
        <h1>{{ page.label }}</h1>
        <p>{{ page.description }}</p>
      </div>
      <StatusBadge kind="page" :status="status" />
    </header>

    <UiState
      :loading="loading || (!record && !error)"
      :error="error"
      :rows="6"
      error-title="Gagal memuat konten halaman"
      @retry="editor.load"
    >
      <div class="workspace" :class="{ 'with-preview': showPreview }">
        <form novalidate @submit.prevent="save">
          <div class="bar">
            <FieldSearch :sections="page.sections" />
            <p v-if="errorCount" class="bad" role="alert">
              {{ errorCount }} isian perlu diperbaiki.
            </p>
            <p v-else-if="dirty" class="note">Ada perubahan yang belum disimpan.</p>
            <div v-if="scheduledAt && hasDraft" class="scheduled" role="status">
              <AppIcon name="clock" :size="16" />
              <span>Terbit otomatis {{ scheduledLabel }}</span>
              <button
                type="button"
                class="cancel-schedule"
                :disabled="busy"
                @click="cancelSchedule"
              >
                Batalkan jadwal
              </button>
            </div>
            <div class="actions">
              <AppButton
                v-if="!showPreview"
                variant="ghost"
                icon="monitor"
                class="open-preview"
                @click="showPreview = true"
              >
                Pratinjau
              </AppButton>
              <AppButton
                variant="ghost"
                icon="history"
                class="open-history"
                :loading="restoring"
                :disabled="busy"
                @click="showHistory = true"
              >
                Riwayat
              </AppButton>
              <AppButton
                v-if="hasDraft"
                variant="ghost"
                icon="trash"
                :disabled="busy"
                :loading="discarding"
                @click="confirm = 'discard'"
              >
                Buang draf
              </AppButton>
              <AppButton
                type="submit"
                variant="soft"
                icon="check"
                :loading="saving"
                :disabled="!dirty || busy"
              >
                Simpan draf
              </AppButton>
              <AppButton
                variant="ghost"
                icon="clock"
                class="open-schedule"
                :loading="scheduling"
                :disabled="!canPublish || busy"
                @click="openSchedule"
              >
                {{ scheduledAt ? 'Ubah jadwal' : 'Jadwalkan' }}
              </AppButton>
              <AppButton
                icon="send"
                :loading="publishing"
                :disabled="!canPublish || busy"
                @click="confirm = 'publish'"
              >
                Terbitkan
              </AppButton>
            </div>
          </div>

          <fieldset v-if="page.layout" class="section layout" :disabled="busy">
            <legend>Susunan seksi</legend>
            <p class="hint">
              Geser atau pakai tombol panah untuk mengurutkan. Seksi yang disembunyikan tetap
              tersimpan dan bisa ditampilkan lagi.
            </p>
            <SectionOrder v-model="form.layout" :ids="page.layout" :sections="page.sections" />
          </fieldset>

          <fieldset
            v-for="(section, name) in page.sections"
            :key="name"
            class="section"
            :disabled="busy"
          >
            <legend>
              {{ section.label }}
              <small v-if="hiddenSections.includes(name)" class="off">disembunyikan</small>
            </legend>
            <p v-if="section.hint" class="hint">{{ section.hint }}</p>
            <CmsField
              v-for="(field, fieldName) in section.fields"
              :key="fieldName"
              v-model="form[name][fieldName]"
              :field="field"
              :path="`${name}.${fieldName}`"
              :default-value="defaults[name][fieldName]"
              :errors="fieldErrors"
            />
            <SeoPreview
              v-if="name === 'seo'"
              :page-key="page.key"
              :route="page.route"
              :content="form"
            />
          </fieldset>
        </form>

        <aside
          v-if="showPreview"
          class="preview-pane"
          :class="{ fullscreen: previewFullscreen }"
          aria-label="Pratinjau halaman"
        >
          <PagePreview
            :page-key="page.key"
            :route="page.route"
            :content="form"
            @close="showPreview = false"
            @focus-field="onPreviewFocus"
            @fullscreen="previewFullscreen = $event"
          />
        </aside>
      </div>
    </UiState>

    <AppModal
      :open="confirm === 'publish'"
      :title="`Terbitkan ${page.label}?`"
      @close="confirm = null"
    >
      <p class="sb2">
        Pengunjung akan langsung melihat versi ini<template v-if="dirty"
          >, termasuk perubahan yang belum disimpan</template
        >. Versi yang sedang terbit tetap tersimpan di riwayat revisi.
      </p>
      <template #footer>
        <AppButton variant="ghost" @click="confirm = null">Batal</AppButton>
        <AppButton icon="send" class="confirm-publish" @click="publish">Terbitkan</AppButton>
      </template>
    </AppModal>

    <AppModal
      :open="confirm === 'schedule'"
      :title="`Jadwalkan ${page.label}`"
      @close="confirm = null"
    >
      <p class="sb2">
        Draf<template v-if="dirty"> (termasuk perubahan yang belum disimpan)</template> akan terbit
        otomatis pada waktu ini. Sampai saat itu pengunjung masih melihat versi yang sedang terbit.
      </p>
      <form class="schedule-form" novalidate @submit.prevent="schedule">
        <FormField
          v-slot="{ id, invalid, describedBy }"
          label="Tanggal dan jam terbit"
          for-id="schedule-at"
          hint="Waktu setempat"
        >
          <input
            :id="id"
            v-model="scheduleInput"
            type="datetime-local"
            class="inp"
            :min="scheduleMin"
            required
            :aria-invalid="invalid"
            :aria-describedby="describedBy ?? 'schedule-preview'"
          />
        </FormField>
        <p id="schedule-preview" class="preview" :class="{ bad: scheduleError }" aria-live="polite">
          <template v-if="scheduleError">{{ scheduleError }}</template>
          <template v-else>Terbit {{ SCHEDULE_DATE.format(scheduleDate) }}</template>
        </p>
      </form>
      <template #footer>
        <AppButton variant="ghost" @click="confirm = null">Batal</AppButton>
        <AppButton
          icon="clock"
          class="confirm-schedule"
          :disabled="Boolean(scheduleError)"
          @click="schedule"
        >
          Jadwalkan
        </AppButton>
      </template>
    </AppModal>

    <RevisionPanel
      v-if="showHistory"
      :page-key="page.key"
      :published="record?.published ?? {}"
      :busy="busy"
      :current="form"
      @restore="askRestore"
      @restore-field="restoreField"
      @close="showHistory = false"
    />

    <AppModal
      :open="Boolean(pendingRestore)"
      title="Pulihkan revisi ini?"
      @close="pendingRestore = null"
    >
      <p class="sb2">
        Perubahan yang belum disimpan akan diganti isi revisi ini. Draf yang tersimpan masih bisa
        dikembalikan lewat tombol Urungkan.
      </p>
      <template #footer>
        <AppButton variant="ghost" @click="pendingRestore = null">Batal</AppButton>
        <AppButton icon="history" class="confirm-restore" @click="restoreRevision(pendingRestore)">
          Pulihkan
        </AppButton>
      </template>
    </AppModal>

    <AppModal :open="confirm === 'discard'" title="Buang draf?" @close="confirm = null">
      <p class="sb2">
        Semua isian kembali ke versi yang sedang terbit. Draf yang dibuang tidak bisa dipulihkan.
      </p>
      <template #footer>
        <AppButton variant="ghost" @click="confirm = null">Batal</AppButton>
        <AppButton variant="danger" icon="trash" class="confirm-discard" @click="discard">
          Buang draf
        </AppButton>
      </template>
    </AppModal>

    <AppModal
      :open="Boolean(leaving)"
      title="Tinggalkan tanpa menyimpan?"
      @close="answerLeave(false)"
    >
      <p class="sb2">Ada perubahan di {{ page.label }} yang belum disimpan sebagai draf.</p>
      <template #footer>
        <AppButton variant="ghost" @click="answerLeave(false)">Tetap di sini</AppButton>
        <AppButton variant="danger" class="confirm-leave" @click="answerLeave(true)">
          Buang perubahan
        </AppButton>
        <AppButton icon="check" class="save-leave" :loading="saving" @click="saveAndLeave">
          Simpan draf
        </AppButton>
      </template>
    </AppModal>
  </section>
</template>

<style scoped>
.workspace {
  display: grid;
  gap: var(--space-5);
  align-items: start;
}

.workspace > form {
  max-width: 52rem;
}

.preview-pane {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal);
  padding: var(--space-3);
  background: var(--color-bg);
}

.preview-pane.fullscreen {
  z-index: var(--z-modal);
}

@media (min-width: 1200px) {
  .workspace.with-preview {
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  }

  .preview-pane {
    position: sticky;
    inset: auto;
    top: var(--space-4);
    z-index: auto;
    height: calc(100vh - 2 * var(--space-4));
    padding: 0;
  }

  .preview-pane.fullscreen {
    z-index: var(--z-modal);
  }
}

.ahead {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-4);
  padding-bottom: var(--space-4);
  border-bottom: 1.5px solid var(--color-ink);
  margin-bottom: var(--space-5);
}

.ahead small {
  font-weight: 700;
  color: var(--color-muted);
}

.ahead h1 {
  font-size: clamp(32px, 4.5vw, 56px);
  font-weight: var(--weight-black);
  letter-spacing: -0.05em;
  line-height: 0.92;
  margin-top: 6px;
}

.ahead p {
  color: var(--color-muted);
  margin-top: var(--space-2);
  font-weight: var(--weight-semibold);
}

form {
  display: grid;
  gap: var(--space-5);
}

.bar {
  position: sticky;
  top: 0;
  z-index: var(--z-header);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) 0;
  background: var(--color-bg);
}

.bar > :first-child {
  flex: 1 1 16rem;
}

.bar p {
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.note {
  color: var(--color-muted);
}

.scheduled {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  padding: 6px 6px 6px 12px;
  border-radius: var(--radius-xl);
  background: var(--color-accent-blue);
  color: var(--palette-dark);
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}

.cancel-schedule {
  padding: 4px 12px;
  border: 1.5px solid currentColor;
  border-radius: var(--radius-pill);
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: var(--weight-bold);
  cursor: pointer;
}

.cancel-schedule:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.schedule-form {
  display: grid;
  gap: var(--space-3);
  /* Sejajar dengan paragraf .sb2 dan tombol di AppModal. */
  padding: var(--space-3) var(--space-5) 0;
}

.schedule-form .preview {
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}

.schedule-form .preview.bad {
  color: var(--color-danger);
}

.bad {
  color: var(--color-danger);
}

.section {
  display: grid;
  gap: var(--space-4);
  min-width: 0;
  margin: 0;
  padding: var(--space-5);
  border: 1.5px solid var(--color-line-strong);
  border-radius: var(--radius-2xl);
  background: var(--color-surface);
}

:deep(.cms-field.flash) {
  animation: flash 1.6s var(--ease-out);
  border-radius: var(--radius-lg);
}

@keyframes flash {
  0%,
  40% {
    box-shadow: 0 0 0 4px var(--color-accent-lime);
  }
  100% {
    box-shadow: 0 0 0 4px transparent;
  }
}

legend .off {
  margin-left: var(--space-2);
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
  color: var(--color-muted);
}

legend {
  padding: 0 var(--space-2);
  font-size: var(--text-lg);
  font-weight: var(--weight-bold);
}

.hint {
  color: var(--color-muted);
  font-size: var(--text-sm);
}

@media (max-width: 640px) {
  .ahead {
    flex-direction: column;
    align-items: flex-start;
  }

  .section {
    padding: var(--space-4);
  }
}
</style>
