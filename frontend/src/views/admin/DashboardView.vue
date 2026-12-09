<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UiState from '@/components/UiState.vue'
import { useApi } from '@/composables/useApi'
import { useAuth } from '@/composables/useAuth'
import { setUnreadCount } from '@/composables/useMessages'

const { user } = useAuth()
const api = useApi()
const dashboard = ref(null)

const loaded = computed(() => dashboard.value !== null)
const firstName = computed(() => (user.value?.name ?? 'Admin').trim().split(/\s+/)[0])

const todayLabel = computed(() =>
  new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }),
)

const CATEGORY_COLORS = {
  'web-app': 'var(--palette-dark)',
  mobile: 'var(--color-accent-sage)',
  'ui-ux': 'var(--color-accent-lime)',
  api: 'var(--color-accent-blue)',
}

const FALLBACK_COLORS = [
  'var(--palette-dark)',
  'var(--color-accent-sage)',
  'var(--color-accent-lime)',
  'var(--color-accent-blue)',
]

function categoryColor(slug, index) {
  return CATEGORY_COLORS[slug] ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length]
}

function formatDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

const attentionItems = computed(() => {
  const att = dashboard.value?.attention
  if (!att) return []
  const items = []
  if (att.unread_messages > 0) {
    items.push({
      key: 'unread',
      tone: 'lime',
      icon: 'inbox',
      label: `${att.unread_messages} pesan baru belum dibaca`,
      to: { name: 'admin-messages' },
      cta: 'Buka kotak pesan',
    })
  }
  if (att.unreplied_messages > 0 && att.unreplied_messages > att.unread_messages) {
    items.push({
      key: 'unreplied',
      tone: 'blue',
      icon: 'reply',
      label: `${att.unreplied_messages} pesan menunggu balasan`,
      to: { name: 'admin-messages' },
      cta: 'Balas sekarang',
    })
  }
  if (att.draft_projects > 0) {
    items.push({
      key: 'drafts',
      tone: 'sage',
      icon: 'edit',
      label: `${att.draft_projects} proyek masih berstatus draf`,
      to: { name: 'admin-projects', query: { status: 'draft' } },
      cta: 'Tinjau draf',
    })
  }
  if (att.busy_members > 0) {
    items.push({
      key: 'busy',
      tone: 'line',
      icon: 'users',
      label: `${att.busy_members} anggota sedang penuh`,
      to: { name: 'admin-members' },
      cta: 'Lihat anggota',
    })
  }
  return items
})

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
      <div>
        <small>{{ todayLabel }} · Halo, {{ firstName }}</small>
        <h1>Ikhtisar</h1>
        <p>Ringkasan portofolio hari ini. Halaman ini hanya untuk memantau.</p>
      </div>
      <AppButton :to="{ name: 'admin-project-new' }" icon="plus" variant="accent">
        Proyek baru
      </AppButton>
    </header>

    <UiState
      :loading="api.loading.value || (!loaded && !api.error.value)"
      :error="api.error.value"
      :empty="!dashboard"
      :rows="4"
      error-title="Gagal memuat ikhtisar"
      empty-title="Data ikhtisar belum tersedia"
      @retry="loadDashboard"
    >
      <template v-if="dashboard">
        <!-- Kartu metrik grid auto-fill -->
        <div class="nums">
          <RouterLink class="num" :to="{ name: 'admin-members' }">
            <small><AppIcon name="users" :size="16" />Anggota</small>
            <b>{{ dashboard.members.total }}</b>
            <span>{{ dashboard.members.available }} menerima proyek</span>
          </RouterLink>

          <RouterLink class="num" :to="{ name: 'admin-projects' }">
            <small><AppIcon name="grid" :size="16" />Proyek aktif</small>
            <b>{{ dashboard.projects.published }}</b>
            <span>{{ dashboard.projects.draft }} draf · {{ dashboard.projects.archived }} diarsipkan</span>
          </RouterLink>

          <RouterLink class="num" :to="{ name: 'admin-projects' }">
            <small><AppIcon name="star" :size="16" />Pilihan</small>
            <b>{{ dashboard.projects.featured }}</b>
            <span>tampil di beranda</span>
          </RouterLink>

          <RouterLink class="num hl" :to="{ name: 'admin-messages' }">
            <small><AppIcon name="inbox" :size="16" />Pesan baru</small>
            <b>{{ dashboard.messages.unread }}</b>
            <span>dari {{ dashboard.messages.total }} pesan</span>
          </RouterLink>
        </div>

        <div class="two">
          <!-- Komposisi proyek -->
          <div class="panel">
            <h2>Komposisi proyek</h2>
            <div
              v-if="dashboard.projects.by_category.some((c) => c.count > 0)"
              class="mix"
              aria-label="Grafik komposisi kategori proyek"
            >
              <i
                v-for="(c, idx) in dashboard.projects.by_category.filter((item) => item.count > 0)"
                :key="c.slug"
                :style="{ flex: c.count, background: categoryColor(c.slug, idx) }"
                :title="`${c.name}: ${c.count}`"
              ></i>
            </div>
            <p v-else class="muted">Belum ada proyek per kategori.</p>

            <div class="legend">
              <div v-for="(c, idx) in dashboard.projects.by_category" :key="c.slug">
                <i :style="{ background: categoryColor(c.slug, idx) }"></i>
                <span>{{ c.name }}</span>
                <b>{{ c.count }}</b>
              </div>
            </div>
          </div>

          <!-- Perlu perhatian -->
          <div class="panel">
            <h2>Perlu perhatian</h2>
            <div v-if="attentionItems.length" class="attention-list">
              <RouterLink
                v-for="item in attentionItems"
                :key="item.key"
                :to="item.to"
                class="att-item"
              >
                <span class="att-ic" :class="item.tone">
                  <AppIcon :name="item.icon" :size="18" />
                </span>
                <b>{{ item.label }}</b>
                <span class="att-cta">{{ item.cta }}</span>
              </RouterLink>
            </div>
            <p v-else class="all-good">
              <AppIcon name="check" :size="18" />
              Semua pesan sudah ditangani dan tidak ada hal mendesak.
            </p>
          </div>
        </div>

        <div class="two">
          <!-- Pesan terbaru -->
          <div class="panel">
            <h2>
              Pesan terbaru
              <RouterLink :to="{ name: 'admin-messages' }">Semua</RouterLink>
            </h2>
            <div class="rows">
              <RouterLink
                v-for="m in dashboard.messages.recent"
                :key="m.id"
                :to="{ name: 'admin-messages' }"
                class="rw"
                :class="{ unread: m.status === 'sent' }"
              >
                <span class="mic"><AppIcon name="mail" :size="18" /></span>
                <div class="rw-text">
                  <b>{{ m.name }}</b>
                  <small>{{ m.body }}</small>
                </div>
                <small class="rw-date">{{ formatDate(m.created_at) }}</small>
              </RouterLink>
              <p v-if="!dashboard.messages.recent.length" class="muted empty-note">
                Belum ada pesan.
              </p>
            </div>
          </div>

          <!-- Aktivitas terbaru -->
          <div class="panel">
            <h2>Aktivitas terbaru</h2>
            <div class="rows">
              <div v-for="act in dashboard.activity" :key="act.id" class="rw">
                <span class="mic">
                  <AppIcon :name="act.type === 'message' ? 'mail' : 'grid'" :size="18" />
                </span>
                <div class="rw-text">
                  <b>{{ act.title }}</b>
                  <small>{{ act.subtitle }}</small>
                </div>
                <StatusBadge
                  :kind="act.type === 'message' ? 'message' : 'project'"
                  :status="act.status"
                />
              </div>
              <p v-if="!dashboard.activity.length" class="muted empty-note">
                Belum ada aktivitas terbaru.
              </p>
            </div>
          </div>
        </div>

        <!-- Ketersediaan anggota -->
        <div class="panel avail-panel">
          <h2>
            Ketersediaan anggota
            <RouterLink :to="{ name: 'admin-members' }">Kelola</RouterLink>
          </h2>
          <div class="avail">
            <div v-for="m in dashboard.members.items" :key="m.id" class="avail-item">
              <MemberAvatar :member="m" round class="avail-av" />
              <div class="avail-info">
                <b>{{ m.name }}</b>
                <small class="avail-status">
                  <span class="dot" :class="{ off: !m.available }"></span>
                  {{ m.available ? 'Tersedia' : 'Sibuk' }}
                </small>
              </div>
            </div>
          </div>
        </div>
      </template>
    </UiState>
  </section>
</template>

<style scoped>
.ahead {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: var(--space-4);
  flex-wrap: wrap;
  padding-bottom: var(--space-4);
  border-bottom: 1.5px solid var(--color-ink);
  margin-bottom: var(--space-5);
}

.ahead small {
  font-weight: 700;
  color: var(--color-muted);
}

.ahead h1 {
  font-size: clamp(40px, 5.4vw, 76px);
  font-weight: var(--weight-black);
  letter-spacing: -0.05em;
  line-height: 0.9;
  margin-top: 6px;
}

.ahead p {
  color: var(--color-muted);
  margin-top: var(--space-2);
  font-weight: var(--weight-semibold);
}

/* Grid kartu metrik auto-fill */
.nums {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr));
  gap: var(--space-4);
}

.num {
  padding: 16px 20px;
  border-radius: var(--radius-xl);
  border: 1px solid var(--color-line-strong);
  background: var(--color-surface);
  display: block;
  text-decoration: none;
  transition:
    transform var(--duration-base) var(--ease-spring),
    border-color var(--duration-fast);
}

.num:hover {
  transform: translateY(-3px);
  border-color: var(--color-ink);
}

.num small {
  font-weight: 700;
  color: var(--color-muted);
  display: flex;
  align-items: center;
  gap: 8px;
}

.num b {
  display: block;
  font-size: clamp(48px, 6vw, 84px);
  font-weight: var(--weight-black);
  letter-spacing: -0.06em;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  margin-top: 8px;
}

.num span {
  display: block;
  font-weight: var(--weight-semibold);
  font-size: 14.5px;
  color: var(--color-muted);
  margin-top: 6px;
}

.num.hl b {
  background: linear-gradient(transparent 62%, var(--color-accent-lime) 62% 92%, transparent 92%);
  width: fit-content;
}

.two {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: clamp(24px, 4vw, 48px);
  margin-top: 40px;
}

.panel h2 {
  font-size: var(--text-xl);
  font-weight: var(--weight-bold);
  margin-bottom: var(--space-4);
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
}

.panel h2 a {
  font-size: 14.5px;
  font-weight: 700;
  color: var(--color-muted);
  text-decoration: none;
}

.panel h2 a:hover {
  color: var(--color-ink);
}

.mix {
  display: flex;
  height: 52px;
  border-radius: var(--radius-lg);
  overflow: hidden;
  gap: 3px;
}

.mix i {
  display: block;
  height: 100%;
  transition: flex 0.8s var(--ease-out);
  min-width: 6px;
}

.legend {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 18px;
  margin-top: var(--space-4);
}

.legend div {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: var(--weight-semibold);
}

.legend i {
  width: 14px;
  height: 14px;
  border-radius: 4px;
  flex: none;
}

.legend b {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}

.attention-list {
  display: grid;
  gap: 10px;
}

.att-item {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  padding: 12px 14px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-line-strong);
  background: var(--color-surface);
  text-decoration: none;
  transition: border-color var(--duration-fast);
}

.att-item:hover {
  border-color: var(--color-ink);
}

.att-ic {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--color-surface-2);
  color: var(--color-ink);
}

.att-ic.lime {
  background: var(--color-accent-lime);
  color: var(--color-on-accent);
}

.att-ic.sage {
  background: var(--color-accent-sage);
  color: var(--color-on-accent);
}

.att-ic.blue {
  background: var(--color-accent-blue);
  color: var(--color-on-accent);
}

.att-item b {
  font-size: var(--text-sm);
  font-weight: 700;
}

.att-cta {
  font-size: var(--text-xs);
  font-weight: 700;
  color: var(--color-muted);
}

.all-good {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: var(--space-4);
  border-radius: var(--radius-lg);
  background: var(--color-success-bg);
  color: var(--color-success);
  font-weight: 700;
}

.rows {
  display: grid;
}

.rw {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 14px;
  align-items: center;
  padding: 14px 6px;
  border-bottom: 1px solid var(--color-line-strong);
  text-decoration: none;
  transition: background var(--duration-fast);
}

a.rw:hover {
  background: color-mix(in srgb, var(--color-surface-2) 60%, transparent);
}

.rw-text {
  min-width: 0;
}

.rw b {
  display: block;
  font-size: 17px;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rw small {
  display: block;
  color: var(--color-muted);
  font-weight: var(--weight-semibold);
  font-size: var(--text-sm);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rw.unread b::after {
  content: '';
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-ink);
  margin-left: 8px;
  vertical-align: middle;
}

.rw-date {
  white-space: nowrap;
}

.mic {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--color-surface-2);
  flex: none;
}

.empty-note {
  padding: var(--space-4) 0;
}

.avail-panel {
  margin-top: 40px;
}

.avail {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr));
  gap: 0 24px;
  border-top: 1px solid var(--color-line-strong);
}

.avail-item {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid var(--color-line-strong);
}

.avail-av {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  flex: none;
}

.avail-info {
  flex: 1;
  min-width: 0;
}

.avail-info b {
  display: block;
  font-size: var(--text-base);
}

.avail-status {
  color: var(--color-muted);
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: var(--weight-semibold);
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-status-on);
  display: inline-block;
}

.dot.off {
  background: var(--color-status-off);
}

.muted {
  color: var(--color-muted);
}

@media (max-width: 1080px) {
  .two {
    grid-template-columns: 1fr;
  }
}
</style>
