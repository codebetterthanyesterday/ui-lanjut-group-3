<script setup>
/**
 * Mode presentasi: panel di samping halaman dan penanda modul di elemen halaman.
 * Dimuat App.vue hanya saat aktif, jadi pengunjung biasa tidak mengunduhnya.
 */
import { computed, nextTick, onMounted, onUnmounted, ref, watch, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { useApiSimulator } from '@/composables/useApiSimulator'
import { useAuth } from '@/composables/useAuth'
import { usePresentation } from '@/composables/usePresentation'
import PresentationGuide from './PresentationGuide.vue'
import PresentationMap from './PresentationMap.vue'
import PresentationPins from './PresentationPins.vue'
import PresentationRubric from './PresentationRubric.vue'
import { STEPS } from './data/guide'
import { MATERIALS } from './data/modules'
import './presentation.css'

const TABS = [
  { key: 'panduan', label: 'Panduan' },
  { key: 'nilai', label: 'Penilaian' },
  { key: 'peta', label: 'Peta modul' },
]
const PHONE_WIDTH = 900

const { tab, step, open, focusId, openRubric, moduleFilter, toggle, reload } = usePresentation()
const { mode, install, uninstall } = useApiSimulator()
const { isAuthenticated, clearSession } = useAuth()
const route = useRoute()
const router = useRouter()

const body = ref(null)
const isPhone = () => window.innerWidth <= PHONE_WIDTH
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const pathOf = (to) => router.resolve(to).path

async function visit(to) {
  if (!to || pathOf(to) === route.path) return
  await router.push(to)
  await wait(700) // beri waktu tirai pindah halaman
}

// ---- Panduan ----
const current = computed(() => STEPS[step.value] ?? STEPS[0])
const next = computed(() => STEPS[step.value + 1])
const elsewhere = computed(
  () =>
    Boolean(current.value.to) && pathOf(current.value.to) !== route.path && route.name !== 'login',
)

async function goStep(index) {
  step.value = index
  focusId.value = null
  mode.value = 'normal'
  body.value?.scrollTo({ top: 0 })
  if (STEPS[index].open) openRubric.value = STEPS[index].open
  await openStep()
}

async function openStep() {
  const { to, logout } = current.value
  // Langkah masuk ke panel admin dimulai dari keadaan belum masuk.
  if (logout && isAuthenticated.value) {
    clearSession()
    if (pathOf(to) === route.path) {
      return router.push({ name: 'login', query: { redirect: to } })
    }
  }
  await visit(to)
}

// ---- Materi dan penandanya ----
const byId = Object.fromEntries(MATERIALS.map((m) => [m.id, m]))

/** Tempat materi terlihat di halaman ini, atau undefined. */
function spotOf(material) {
  const isAdmin = Boolean(route.meta.requiresAuth && !route.meta.portal)
  const isPublic = !route.meta.requiresAuth && route.name !== 'login'
  return material.on?.find(
    (spot) =>
      spot.route === route.name ||
      (spot.route === '*admin' && isAdmin) ||
      (spot.route === '*public' && isPublic),
  )
}
const here = computed(() => MATERIALS.filter(spotOf))

const pins = computed(() => {
  let list = []
  if (tab.value === 'panduan') list = current.value.mats.map((id) => byId[id])
  if (tab.value === 'peta') list = here.value
  const focused = byId[focusId.value]
  if (focused && !list.includes(focused)) list = [...list, focused]
  return list.filter(spotOf).map((m) => ({ ...m, sel: spotOf(m).sel }))
})

function pick(material) {
  focusId.value = focusId.value === material.id ? null : material.id
  if (!focusId.value) return
  open.value = true
  tab.value = 'peta'
  moduleFilter.value = spotOf(material) ? 'here' : material.m
  nextTick(() =>
    body.value?.querySelector(`#mat-${material.id}`)?.scrollIntoView({ block: 'nearest' }),
  )
}

const visibleElement = (sel) =>
  [...document.querySelectorAll(sel)].find((el) => el.getBoundingClientRect().height)

/** Buka halaman tempat materi dipakai, gulir ke elemennya, lalu beri bingkai. */
async function show(material) {
  if (!spotOf(material)) await visit(material.to)
  if (isPhone()) open.value = false
  focusId.value = material.id

  const sel = spotOf(material)?.sel
  for (let tries = 0; sel && tries < 20; tries++) {
    const el = visibleElement(sel)
    if (el) return scrollToElement(el)
    await wait(150) // datanya mungkin masih dimuat
  }
}

function scrollToElement(el) {
  const { top, bottom } = el.getBoundingClientRect()
  if (getComputedStyle(el).position === 'fixed') return
  if (top >= 90 && bottom <= window.innerHeight - 90) return
  window.scrollTo({ top: window.scrollY + top - 130, behavior: 'smooth' })
}

function openModule(n) {
  moduleFilter.value = n
  tab.value = 'peta'
  body.value?.scrollTo({ top: 0 })
}

function jump(index) {
  tab.value = 'panduan'
  goStep(index)
}

watch(
  () => route.path,
  () => {
    if (focusId.value && !spotOf(byId[focusId.value])) focusId.value = null
    if (moduleFilter.value === 'here') body.value?.scrollTo({ top: 0 })
  },
)

// ---- Simulasi keadaan API di halaman Tim ----
async function simulate(key) {
  const onTeam = route.path === '/team'
  const failed = mode.value === 'fail' && onTeam
  if (isPhone()) open.value = false
  if (!onTeam) await router.push('/team')
  mode.value = key
  // Kembali normal setelah gagal: biarkan pesan galat supaya tombol Coba lagi bisa ditekan.
  if (key === 'normal' && failed) return
  reload()
}

// Simulasinya milik halaman Tim: halaman lain selalu memuat data asli. Dijalankan langsung
// (sync) supaya keadaannya sudah normal sebelum halaman baru meminta data.
watch(
  () => route.path,
  (path) => {
    if (path !== '/team') mode.value = 'normal'
  },
  { flush: 'sync' },
)

// ---- Penghitung waktu ----
const seconds = ref(0)
const running = ref(false)
const clock = computed(() =>
  [Math.floor(seconds.value / 60), seconds.value % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':'),
)
let startedAt = 0
let timer = 0

function toggleClock() {
  running.value = !running.value
  startedAt = Date.now() - seconds.value * 1000
}

// ---- Pasang dan lepas ----
watchEffect(() => document.documentElement.classList.toggle('presenting', open.value))

onMounted(() => {
  install()
  timer = setInterval(() => {
    if (running.value) seconds.value = Math.floor((Date.now() - startedAt) / 1000)
  }, 500)
  if (isPhone()) open.value = false
})
onUnmounted(() => {
  clearInterval(timer)
  uninstall()
  document.documentElement.classList.remove('presenting')
})
</script>

<template>
  <PresentationPins :items="pins" :focus-id="focusId" @pick="pick" />

  <button v-if="!open" type="button" class="p-bar" @click="open = true">
    <AppIcon name="present" />
    <span
      ><small>Langkah {{ step + 1 }} dari {{ STEPS.length }}</small
      ><b>{{ current.title }}</b></span
    >
    <AppIcon name="chevU" class="up" />
  </button>

  <aside v-else class="p-panel" aria-label="Mode presentasi">
    <header>
      <b>Mode presentasi</b>
      <button
        type="button"
        class="ib"
        aria-label="Kecilkan panel"
        title="Kecilkan panel"
        @click="open = false"
      >
        <AppIcon name="chevD" />
      </button>
      <button
        type="button"
        class="ib"
        aria-label="Matikan mode presentasi"
        title="Matikan mode presentasi"
        @click="toggle"
      >
        <AppIcon name="x" />
      </button>
    </header>

    <div class="seg" role="tablist" aria-label="Isi panel">
      <button
        v-for="t in TABS"
        :key="t.key"
        type="button"
        role="tab"
        :aria-selected="tab === t.key"
        @click="tab = t.key"
      >
        {{ t.label }}
      </button>
    </div>

    <div ref="body" class="p-body">
      <PresentationGuide
        v-if="tab === 'panduan'"
        :elsewhere="elsewhere"
        @go="goStep"
        @open="openStep"
        @show="show"
        @pick="pick"
        @simulate="simulate"
      />
      <PresentationRubric v-else-if="tab === 'nilai'" @module="openModule" @jump="jump" />
      <PresentationMap v-else :here="here" @show="show" @simulate="simulate" />
    </div>

    <footer v-if="tab === 'panduan'">
      <button
        type="button"
        class="ib"
        aria-label="Langkah sebelumnya"
        :disabled="step === 0"
        @click="goStep(step - 1)"
      >
        <AppIcon name="arrowL" />
      </button>
      <button
        type="button"
        class="clock"
        :aria-label="running ? 'Jeda waktu' : 'Mulai waktu'"
        @click="toggleClock"
      >
        <AppIcon :name="running ? 'pause' : 'play'" :size="16" />{{ clock }}
      </button>
      <button type="button" class="next" :disabled="!next" @click="goStep(step + 1)">
        <span>{{ next ? next.title : 'Selesai' }}</span
        ><AppIcon name="arrowR" />
      </button>
    </footer>
  </aside>
</template>
