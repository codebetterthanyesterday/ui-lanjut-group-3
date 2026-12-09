<script setup>
import { computed, onMounted, ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import CategoryFilter from '@/components/CategoryFilter.vue'
import FormField from '@/components/FormField.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UiState from '@/components/UiState.vue'
import FilterBar from '@/components/admin/FilterBar.vue'
import { useMessages } from '@/composables/useMessages'
import { usePageContent } from '@/composables/usePageContent'
import { useToast } from '@/composables/useToast'

const { toast } = useToast()
const { content: global } = usePageContent('global')

const {
  messages,
  unreadCount,
  statusCounts,
  loading,
  loaded,
  error,
  saving,
  saveError,
  fieldErrors,
  search,
  statusFilter,
  toFilter,
  filteredMessages,
  resetFilters,
  fetchAdminMessages,
  markAsRead,
  updateMessageStatus,
  replyMessage,
  deleteMessage,
} = useMessages()

const selectedId = ref(null)
const mobileSheetOpen = ref(false)
const replyText = ref('')
const replyTouched = ref(false)
const deleteTarget = ref(null)

const selectedMessage = computed(
  () => messages.value.find((m) => m.id === selectedId.value) ?? null,
)

const statusTabs = computed(() => [
  { value: 'all', label: 'Semua', count: statusCounts.value.all },
  { value: 'sent', label: 'Baru', count: statusCounts.value.sent },
  { value: 'read', label: 'Dibaca', count: statusCounts.value.read },
  { value: 'replied', label: 'Dibalas', count: statusCounts.value.replied },
])

const recipientOptions = computed(() => {
  const map = new Map()
  for (const m of messages.value) {
    if (m.to_member) {
      map.set(String(m.to_member.id), m.to_member.name)
    }
  }
  return [
    { value: 'all', label: 'Semua tujuan' },
    { value: 'tim', label: global.value.identity.name },
    ...[...map.entries()].map(([id, name]) => ({ value: id, label: name })),
  ]
})

const barFilters = computed({
  get: () => ({ search: search.value, to: toFilter.value }),
  set: (next) => {
    search.value = next.search ?? ''
    toFilter.value = next.to ?? 'all'
  },
})

const filterFields = computed(() => [
  {
    key: 'to',
    label: 'Filter tujuan',
    defaultValue: 'all',
    options: recipientOptions.value,
  },
])

const replyClientError = computed(() => {
  if (!replyTouched.value) return ''
  const trimmed = replyText.value.trim()
  if (!trimmed) return 'Balasan wajib diisi'
  if (trimmed.length < 5) return 'Balasan minimal 5 karakter'
  return ''
})

const replyError = computed(() => replyClientError.value || fieldErrors.value.reply || '')

function isMobileViewport() {
  return typeof window !== 'undefined' && window.matchMedia?.('(max-width: 900px)').matches
}

function recipientName(message) {
  if (!message) return ''
  if (message.to_member) {
    return message.to_member.deleted
      ? `${message.to_member.name} (dihapus)`
      : message.to_member.name
  }
  return message.to_member_id ? 'Anggota dihapus' : 'Seluruh tim'
}

function formatDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function formatDateTime(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  return `${formatDate(iso)}, ${date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  })}`
}

async function openMessage(message) {
  selectedId.value = message.id
  replyText.value = ''
  replyTouched.value = false

  if (isMobileViewport()) {
    mobileSheetOpen.value = true
  }

  if (message.status === 'sent') {
    await markAsRead(message.id)
  }
}

async function handleSendReply() {
  const target = selectedMessage.value
  if (!target) return

  replyTouched.value = true
  const trimmed = replyText.value.trim()
  if (trimmed.length < 5) return

  const updated = await replyMessage(target.id, trimmed)
  if (!updated) {
    toast(saveError.value?.message || 'Gagal mengirim balasan', { bad: true })
    return
  }

  replyText.value = ''
  replyTouched.value = false
  toast('Balasan terkirim')
}

async function handleToggleRead(message) {
  const nextStatus = message.status === 'sent' ? 'read' : 'sent'
  const updated = await updateMessageStatus(message.id, nextStatus)
  if (!updated) {
    toast(saveError.value?.message || 'Gagal mengubah status pesan', { bad: true })
    return
  }
  toast(nextStatus === 'read' ? 'Ditandai sudah dibaca' : 'Ditandai belum dibaca')
}

async function confirmDelete() {
  const target = deleteTarget.value
  if (!target) return
  deleteTarget.value = null

  const ok = await deleteMessage(target.id)
  if (!ok) {
    toast(saveError.value?.message || 'Gagal menghapus pesan', { bad: true })
    return
  }

  if (selectedId.value === target.id) {
    selectedId.value = null
    mobileSheetOpen.value = false
  }
  toast('Pesan dipindahkan ke tempat sampah')
}

onMounted(() => fetchAdminMessages())
</script>

<template>
  <section class="page">
    <header class="ahead">
      <div>
        <small>Kotak masuk</small>
        <h1>Pesan masuk</h1>
        <p>{{ unreadCount }} belum dibaca. Balasanmu muncul di halaman Pesan saya milik pengirim.</p>
      </div>
      <AppButton :to="{ name: 'admin-trash' }" variant="soft" size="sm" icon="trash">
        Tempat sampah
      </AppButton>
    </header>

    <div class="tools-stack">
      <CategoryFilter v-model="statusFilter" :options="statusTabs" label="Filter status pesan" />
      <FilterBar
        v-model="barFilters"
        :fields="filterFields"
        search-placeholder="Cari nama, email, referensi, atau isi..."
        @reset="resetFilters"
      />
    </div>

    <UiState
      :loading="loading || (!loaded && !error)"
      :error="error"
      :empty="messages.length === 0"
      :rows="5"
      error-title="Gagal memuat kotak pesan"
      empty-icon="inbox"
      empty-title="Belum ada pesan masuk"
      empty-text="Pesan dari pengunjung lewat form kontak akan muncul di sini."
      @retry="fetchAdminMessages"
    >
      <div class="inbox-grid">
        <!-- Rail daftar pesan -->
        <div v-if="filteredMessages.length === 0" class="filtered-empty">
          <p>Tidak ada pesan di kategori atau pencarian ini.</p>
          <AppButton variant="ghost" @click="resetFilters">Hapus filter</AppButton>
        </div>

        <div v-else class="msg-rail" role="listbox" aria-label="Daftar pesan masuk">
          <button
            v-for="m in filteredMessages"
            :key="m.id"
            type="button"
            role="option"
            :aria-selected="selectedId === m.id"
            class="msg-row"
            :class="{ unread: m.status === 'sent', selected: selectedId === m.id }"
            @click="openMessage(m)"
          >
            <span class="mic" :class="{ fresh: m.status === 'sent' }">
              <AppIcon :name="m.status === 'replied' ? 'reply' : 'mail'" :size="18" />
            </span>

            <div class="msg-summary">
              <b>
                {{ m.name }}
                <span class="target">· {{ recipientName(m) }}</span>
              </b>
              <small>{{ m.need }} · {{ m.body }}</small>
            </div>

            <div class="msg-meta">
              <StatusBadge kind="message" :status="m.status" />
              <small class="date">{{ formatDate(m.created_at) }}</small>
            </div>
          </button>
        </div>

        <!-- Pane detail & balas di tempat (desktop) -->
        <aside class="msg-pane" aria-label="Detail pesan">
          <div v-if="!selectedMessage" class="pane-empty">
            <AppIcon name="inbox" :size="32" />
            <b>Pilih pesan untuk dibaca</b>
            <p>Klik salah satu pesan di daftar untuk membaca isi lengkap dan membalasnya di tempat.</p>
          </div>

          <div v-else class="pane-body">
            <div class="pane-head">
              <div>
                <div class="pane-badges">
                  <StatusBadge kind="message" :status="selectedMessage.status" />
                  <span class="ref-tag">{{ selectedMessage.reference }}</span>
                </div>
                <h2>{{ selectedMessage.name }}</h2>
                <p class="sender-meta">
                  {{ selectedMessage.email }} · {{ selectedMessage.phone }}
                </p>
                <p class="sender-meta">
                  Untuk <b>{{ recipientName(selectedMessage) }}</b> · {{ selectedMessage.need }} ·
                  {{ formatDateTime(selectedMessage.created_at) }}
                </p>
              </div>
            </div>

            <div class="pane-message">
              <p>{{ selectedMessage.body }}</p>
            </div>

            <div v-if="selectedMessage.reply" class="reply-box">
              <small>Balasanmu · {{ formatDateTime(selectedMessage.replied_at) }}</small>
              <p>{{ selectedMessage.reply }}</p>
            </div>

            <form v-else class="reply-form" novalidate @submit.prevent="handleSendReply">
              <FormField
                label="Balas di tempat"
                for-id="pane-reply-body"
                hint="Minimal 5 karakter"
                :error="replyError"
              >
                <template #default="{ id, invalid, describedBy }">
                  <textarea
                    :id="id"
                    v-model="replyText"
                    class="inp"
                    placeholder="Tulis balasan singkat untuk pengirim..."
                    :aria-invalid="invalid"
                    :aria-describedby="describedBy"
                  ></textarea>
                </template>
              </FormField>

              <div class="pane-actions">
                <AppButton type="submit" icon="send" :loading="saving">
                  Kirim balasan
                </AppButton>
                <AppButton
                  v-if="selectedMessage.status !== 'replied'"
                  variant="soft"
                  :disabled="saving"
                  @click="handleToggleRead(selectedMessage)"
                >
                  {{ selectedMessage.status === 'sent' ? 'Tandai dibaca' : 'Tandai belum dibaca' }}
                </AppButton>
                <AppButton
                  variant="ghost"
                  icon="trash"
                  :disabled="saving"
                  @click="deleteTarget = selectedMessage"
                >
                  Hapus
                </AppButton>
              </div>
            </form>

            <div v-if="selectedMessage.reply" class="pane-actions">
              <AppButton
                variant="ghost"
                icon="trash"
                :disabled="saving"
                @click="deleteTarget = selectedMessage"
              >
                Hapus
              </AppButton>
            </div>
          </div>
        </aside>
      </div>
    </UiState>

    <!-- HP: sheet detail pesan -->
    <AppModal
      :open="mobileSheetOpen && Boolean(selectedMessage)"
      :title="selectedMessage?.name || 'Detail pesan'"
      @close="mobileSheetOpen = false"
    >
      <div v-if="selectedMessage" class="sheet-body">
        <div class="pane-badges">
          <StatusBadge kind="message" :status="selectedMessage.status" />
          <span class="ref-tag">{{ selectedMessage.reference }}</span>
        </div>
        <p class="sender-meta">
          {{ selectedMessage.email }} · {{ selectedMessage.phone }}
        </p>
        <p class="sender-meta">
          Untuk <b>{{ recipientName(selectedMessage) }}</b> · {{ selectedMessage.need }}
        </p>

        <p class="sheet-message">{{ selectedMessage.body }}</p>

        <div v-if="selectedMessage.reply" class="reply-box">
          <small>Balasanmu</small>
          <p>{{ selectedMessage.reply }}</p>
        </div>

        <FormField
          v-else
          label="Balas"
          for-id="sheet-reply-body"
          :error="replyError"
        >
          <template #default="{ id, invalid, describedBy }">
            <textarea
              :id="id"
              v-model="replyText"
              class="inp"
              placeholder="Tulis balasan singkat..."
              :aria-invalid="invalid"
              :aria-describedby="describedBy"
            ></textarea>
          </template>
        </FormField>
      </div>

      <template #footer>
        <AppButton
          variant="ghost"
          icon="trash"
          :disabled="saving"
          @click="deleteTarget = selectedMessage"
        >
          Hapus
        </AppButton>
        <AppButton
          v-if="selectedMessage && !selectedMessage.reply"
          icon="send"
          :loading="saving"
          @click="handleSendReply"
        >
          Kirim balasan
        </AppButton>
        <AppButton v-else @click="mobileSheetOpen = false">Tutup</AppButton>
      </template>
    </AppModal>

    <!-- Konfirmasi hapus -->
    <AppModal
      :open="Boolean(deleteTarget)"
      title="Hapus pesan?"
      @close="deleteTarget = null"
    >
      <p class="sb2">
        Pesan dari <strong>{{ deleteTarget?.name }}</strong> ({{ deleteTarget?.reference }}) akan
        dipindahkan ke tempat sampah.
      </p>
      <template #footer>
        <AppButton variant="ghost" @click="deleteTarget = null">Batal</AppButton>
        <AppButton variant="danger" icon="trash" :loading="saving" @click="confirmDelete">
          Hapus pesan
        </AppButton>
      </template>
    </AppModal>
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
  font-size: clamp(36px, 5vw, 64px);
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

.tools-stack {
  display: grid;
  gap: var(--space-3);
  margin-bottom: var(--space-2);
}

.filtered-empty {
  padding: var(--space-6) 0;
  display: grid;
  justify-items: start;
  gap: var(--space-3);
  border-top: 1.5px solid var(--color-ink);
  color: var(--color-muted);
  font-weight: var(--weight-semibold);
}

.inbox-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  gap: var(--space-5);
  align-items: start;
}

.msg-rail {
  display: grid;
  border-top: 1.5px solid var(--color-ink);
}

.msg-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: var(--space-3);
  align-items: center;
  text-align: left;
  width: 100%;
  padding: 14px 10px;
  border: 0;
  border-bottom: 1px solid var(--color-line-strong);
  background: transparent;
  cursor: pointer;
  transition: background var(--duration-fast);
}

.msg-row:hover {
  background: color-mix(in srgb, var(--color-surface-2) 60%, transparent);
}

.msg-row.selected {
  background: var(--color-surface);
  box-shadow: inset 3px 0 0 var(--color-ink);
}

.mic {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--color-surface-2);
  color: var(--color-ink);
  flex: none;
}

.mic.fresh {
  background: var(--color-accent-lime);
  color: var(--color-on-accent);
}

.msg-summary {
  min-width: 0;
}

.msg-summary b {
  display: block;
  font-size: var(--text-base);
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.msg-row.unread .msg-summary b::after {
  content: '';
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-ink);
  margin-left: 8px;
  vertical-align: middle;
}

.msg-summary .target {
  color: var(--color-muted);
  font-weight: var(--weight-semibold);
  font-size: var(--text-sm);
}

.msg-summary small {
  display: block;
  color: var(--color-muted);
  font-weight: var(--weight-semibold);
  font-size: var(--text-sm);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 2px;
}

.msg-meta {
  display: grid;
  justify-items: end;
  gap: 4px;
}

.msg-meta .date {
  color: var(--color-muted);
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
  white-space: nowrap;
}

.msg-pane {
  position: sticky;
  top: 24px;
  padding: var(--space-5);
  border-radius: var(--radius-2xl);
  border: 1.5px solid var(--color-line-strong);
  background: var(--color-surface);
}

.pane-empty {
  padding: var(--space-6) var(--space-4);
  display: grid;
  justify-items: center;
  text-align: center;
  gap: var(--space-2);
  color: var(--color-muted);
}

.pane-empty b {
  color: var(--color-ink);
  font-size: var(--text-md);
}

.pane-body {
  display: grid;
  gap: var(--space-4);
}

.pane-badges {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-2);
}

.ref-tag {
  font-size: var(--text-xs);
  font-weight: 700;
  color: var(--color-muted);
  font-variant-numeric: tabular-nums;
}

.pane-head h2 {
  font-size: var(--text-2xl);
  font-weight: var(--weight-black);
  letter-spacing: -0.03em;
}

.sender-meta {
  color: var(--color-muted);
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
  margin-top: 2px;
}

.pane-message {
  padding: var(--space-4);
  border-radius: var(--radius-lg);
  background: var(--color-bg);
  font-size: var(--text-md);
  line-height: 1.55;
}

.reply-box {
  border-left: 4px solid var(--color-accent-lime);
  padding: 12px 16px;
  background: var(--color-surface-2);
  border-radius: 0 var(--radius-md) var(--radius-md) 0;
}

.reply-box small {
  display: block;
  font-weight: 700;
  font-size: var(--text-xs);
  color: var(--color-muted);
  margin-bottom: 4px;
}

.reply-form {
  display: grid;
  gap: var(--space-3);
}

.pane-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  align-items: center;
}

.sheet-body {
  padding: 12px 24px 0;
  display: grid;
  gap: var(--space-3);
}

.sheet-message {
  font-size: var(--text-md);
  line-height: 1.55;
}

.sb2 {
  color: var(--color-muted);
}

@media (max-width: 900px) {
  .inbox-grid {
    grid-template-columns: 1fr;
  }

  .msg-pane {
    display: none;
  }

  .msg-row {
    grid-template-columns: auto minmax(0, 1fr);
  }

  .msg-meta {
    grid-column: 2;
    justify-items: start;
    grid-auto-flow: column;
    align-items: center;
    gap: var(--space-2);
  }
}
</style>
