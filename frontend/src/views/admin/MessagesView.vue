<script setup>
/**
 * Kotak masuk: daftar di kiri, isi & balasan di kanan. Di HP isi pesan menggantikan daftar.
 */
import { computed, onMounted, ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import ActionMenu from '@/components/admin/ActionMenu.vue'
import AppModal from '@/components/AppModal.vue'
import CategoryFilter from '@/components/CategoryFilter.vue'
import FormField from '@/components/FormField.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UiState from '@/components/UiState.vue'
import FilterBar from '@/components/admin/FilterBar.vue'
import { useMessages } from '@/composables/useMessages'
import { usePageContent } from '@/composables/usePageContent'
import { useRowActions } from '@/composables/useRowActions'
import { useToast } from '@/composables/useToast'

const { toast } = useToast()
const { content: global } = usePageContent('global')

const {
  messages,
  statusCounts,
  loading,
  loaded,
  error,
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
const replyText = ref('')
const replyTouched = ref(false)
const deleteTarget = ref(null)
/** Galat balasan dari server, hanya untuk pesan yang sedang dibuka. */
const replyFailure = ref('')
const { isBusy, isRunning, run } = useRowActions()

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
    short: 'Tujuan',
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

const replyError = computed(() => replyClientError.value || replyFailure.value)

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
  replyFailure.value = ''

  if (message.status === 'sent') {
    await markAsRead(message.id)
  }
}

async function handleSendReply() {
  const target = selectedMessage.value
  if (!target) return

  replyTouched.value = true
  const trimmed = replyText.value.trim()
  if (trimmed.length < 5 || isBusy(target.id)) return
  replyFailure.value = ''

  const updated = await run(target.id, () => replyMessage(target.id, trimmed), 'reply')
  // Selama balasan dikirim, admin bisa saja sudah membuka pesan lain.
  const stillOpen = selectedId.value === target.id
  if (!updated) {
    if (stillOpen) replyFailure.value = fieldErrors.value.reply || ''
    reportFailure('Gagal mengirim balasan')
    return
  }

  if (stillOpen) {
    replyText.value = ''
    replyTouched.value = false
  }
  toast('Balasan terkirim')
}

/** 409: pesannya sudah dibalas dari tempat lain, jadi daftar dimuat ulang. */
function reportFailure(fallback) {
  const failure = saveError.value
  toast(failure?.payload?.message || failure?.message || fallback, { bad: true })
  if (failure?.status === 409) fetchAdminMessages()
}

async function handleToggleRead(message) {
  if (isBusy(message.id)) return
  const nextStatus = message.status === 'sent' ? 'read' : 'sent'
  const updated = await run(message.id, () => updateMessageStatus(message.id, nextStatus), 'status')
  if (!updated) {
    reportFailure('Gagal mengubah status pesan')
    return
  }
  toast(nextStatus === 'read' ? 'Ditandai sudah dibaca' : 'Ditandai belum dibaca')
}

const deletingNow = computed(() => isRunning(deleteTarget.value?.id, 'delete'))

async function confirmDelete() {
  const target = deleteTarget.value
  if (!target || isBusy(target.id)) return

  const ok = await run(target.id, () => deleteMessage(target.id), 'delete')
  deleteTarget.value = null
  if (!ok) {
    toast(saveError.value?.message || 'Gagal menghapus pesan', { bad: true })
    return
  }

  if (selectedId.value === target.id) {
    selectedId.value = null
  }
  toast('Pesan dipindahkan ke tempat sampah')
}

onMounted(() => fetchAdminMessages())
</script>

<template>
  <section class="page">
    <header class="ahead">
      <h1>Pesan masuk</h1>
    </header>

    <div class="leaf">
      <div class="tools" :class="{ reading: selectedMessage }">
        <FilterBar
          v-model="barFilters"
          :fields="filterFields"
          search-placeholder="Cari nama, email, referensi, atau isi"
          @reset="resetFilters"
        >
          <template #tabs>
            <CategoryFilter
              v-model="statusFilter"
              :options="statusTabs"
              label="Filter status pesan"
            />
          </template>
        </FilterBar>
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
        <div class="inbox" :class="{ reading: selectedMessage }">
          <div v-if="filteredMessages.length === 0" class="filtered-empty msg-list">
            <p>Tidak ada pesan di kategori atau pencarian ini.</p>
            <AppButton variant="soft" @click="resetFilters">Hapus filter</AppButton>
          </div>

          <ul v-else class="plain-list msg-list" aria-label="Daftar pesan masuk">
            <li v-for="m in filteredMessages" :key="m.id" class="line-item">
              <button
                type="button"
                class="line msg-row"
                :class="{ unread: m.status === 'sent', selected: selectedId === m.id }"
                :aria-current="selectedId === m.id || undefined"
                @click="openMessage(m)"
              >
                <span class="line-text">
                  <span class="top">
                    <b>{{ m.name }}</b>
                    <small class="line-meta">{{ formatDate(m.created_at) }}</small>
                  </span>
                  <small>{{ m.body }}</small>
                  <StatusBadge kind="message" :status="m.status" />
                </span>
              </button>
            </li>
          </ul>

          <aside class="msg-pane" aria-label="Detail pesan">
            <div v-if="!selectedMessage" class="pane-empty">Pilih pesan untuk dibaca</div>

            <template v-else>
              <button type="button" class="back" @click="selectedId = null">
                <AppIcon name="arrowL" :size="18" />Semua pesan
              </button>
              <header class="pane-head">
                <div>
                  <h2>{{ selectedMessage.name }}</h2>
                  <p>{{ selectedMessage.need }} untuk {{ recipientName(selectedMessage) }}</p>
                </div>
                <ActionMenu
                  label="Aksi pesan"
                  :busy="isRunning(selectedMessage.id, 'status')"
                  :disabled="isBusy(selectedMessage.id)"
                >
                  <button
                    v-if="selectedMessage.status !== 'replied'"
                    type="button"
                    @click="handleToggleRead(selectedMessage)"
                  >
                    <AppIcon name="mail" :size="18" />
                    {{
                      selectedMessage.status === 'sent' ? 'Tandai dibaca' : 'Tandai belum dibaca'
                    }}
                  </button>
                  <button type="button" class="danger" @click="deleteTarget = selectedMessage">
                    <AppIcon name="trash" :size="18" />Hapus
                  </button>
                </ActionMenu>
              </header>

              <p class="pane-message">{{ selectedMessage.body }}</p>

              <details class="sender">
                <summary>Rincian pengirim<AppIcon name="chevD" :size="16" class="chev" /></summary>
                <dl>
                  <dt>Email</dt>
                  <dd>{{ selectedMessage.email }}</dd>
                  <template v-if="selectedMessage.phone">
                    <dt>Telepon</dt>
                    <dd>{{ selectedMessage.phone }}</dd>
                  </template>
                  <dt>Dikirim</dt>
                  <dd>{{ formatDateTime(selectedMessage.created_at) }}</dd>
                  <dt>Referensi</dt>
                  <dd>{{ selectedMessage.reference }}</dd>
                </dl>
              </details>

              <div v-if="selectedMessage.reply" class="reply-box">
                <small>Balasanmu · {{ formatDateTime(selectedMessage.replied_at) }}</small>
                <p>{{ selectedMessage.reply }}</p>
              </div>

              <form v-else class="reply-form" novalidate @submit.prevent="handleSendReply">
                <FormField label="Balasan" for-id="reply-body" :error="replyError">
                  <template #default="{ id, invalid, describedBy }">
                    <textarea
                      :id="id"
                      v-model="replyText"
                      class="inp"
                      rows="4"
                      :disabled="isBusy(selectedMessage.id)"
                      :aria-invalid="invalid"
                      :aria-describedby="describedBy"
                    ></textarea>
                  </template>
                </FormField>
                <p class="hint">Muncul di halaman Pesan saya milik pengirim.</p>
                <AppButton
                  type="submit"
                  icon="send"
                  :loading="isRunning(selectedMessage.id, 'reply')"
                  :disabled="isBusy(selectedMessage.id)"
                  >Kirim balasan</AppButton
                >
              </form>
            </template>
          </aside>
        </div>
      </UiState>
    </div>

    <!-- Konfirmasi hapus -->
    <AppModal
      :open="Boolean(deleteTarget)"
      title="Hapus pesan?"
      :busy="deletingNow"
      @close="deleteTarget = null"
    >
      <p class="sb2">
        Pesan dari <strong>{{ deleteTarget?.name }}</strong> ({{ deleteTarget?.reference }}) akan
        dipindahkan ke tempat sampah.
      </p>
      <template #footer>
        <AppButton variant="ghost" :disabled="deletingNow" @click="deleteTarget = null"
          >Batal</AppButton
        >
        <AppButton variant="danger" icon="trash" :loading="deletingNow" @click="confirmDelete">
          Hapus pesan
        </AppButton>
      </template>
    </AppModal>
  </section>
</template>

<style scoped>
.inbox {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  min-height: 520px;
}

.msg-list {
  border-right: 1px solid var(--color-line);
}

.msg-row {
  position: relative;
  padding-block: 14px;
}

.line-item:last-child > .msg-row:last-child {
  border-radius: 0;
  border-bottom: 1px solid var(--color-line);
}

.msg-row.selected {
  background: var(--panel-hover);
}

.msg-row.unread::before {
  content: '';
  position: absolute;
  top: 21px;
  left: 8px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-ink);
}

.top {
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
}

.top b {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.msg-row :deep(.chip) {
  margin-top: 6px;
  color: var(--color-muted);
}

.pane-empty {
  display: grid;
  height: 100%;
  place-items: center;
  color: var(--color-muted);
}

.msg-pane {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-width: 0;
  padding: 24px 28px;
}

.pane-empty {
  flex: 1;
}

.pane-head {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
}

.pane-head > div {
  flex: 1;
  min-width: 0;
}

.pane-head h2 {
  font-size: 22px;
}

.pane-head p,
.hint {
  color: var(--color-muted);
}

.pane-message {
  max-width: 60ch;
  font-size: 16.5px;
  line-height: 1.6;
  overflow-wrap: anywhere;
  white-space: pre-line;
}

.sender summary {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--color-muted);
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
  list-style: none;
  cursor: pointer;
}

.sender summary::-webkit-details-marker {
  display: none;
}

@media (pointer: coarse) {
  .sender summary {
    min-height: 44px;
    align-content: center;
  }
}

.sender summary:hover {
  color: var(--color-ink);
}

.chev {
  transition: rotate var(--duration-base) var(--ease-out);
}

.sender[open] .chev {
  rotate: 180deg;
}

.sender dl {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 4px 18px;
  margin: 10px 0 0;
  font-size: var(--text-sm);
}

.sender dt {
  color: var(--color-muted);
}

.sender dd {
  margin: 0;
  overflow-wrap: anywhere;
}

.reply-box {
  padding: 14px 18px;
  border-radius: var(--radius-lg);
  background: var(--panel-soft);
}

.reply-box small {
  color: var(--color-muted);
}

.reply-form {
  display: grid;
  justify-items: start;
  gap: 10px;
}

.reply-form > .field {
  width: 100%;
}

.hint {
  font-size: var(--text-sm);
}

.back {
  display: none;
}

@media (max-width: 860px) {
  .inbox {
    grid-template-columns: minmax(0, 1fr);
    min-height: 0;
  }

  .msg-list {
    border-right: 0;
  }

  .line-item:last-child > .msg-row:last-child {
    border-bottom: 0;
    border-radius: 0 0 19px 19px;
  }

  .msg-row.unread::before {
    left: 6px;
    width: 7px;
    height: 7px;
  }

  .msg-pane,
  .reading > .msg-list,
  .tools.reading {
    display: none;
  }

  .reading > .msg-pane {
    display: flex;
    padding: 12px 18px 20px;
  }

  .back {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    gap: var(--space-2);
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--color-muted);
    font-weight: var(--weight-semibold);
    cursor: pointer;
  }
}
</style>
