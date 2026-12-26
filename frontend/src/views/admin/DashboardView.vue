<script setup>
/**
 * Ikhtisar admin: angka ringkas, pesan yang menunggu balasan, komposisi proyek, dan tim.
 * Hal yang sering dikerjakan (membalas pesan, mengubah ketersediaan) bisa langsung dari sini.
 */
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import BaseButton from '@/components/BaseButton.vue'
import FormField from '@/components/FormField.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UiState from '@/components/UiState.vue'
import CollapseSection from '@/components/admin/CollapseSection.vue'
import { useApi } from '@/composables/useApi'
import { useMembers } from '@/composables/useMembers'
import { setUnreadCount, useMessages } from '@/composables/useMessages'
import { useRowActions } from '@/composables/useRowActions'
import { useToast } from '@/composables/useToast'

const { toast } = useToast()
const { replyMessage, saveError: messageError } = useMessages()
const { toggleAvailability, saveError: memberError } = useMembers()
const api = useApi()
const dashboard = ref(null)

const loaded = computed(() => dashboard.value !== null)
// Warna bagan mengikuti urutan kategori (terbanyak dulu); legenda memakai warna yang sama.
const chartColor = (index) => `var(--chart-${(index % 4) + 1})`

function formatDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

const categories = computed(() =>
  (dashboard.value?.projects.by_category ?? []).filter((item) => item.count > 0),
)

const waiting = computed(() =>
  (dashboard.value?.messages.recent ?? []).filter((message) => message.status !== 'replied'),
)

// ---- Baca & balas pesan langsung dari ikhtisar ----
const openId = ref(null)
const replyText = ref('')
const replyError = ref('')
const replies = useRowActions()

function toggleMessage(message) {
  openId.value = openId.value === message.id ? null : message.id
  replyText.value = ''
  replyError.value = ''
}

async function sendReply(message) {
  const text = replyText.value.trim()
  replyError.value = text.length < 5 ? 'Balasan minimal 5 karakter.' : ''
  if (replyError.value || replies.isBusy(message.id)) return
  const updated = await replies.run(message.id, () => replyMessage(message.id, text))
  // Selama balasan dikirim, admin bisa saja sudah membuka pesan lain.
  const stillOpen = openId.value === message.id
  if (!updated) {
    const failure = messageError.value
    const problem = failure?.payload?.message || failure?.message || 'Gagal mengirim balasan.'
    if (stillOpen) replyError.value = problem
    else toast(problem, { bad: true })
    return
  }
  toast('Balasan terkirim')
  if (stillOpen) openId.value = null
  loadDashboard()
}

// ---- Ketersediaan tim ----
const teamRows = useRowActions()

async function toggleMember(member) {
  if (teamRows.isBusy(member.id)) return
  const updated = await teamRows.run(member.id, () =>
    toggleAvailability(member.id, !member.available),
  )
  if (!updated) {
    toast(memberError.value?.message || 'Gagal mengubah ketersediaan.', { bad: true })
    return
  }
  member.available = updated.available
  dashboard.value.members.available += updated.available ? 1 : -1
}

const activityOpen = ref(false)

async function loadDashboard() {
  const payload = await api.get('/admin/dashboard')
  if (payload?.data) {
    dashboard.value = payload.data
    setUnreadCount(payload.data.messages?.unread ?? 0)
  }
}

onMounted(loadDashboard)
</script>

<template>
  <section class="page">
    <header class="ahead">
      <h1>Ikhtisar</h1>
      <AppButton :to="{ name: 'admin-project-new' }" icon="plus">Proyek baru</AppButton>
    </header>

    <UiState
      :loading="!loaded && !api.error.value"
      :error="api.error.value"
      :rows="4"
      error-title="Gagal memuat ikhtisar"
      @retry="loadDashboard"
    >
      <template v-if="dashboard">
        <div class="leaf stats">
          <RouterLink class="num" :to="{ name: 'admin-projects' }">
            <b>{{ dashboard.projects.published }}</b>
            <span>Proyek terbit</span>
            <small>{{ dashboard.projects.featured }} pilihan di beranda</small>
          </RouterLink>
          <RouterLink class="num" :to="{ name: 'admin-projects', query: { status: 'draft' } }">
            <b>{{ dashboard.projects.draft }}</b>
            <span>Draf proyek</span>
            <small>{{ dashboard.projects.archived }} diarsipkan</small>
          </RouterLink>
          <RouterLink class="num" :to="{ name: 'admin-members' }">
            <b>{{ dashboard.members.total }}</b>
            <span>Anggota</span>
            <small>{{ dashboard.members.available }} menerima proyek</small>
          </RouterLink>
          <RouterLink class="num" :to="{ name: 'admin-messages' }">
            <b>{{ dashboard.messages.unread }}</b>
            <span>Pesan baru</span>
            <small>dari {{ dashboard.messages.total }} pesan</small>
          </RouterLink>
        </div>

        <div v-if="dashboard.attention.pending_reviews" class="leaf">
          <RouterLink class="line" :to="{ name: 'admin-projects' }">
            <span class="line-text">
              <b>{{ dashboard.attention.pending_reviews }} proyek menunggu tinjauan</b>
              <small>Setujui atau kembalikan ke ketuanya</small>
            </span>
            <AppIcon name="chevR" :size="18" />
          </RouterLink>
        </div>

        <div class="cols">
          <div class="col">
            <section class="leaf" aria-labelledby="waiting-title">
              <header class="leaf-head">
                <h2 id="waiting-title">Menunggu balasan</h2>
                <RouterLink :to="{ name: 'admin-messages' }">Semua pesan</RouterLink>
              </header>
              <p v-if="!waiting.length" class="quiet">
                {{
                  dashboard.attention.unreplied_messages
                    ? 'Pesan terbaru sudah dibalas. Sisanya ada di kotak pesan.'
                    : 'Semua pesan sudah dibalas.'
                }}
              </p>
              <ul v-else class="plain-list">
                <li v-for="m in waiting" :key="m.id" class="line-item">
                  <button
                    type="button"
                    class="line waiting-row"
                    :class="{ unread: m.status === 'sent' }"
                    :aria-expanded="openId === m.id"
                    @click="toggleMessage(m)"
                  >
                    <span class="line-text">
                      <b>{{ m.name }}</b>
                      <small>{{ openId === m.id ? m.need || m.reference : m.body }}</small>
                    </span>
                    <span class="line-meta">{{ formatDate(m.created_at) }}</span>
                    <AppIcon name="chevD" :size="18" class="chev" />
                  </button>
                  <form
                    v-if="openId === m.id"
                    class="inline-reply"
                    novalidate
                    @submit.prevent="sendReply(m)"
                  >
                    <p>{{ m.body }}</p>
                    <FormField label="Balasan" :error="replyError">
                      <template #default="{ id, invalid, describedBy }">
                        <textarea
                          :id="id"
                          v-model="replyText"
                          class="inp"
                          rows="3"
                          :disabled="replies.isBusy(m.id)"
                          :aria-invalid="invalid"
                          :aria-describedby="describedBy"
                        ></textarea>
                      </template>
                    </FormField>
                    <AppButton type="submit" icon="send" :loading="replies.isBusy(m.id)">
                      Kirim balasan
                    </AppButton>
                  </form>
                </li>
              </ul>
            </section>

            <div class="leaf">
              <CollapseSection
                v-model:open="activityOpen"
                title="Aktivitas terbaru"
                :summary="dashboard.activity[0]?.title ?? 'Belum ada aktivitas'"
              >
                <ul class="plain-list activity">
                  <li v-for="act in dashboard.activity" :key="act.id">
                    <span class="line-text">
                      <b>{{ act.title }}</b>
                      <small>{{ act.subtitle }}</small>
                    </span>
                    <StatusBadge
                      :kind="act.type === 'message' ? 'message' : 'project'"
                      :status="act.status"
                    />
                  </li>
                </ul>
              </CollapseSection>
            </div>
          </div>

          <div class="col">
            <section class="leaf" aria-labelledby="mix-title">
              <header class="leaf-head">
                <h2 id="mix-title">Proyek per kategori</h2>
              </header>
              <p v-if="!categories.length" class="quiet">Belum ada proyek berkategori.</p>
              <template v-else>
                <div class="mix" aria-hidden="true">
                  <i
                    v-for="(c, index) in categories"
                    :key="c.slug"
                    :style="{ flex: c.count, background: chartColor(index) }"
                  ></i>
                </div>
                <ul class="plain-list legend">
                  <li v-for="(c, index) in categories" :key="c.slug">
                    <i :style="{ background: chartColor(index) }"></i>
                    {{ c.name }}
                    <b>{{ c.count }}</b>
                  </li>
                </ul>
              </template>
            </section>

            <section class="leaf" aria-labelledby="team-title">
              <header class="leaf-head">
                <h2 id="team-title">Ketersediaan tim</h2>
                <RouterLink :to="{ name: 'admin-members' }">Kelola</RouterLink>
              </header>
              <ul class="plain-list team">
                <li v-for="m in dashboard.members.items" :key="m.id">
                  <MemberAvatar :member="m" round class="team-avatar" />
                  <b>{{ m.name }}</b>
                  <BaseButton
                    class="switch"
                    role="switch"
                    :aria-checked="Boolean(m.available)"
                    :aria-label="`${m.name} menerima proyek`"
                    :loading="teamRows.isBusy(m.id)"
                    @click="toggleMember(m)"
                  />
                </li>
              </ul>
            </section>
          </div>
        </div>
      </template>
    </UiState>
  </section>
</template>

<style scoped>
.quiet {
  padding: 6px 22px 22px;
  color: var(--color-muted);
}

.waiting-row {
  position: relative;
}

.waiting-row.unread::before {
  content: '';
  position: absolute;
  top: calc(50% - 4px);
  left: 8px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-ink);
}

.chev {
  flex: none;
  color: var(--color-muted);
  transition: rotate var(--duration-base) var(--ease-out);
}

[aria-expanded='true'] > .chev {
  rotate: 180deg;
}

.inline-reply {
  display: grid;
  justify-items: start;
  gap: 14px;
  padding: 0 22px 22px;
}

.inline-reply > p {
  max-width: 60ch;
}

.inline-reply > .field {
  width: 100%;
}

.activity li {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 0;
}

.activity li + li {
  border-top: 1px solid var(--color-line);
}

.mix {
  display: flex;
  gap: 3px;
  height: 14px;
  margin: 8px 22px 6px;
}

.mix i {
  min-width: 6px;
  border-radius: 4px;
}

.legend {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px 22px;
  padding: 4px 22px 18px;
}

.legend li {
  display: flex;
  align-items: center;
  gap: 9px;
  font-weight: var(--weight-semibold);
}

.legend i {
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 3px;
}

.legend b {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}

.team {
  padding-bottom: 12px;
}

.team li {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 7px 22px;
}

.team b {
  flex: 1;
  min-width: 0;
  font-weight: var(--weight-semibold);
}

.team-avatar {
  flex: none;
  width: 32px;
  height: 32px;
}

@media (max-width: 860px) {
  .waiting-row.unread::before {
    left: 6px;
    width: 7px;
    height: 7px;
  }

  .inline-reply {
    padding-inline: 18px;
  }
}
</style>
