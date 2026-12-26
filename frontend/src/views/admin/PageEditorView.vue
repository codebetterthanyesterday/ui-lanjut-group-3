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
import BaseButton from '@/components/BaseButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import ActionMenu from '@/components/admin/ActionMenu.vue'
import CollapseSection from '@/components/admin/CollapseSection.vue'
import EditorBar from '@/components/admin/EditorBar.vue'
import AppModal from '@/components/AppModal.vue'
import FormField from '@/components/FormField.vue'
import FormLock from '@/components/FormLock.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UiState from '@/components/UiState.vue'
import CmsField from '@/components/cms/CmsField.vue'
import FieldSearch from '@/components/cms/FieldSearch.vue'
import PagePreview from '@/components/cms/PagePreview.vue'
import RevisionPanel from '@/components/cms/RevisionPanel.vue'
import SeoPreview from '@/components/cms/SeoPreview.vue'
import { fieldId } from '@/components/cms/fieldId'
import { setBreadcrumbLabel } from '@/composables/useBreadcrumb'
import { getPage } from '@/content'
import { clone, getPath } from '@/content/diff'
import { useFormState } from '@/composables/useFormState'
import { usePageEditor } from '@/composables/usePageEditor'
import { providePendingUploads } from '@/composables/usePendingUploads'
import { useSectionOrder } from '@/composables/useSectionOrder'
import { useSections } from '@/composables/useSections'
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
  error,
  saveError,
  fieldErrors,
  dirty,
  hasDraft,
  scheduledAt,
} = editor
const { toast } = useToast()
// Terbitkan dan Jadwalkan menyimpan draf dulu; `running` menandai tombol yang benar-benar ditekan.
const { submitting: busy, isRunning, run, saveReason } = useFormState({ dirty })
const { uploading } = providePendingUploads()

const status = computed(() => {
  if (hasDraft.value && scheduledAt.value) return 'scheduled'
  if (hasDraft.value) return 'draft'
  if (record.value?.published_at) return 'published'
  return 'default'
})

// ---- Susunan seksi (E9-14): urutan & tampil/sembunyi diatur langsung di barisnya ----
const order = useSectionOrder(
  page.layout ?? [],
  () => form.value.layout,
  (layout) => (form.value.layout = layout),
)

/** Seksi yang bisa diatur mengikuti urutan pilihan; sisanya tetap di tempat bawaannya. */
const sectionNames = computed(() => {
  const queue = [...order.layout.value.order]
  return Object.keys(page.sections).map((name) => (order.isMovable(name) ? queue.shift() : name))
})

const { open, allOpen, reveal, toggleAll } = useSections(
  Object.keys(page.sections),
  Object.keys(page.sections).slice(0, 1),
)
const invalidSections = computed(
  () => new Set(Object.keys(fieldErrors.value).map((key) => key.split('.')[0])),
)

/** Cuplikan isi seksi: judul atau labelnya bila ada, selain itu jumlah isiannya. */
function summaryOf(name) {
  if (order.isHidden(name)) return 'Disembunyikan'
  const fields = form.value[name] ?? {}
  const text = [fields.title_lead ?? fields.title, fields.title_thin].filter(Boolean).join(' ')
  return text.replace(/[_*\s]+/g, ' ').trim() || `${Object.keys(fields).length} isian`
}

const errorCount = computed(() => Object.keys(fieldErrors.value).length)
const canPublish = computed(() => hasDraft.value || dirty.value)
const uploadReason = computed(() =>
  uploading.value ? 'Tunggu sampai gambar selesai diunggah.' : '',
)
const saveBlock = computed(() => uploadReason.value || saveReason.value)
const publishBlock = computed(
  () => uploadReason.value || (canPublish.value ? '' : 'Belum ada perubahan untuk diterbitkan.'),
)
const scheduleBlock = computed(
  () => uploadReason.value || (canPublish.value ? '' : 'Belum ada perubahan untuk dijadwalkan.'),
)

/** Galat isian ditunjukkan di tempatnya; galat lain (jaringan, server) disampaikan apa adanya. */
function reportFailure(fallback) {
  if (errorCount.value) {
    reveal(...invalidSections.value)
    toast('Periksa kembali isian yang ditandai.', { bad: true })
  } else toast(saveError.value?.message ?? fallback, { bad: true })
}

async function save() {
  // Lewat Enter di dalam form, alasannya tetap perlu disampaikan.
  if (saveBlock.value) {
    toast(saveBlock.value)
    return false
  }
  const ok = await run('save', editor.save)
  if (ok === undefined) return false
  if (ok) toast('Draf disimpan. Pengunjung belum melihat perubahan ini.')
  else reportFailure('Gagal menyimpan draf.')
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
// Tunggu bagian selesai membuka agar posisi gulirnya tepat (lihat CollapseSection).
const UNFOLD_MS = 340

async function focusField(path) {
  // Layar sempit: pratinjau menutupi form, jadi tutup dulu.
  if (!window.matchMedia?.(WIDE).matches) showPreview.value = false
  const section = path.split('.')[0]
  const wasOpen = open[section]
  reveal(section)
  await nextTick()
  // Jalur paling spesifik dulu; bila isiannya tidak punya elemen sendiri (mis. label di
  // dalam isian menu), naik ke induknya: "nav.header.0.label" -> "nav.header".
  let el = null
  for (let parts = path.split('.'); parts.length && !el; parts.pop()) {
    el = document.getElementById(fieldId(parts.join('.')))
  }
  const box = el?.closest('.cms-field')
  if (!box) return false
  const scroll = () => box.scrollIntoView({ behavior: 'smooth', block: 'center' })
  if (wasOpen) scroll()
  else setTimeout(scroll, UNFOLD_MS)
  flashed.value?.classList.remove('flash')
  box.classList.add('flash')
  flashed.value = box
  // Editor teks diunduh terpisah; tunggu sampai kerangka pemuatannya diganti isian aslinya.
  while (box.isConnected && box.querySelector('[aria-busy="true"]')) {
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  const target = document.getElementById(el.id)
  const CONTROL = 'input, textarea, select, button, [role="textbox"]'
  const control = target?.matches(CONTROL) ? target : target?.querySelector(CONTROL)
  control?.focus({ preventScroll: true })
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
  const ok = await run('publish', editor.publish)
  if (ok) toast(`${page.label} diterbitkan. Pengunjung sekarang melihat versi ini.`)
  else reportFailure('Gagal menerbitkan.')
}

async function discard() {
  confirm.value = null
  const ok = await run('discard', editor.discard)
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
  const result = await run('restore', () => editor.restore(revision.id))
  if (!result) return
  const { ok, previous } = result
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
  if (busy.value) {
    toast('Tunggu proses sebelumnya selesai, lalu pulihkan lagi dari Riwayat.', { bad: true })
    return
  }
  const ok = await run('restore', () => editor.restoreDraft(previous))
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
  if (scheduleError.value) {
    document.getElementById('schedule-at')?.focus()
    return
  }
  confirm.value = null
  const ok = await run('schedule', () => editor.schedule(scheduleDate.value.toISOString()))
  if (ok) {
    toast(`${page.label} dijadwalkan terbit ${SCHEDULE_DATE.format(scheduleDate.value)}.`)
  } else reportFailure('Gagal menjadwalkan.')
}

async function cancelSchedule() {
  const ok = await run('cancel-schedule', editor.cancelSchedule)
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
  <section class="page">
    <EditorBar
      :title="page.label"
      :back="{ name: 'admin-pages' }"
      back-label="Kembali ke daftar halaman"
    >
      <template #status>
        <span v-if="errorCount" class="bad" role="alert">
          {{ errorCount }} isian perlu diperbaiki.
        </span>
        <template v-else>
          <StatusBadge kind="page" :status="status" />
          <span v-if="dirty" class="note"> · Belum disimpan</span>
        </template>
      </template>
      <ActionMenu
        label="Aksi lain"
        :busy="isRunning('discard') || isRunning('restore') || isRunning('schedule')"
        :disabled="busy || !record"
      >
        <button type="button" class="open-history" @click="showHistory = true">
          <AppIcon name="history" :size="18" />Riwayat
        </button>
        <BaseButton
          class="open-schedule"
          :disabled="Boolean(scheduleBlock)"
          :disabled-reason="scheduleBlock"
          @click="openSchedule"
        >
          <AppIcon name="clock" :size="18" />{{ scheduledAt ? 'Ubah jadwal' : 'Jadwalkan' }}
        </BaseButton>
        <button v-if="page.layout && !order.isDefault.value" type="button" @click="order.reset">
          <AppIcon name="refresh" :size="18" />Kembalikan susunan bawaan
        </button>
        <template v-if="hasDraft">
          <hr />
          <button type="button" class="danger" @click="confirm = 'discard'">
            <AppIcon name="trash" :size="18" />Buang draf
          </button>
        </template>
      </ActionMenu>
      <button
        v-if="!showPreview"
        type="button"
        class="iconbtn open-preview"
        aria-label="Pratinjau"
        title="Pratinjau"
        @click="showPreview = true"
      >
        <AppIcon name="eye" />
      </button>
      <AppButton
        type="submit"
        form="page-form"
        variant="soft"
        :loading="isRunning('save')"
        :disabled="busy || !record || Boolean(saveBlock)"
        :disabled-reason="record ? saveBlock : ''"
      >
        Simpan draf
      </AppButton>
      <AppButton
        icon="send"
        :loading="isRunning('publish')"
        :disabled="busy || !record || Boolean(publishBlock)"
        :disabled-reason="record ? publishBlock : ''"
        @click="confirm = 'publish'"
      >
        Terbitkan
      </AppButton>
    </EditorBar>

    <UiState
      :loading="loading || (!record && !error)"
      :error="error"
      :rows="6"
      error-title="Gagal memuat konten halaman"
      @retry="editor.load"
    >
      <div v-if="scheduledAt && hasDraft" class="notice scheduled" role="status">
        <span>Terbit otomatis {{ scheduledLabel }}</span>
        <AppButton
          size="sm"
          variant="ghost"
          class="cancel-schedule"
          :loading="isRunning('cancel-schedule')"
          :disabled="busy"
          @click="cancelSchedule"
        >
          Batalkan jadwal
        </AppButton>
      </div>

      <div class="workspace" :class="{ 'with-preview': showPreview }">
        <form id="page-form" novalidate @submit.prevent="save">
          <div class="editor-tools">
            <FieldSearch :sections="page.sections" @go="focusField" />
            <button type="button" class="text-button" @click="toggleAll">
              {{ allOpen ? 'Ciutkan semua' : 'Buka semua' }}
            </button>
          </div>

          <div class="leaf">
            <CollapseSection
              v-for="name in sectionNames"
              :key="name"
              v-model:open="open[name]"
              class="section"
              :class="{
                dragging: order.dragging.value === name,
                over: order.over.value === name && order.dragging.value !== name,
              }"
              :data-section="name"
              :title="page.sections[name].label"
              :summary="summaryOf(name)"
              :invalid="invalidSections.has(name)"
              :muted="order.isHidden(name)"
              @dragover="order.onDragOver($event, name)"
              @drop.prevent="order.onDrop(name)"
            >
              <template v-if="order.isMovable(name)" #before>
                <span
                  class="grip"
                  :draggable="!busy"
                  title="Seret untuk mengurutkan"
                  @dragstart="order.onDragStart($event, name)"
                  @dragend="order.onDragEnd"
                >
                  <AppIcon name="grip" :size="16" />
                </span>
              </template>
              <template v-if="order.isMovable(name)" #after>
                <div class="section-acts">
                  <button
                    type="button"
                    class="iconbtn"
                    role="switch"
                    :aria-checked="!order.isHidden(name)"
                    :aria-label="`Tampilkan ${page.sections[name].label}`"
                    :title="order.isHidden(name) ? 'Tampilkan di situs' : 'Sembunyikan dari situs'"
                    :disabled="busy"
                    @click="order.toggle(name)"
                  >
                    <AppIcon :name="order.isHidden(name) ? 'eyeOff' : 'eye'" :size="18" />
                  </button>
                  <ActionMenu :label="`Urutan ${page.sections[name].label}`" :disabled="busy">
                    <BaseButton
                      :disabled="order.position(name) === 0"
                      disabled-reason="Sudah di urutan pertama."
                      :aria-label="`Naikkan ${page.sections[name].label}`"
                      @click="order.move(name, order.position(name) - 1)"
                    >
                      <AppIcon name="chevU" :size="18" />Naikkan
                    </BaseButton>
                    <BaseButton
                      :disabled="order.position(name) === page.layout.length - 1"
                      disabled-reason="Sudah di urutan terakhir."
                      :aria-label="`Turunkan ${page.sections[name].label}`"
                      @click="order.move(name, order.position(name) + 1)"
                    >
                      <AppIcon name="chevD" :size="18" />Turunkan
                    </BaseButton>
                  </ActionMenu>
                </div>
              </template>

              <FormLock :locked="busy">
                <div class="fields" role="group" :aria-label="page.sections[name].label">
                  <p v-if="page.sections[name].hint" class="hint">{{ page.sections[name].hint }}</p>
                  <CmsField
                    v-for="(field, fieldName) in page.sections[name].fields"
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
                </div>
              </FormLock>
            </CollapseSection>
          </div>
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
            :aria-invalid="invalid || Boolean(scheduleError)"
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
        <AppButton icon="clock" class="confirm-schedule" @click="schedule"> Jadwalkan </AppButton>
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
      :busy="isRunning('save')"
      @close="answerLeave(false)"
    >
      <p class="sb2">Ada perubahan di {{ page.label }} yang belum disimpan sebagai draf.</p>
      <template #footer>
        <AppButton variant="ghost" :disabled="busy" @click="answerLeave(false)"
          >Tetap di sini</AppButton
        >
        <AppButton
          variant="danger"
          class="confirm-leave"
          :disabled="busy"
          @click="answerLeave(true)"
        >
          Buang perubahan
        </AppButton>
        <AppButton
          icon="check"
          class="save-leave"
          :loading="isRunning('save')"
          :disabled="busy || Boolean(uploadReason)"
          :disabled-reason="uploadReason"
          @click="saveAndLeave"
        >
          Simpan draf
        </AppButton>
      </template>
    </AppModal>
  </section>
</template>

<style scoped>
.workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;
  align-items: start;
}

.workspace > form {
  min-width: 0;
}

.preview-pane {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal);
  padding: var(--space-3);
  background: var(--color-bg);
}

@media (max-width: 1199px) {
  .preview-pane {
    padding: calc(var(--space-3) + env(safe-area-inset-top, 0px))
      calc(var(--space-3) + env(safe-area-inset-right, 0px))
      calc(var(--space-3) + env(safe-area-inset-bottom, 0px))
      calc(var(--space-3) + env(safe-area-inset-left, 0px));
  }
}

@media (min-width: 1200px) {
  .workspace.with-preview {
    grid-template-columns: minmax(0, 1fr) minmax(0, 400px);
  }

  .preview-pane {
    position: sticky;
    inset: auto;
    top: 92px;
    z-index: auto;
    height: calc(100vh - 112px);
    padding: 0;
    background: none;
  }

  .preview-pane.fullscreen {
    z-index: var(--z-modal);
  }
}

.editor-bar :deep(.chip) {
  font-size: inherit;
}

.bad {
  color: var(--color-danger);
}

/* Menyatukan baris seksi yang bisa diatur dengan yang tetap. */
.grip {
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 44px;
  margin: 0 -14px 0 8px;
  color: var(--color-muted);
  cursor: grab;
}

.section.dragging {
  opacity: 0.45;
}

.section.over {
  box-shadow: inset 0 2px 0 var(--color-ink);
}

.section-acts {
  display: flex;
  flex: none;
  padding-right: 10px;
}

.fields {
  display: grid;
  gap: 18px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.hint {
  color: var(--color-muted);
  font-size: var(--text-sm);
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

:deep(.cms-field.flash) {
  border-radius: var(--radius-md);
  animation: flash 1.6s var(--ease-out);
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

@media (max-width: 860px) {
  .grip {
    display: none;
  }

  .editor-tools > .text-button {
    flex: none;
  }
}
</style>
