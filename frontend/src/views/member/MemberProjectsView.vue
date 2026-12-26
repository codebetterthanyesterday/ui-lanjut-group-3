<script setup>
/** Proyek saya: semua proyek yang diketuai atau diikuti, dan tampilannya di profil publik. */
import { computed, onMounted, ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import BaseButton from '@/components/BaseButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import CategoryFilter from '@/components/CategoryFilter.vue'
import FormField from '@/components/FormField.vue'
import FormLock from '@/components/FormLock.vue'
import MediaImage from '@/components/MediaImage.vue'
import ProjectArt from '@/components/ProjectArt.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UiState from '@/components/UiState.vue'
import ActionMenu from '@/components/admin/ActionMenu.vue'
import CollapseSection from '@/components/admin/CollapseSection.vue'
import { apiFetch } from '@/composables/useApi'
import { useFormState } from '@/composables/useFormState'
import { useToast } from '@/composables/useToast'
import { projectState } from '@/utils/teamProject'

const PROPOSAL_STATUS = { pending: 'Menunggu', accepted: 'Disetujui', rejected: 'Ditolak' }
const GROUPS = [
  ['answer', 'Perlu dijawab', ['invited', 'offered']],
  ['draft', 'Draf', ['draft', 'returned']],
  ['review', 'Ditinjau', ['review']],
  ['published', 'Terbit', ['published', 'changed']],
  ['archived', 'Arsip', ['archived']],
]

const { toast } = useToast()
const projects = ref(null)
const shown = ref([])
const proposals = ref([])
const error = ref('')
const { submitting, isRunning, run } = useFormState()
const WAIT = 'Tunggu perubahan sebelumnya selesai disimpan.'
const filter = ref('all')
const openProject = ref(null)
const openProposals = ref(false)

const tabs = computed(() => [
  { value: 'all', label: 'Semua', count: projects.value.length },
  ...GROUPS.map(([value, label, states]) => ({
    value,
    label,
    count: projects.value.filter((p) => states.includes(projectState(p))).length,
  })).filter((tab) => tab.count),
])
const visible = computed(() => {
  const states = GROUPS.find(([value]) => value === filter.value)?.[2]
  if (states) return projects.value.filter((p) => states.includes(projectState(p)))
  // Yang menunggu jawaban tampil paling atas.
  const waits = (p) => Number(['invited', 'offered'].includes(projectState(p)))
  return [...projects.value].sort((a, b) => waits(b) - waits(a))
})

const describe = (p) =>
  [
    p.is_lead
      ? 'Ketua'
      : p.my_status === 'invited'
        ? `Dari ${p.lead?.name ?? 'admin'}`
        : 'Kontributor',
    p.category,
    p.year,
  ]
    .filter(Boolean)
    .join(' · ')

// Isian tiap proyek dibandingkan dengan yang terakhir tersimpan.
const saved = ref({})
const snapshot = (p) =>
  JSON.stringify([p.contribution || '', Boolean(p.visible), Boolean(p.personal_featured)])
const remember = (p) => (saved.value[p.id] = snapshot(p))
const unchanged = (p) => saved.value[p.id] === snapshot(p)
const saveBlock = (p) => {
  if (submitting.value) return WAIT
  return unchanged(p) ? 'Belum ada perubahan untuk disimpan.' : ''
}

async function load() {
  error.value = ''
  try {
    const [team, profile] = await Promise.all([
      apiFetch('/member/team-projects'),
      apiFetch('/member/projects'),
    ])
    shown.value = profile.projects
    proposals.value = profile.proposals
    projects.value = team.data
    profile.projects.forEach(remember)
  } catch (err) {
    error.value = err.message
  }
}
onMounted(load)

// ---- Tampilan di profil: unggulan tampil dulu, lalu personal_order di tiap kelompok ----
const ordered = computed(() =>
  [...shown.value].sort(
    (a, b) => b.personal_featured - a.personal_featured || a.personal_order - b.personal_order,
  ),
)
const canSwap = (a, b) => Boolean(a && b && a.personal_featured === b.personal_featured)

/** Kenapa proyek ini tidak bisa digeser ke posisi `to`. */
function moveBlock(index, to) {
  if (submitting.value) return WAIT
  if (canSwap(ordered.value[index], ordered.value[to])) return ''
  if (!ordered.value[to]) return `Sudah di urutan ${to < 0 ? 'pertama' : 'terakhir'}.`
  return 'Proyek unggulan selalu tampil lebih dulu dari yang lain.'
}

const move = (from, to) => (moveBlock(from, to) ? undefined : run('order', () => reorder(from, to)))

async function reorder(from, to) {
  const next = [...ordered.value]
  next.splice(to, 0, ...next.splice(from, 1))
  const changed = next.filter((project, index) => project.personal_order !== index)
  const before = changed.map((project) => project.personal_order)
  next.forEach((project, index) => (project.personal_order = index))
  try {
    for (const project of changed) {
      await apiFetch('/member/projects/' + project.id, {
        method: 'PATCH',
        body: { personal_order: project.personal_order },
      })
    }
    toast('Urutan proyek disimpan')
  } catch (err) {
    changed.forEach((project, index) => (project.personal_order = before[index]))
    toast(err.payload?.message || err.message, { bad: true })
  }
}

function saveContribution(project) {
  if (saveBlock(project)) return toast(saveBlock(project))
  return run(project.id, () => sendContribution(project))
}

async function sendContribution(project) {
  try {
    await apiFetch('/member/projects/' + project.id, { method: 'PATCH', body: project })
    remember(project)
    toast('Kontribusi disimpan')
  } catch (err) {
    toast(err.payload?.message || err.message, { bad: true })
  }
}
</script>

<template>
  <section class="page">
    <header class="ahead">
      <h1>Proyek saya</h1>
      <AppButton :to="{ name: 'my-project', params: { id: 'new' } }" icon="plus">
        Proyek baru
      </AppButton>
    </header>

    <UiState
      :loading="!projects && !error"
      :error="error"
      :empty="projects?.length === 0 && !proposals.length"
      :rows="4"
      error-title="Gagal memuat proyek"
      empty-title="Belum ada proyek"
      empty-text="Buat proyek pertamamu. Admin meninjaunya sebelum tampil di situs."
      empty-icon="grid"
      @retry="load"
    >
      <template #empty-actions>
        <AppButton :to="{ name: 'my-project', params: { id: 'new' } }" icon="plus">
          Proyek baru
        </AppButton>
      </template>

      <div v-if="projects.length" class="leaf">
        <div v-if="tabs.length > 2" class="tabs">
          <CategoryFilter v-model="filter" :options="tabs" label="Filter status" />
        </div>
        <ul class="plain-list">
          <li v-for="p in visible" :key="p.id" class="line-item">
            <RouterLink :to="{ name: 'my-project', params: { id: p.id } }" class="line">
              <span class="thumb" aria-hidden="true">
                <MediaImage :src="p.cover?.url" alt="" :tone="p.tone">
                  <template #placeholder><ProjectArt :project="p" /></template>
                </MediaImage>
              </span>
              <span class="line-text">
                <b>{{ p.title }}</b>
                <small>{{ describe(p) }}</small>
              </span>
              <StatusBadge kind="project" :status="projectState(p)" />
              <AppIcon name="chevR" :size="18" class="chev" />
            </RouterLink>
          </li>
        </ul>
      </div>

      <section v-if="ordered.length" class="leaf" aria-labelledby="profile-projects">
        <header class="leaf-head"><h2 id="profile-projects">Tampilan di profil</h2></header>
        <ul class="plain-list">
          <li v-for="(p, index) in ordered" :key="p.id" class="line-item">
            <div class="project-head">
              <button
                type="button"
                class="line"
                :aria-expanded="openProject === p.id"
                @click="openProject = openProject === p.id ? null : p.id"
              >
                <span class="line-text">
                  <b>{{ p.title }}</b>
                  <small>{{ p.contribution || 'Kontribusi belum diisi' }}</small>
                </span>
                <span v-if="p.personal_featured || !p.visible" class="line-meta flags">
                  {{ p.visible ? 'Unggulan' : 'Disembunyikan' }}
                </span>
                <AppIcon name="chevD" :size="18" class="chev" />
              </button>
              <ActionMenu
                v-if="ordered.length > 1"
                :label="`Urutan ${p.title}`"
                :busy="isRunning('order')"
              >
                <BaseButton
                  :disabled="Boolean(moveBlock(index, index - 1))"
                  :disabled-reason="moveBlock(index, index - 1)"
                  @click="move(index, index - 1)"
                >
                  <AppIcon name="chevU" :size="18" />Naikkan urutan
                </BaseButton>
                <BaseButton
                  :disabled="Boolean(moveBlock(index, index + 1))"
                  :disabled-reason="moveBlock(index, index + 1)"
                  @click="move(index, index + 1)"
                >
                  <AppIcon name="chevD" :size="18" />Turunkan urutan
                </BaseButton>
              </ActionMenu>
            </div>
            <form
              v-if="openProject === p.id"
              class="stack-form"
              @submit.prevent="saveContribution(p)"
            >
              <FormLock :locked="isRunning(p.id)">
                <FormField v-slot="{ id }" label="Kontribusi saya">
                  <input
                    :id="id"
                    v-model="p.contribution"
                    class="inp"
                    maxlength="100"
                    placeholder="Contoh: Frontend dan integrasi API"
                  />
                </FormField>
                <label class="switch-line">
                  <button
                    type="button"
                    class="switch"
                    role="switch"
                    :aria-checked="Boolean(p.visible)"
                    aria-label="Tampil di profil"
                    @click="p.visible = !p.visible"
                  ></button>
                  Tampil di profil
                </label>
                <label class="switch-line">
                  <button
                    type="button"
                    class="switch"
                    role="switch"
                    :aria-checked="Boolean(p.personal_featured)"
                    aria-label="Unggulan saya"
                    @click="p.personal_featured = !p.personal_featured"
                  ></button>
                  Unggulan saya
                </label>
              </FormLock>
              <AppButton
                type="submit"
                :loading="isRunning(p.id)"
                :disabled="Boolean(saveBlock(p))"
                :disabled-reason="saveBlock(p)"
                >Simpan kontribusi</AppButton
              >
            </form>
          </li>
        </ul>
        <p class="leaf-note">Perubahan langsung tampil di profil publik setelah disimpan.</p>
      </section>

      <div v-if="proposals.length" class="leaf">
        <CollapseSection
          v-model:open="openProposals"
          title="Usulan lama"
          :summary="`${proposals.length} usulan`"
        >
          <ul class="plain-list proposals">
            <li v-for="p in proposals" :key="p.id">
              <b>{{ p.title }}</b>
              <span class="line-meta">{{ PROPOSAL_STATUS[p.status] }}</span>
            </li>
          </ul>
        </CollapseSection>
      </div>
    </UiState>
  </section>
</template>

<style scoped>
.tabs {
  padding: 14px 22px 10px;
  border-bottom: 1px solid var(--color-line);
}

.thumb {
  position: relative;
  flex: none;
  width: 72px;
  aspect-ratio: 8 / 5;
  overflow: hidden;
  border-radius: 9px;
}

.thumb :deep(:is(svg, img)) {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.chev {
  flex: none;
  color: var(--color-muted);
  transition: rotate var(--duration-base) var(--ease-out);
}

[aria-expanded='true'] > .chev {
  rotate: 180deg;
}

.project-head {
  display: flex;
  align-items: center;
  padding-right: 10px;
}

.project-head > .line {
  flex: 1;
  width: auto;
  min-width: 0;
}

.flags {
  flex: none;
}

.stack-form {
  display: grid;
  justify-items: start;
  gap: 14px;
  padding: 4px 22px 24px;
}

.stack-form .field {
  width: 100%;
}

.proposals li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  min-height: 48px;
  padding: 6px 0;
}

.proposals li + li {
  border-top: 1px solid var(--color-line);
}

@media (max-width: 860px) {
  .tabs,
  .stack-form {
    padding-inline: 18px;
  }

  .line-text > b {
    white-space: normal;
  }
}

/* HP: lencana status turun ke bawah judul supaya judul tetap terbaca. */
@media (max-width: 600px) {
  .thumb {
    width: 60px;
  }

  a.line {
    flex-wrap: wrap;
    row-gap: 8px;
  }

  a.line .line-text {
    flex-basis: calc(100% - 74px);
  }

  a.line .chev {
    display: none;
  }

  a.line :deep(.chip) {
    margin-left: 74px;
  }
}
</style>
