<script setup>
import AppButton from '@/components/AppButton.vue'
import FormField from '@/components/FormField.vue'
import AdminAvatar from '@/components/admin/AdminAvatar.vue'
import LogoField from '@/components/admin/LogoField.vue'
import { apiFetch } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'
import { reactive, ref } from 'vue'
import { useApi } from '@/composables/useApi'
import { useAuth } from '@/composables/useAuth'

const { user, setUser } = useAuth()

// ---- Avatar (E10-08): unggah atau lepas langsung tersimpan lewat PUT /admin/profile ----
const avatarSaving = ref(false)
const avatarError = ref('')

async function saveAvatar(next) {
  if (avatarSaving.value) return
  avatarSaving.value = true
  avatarError.value = ''
  try {
    const payload = await apiFetch('/admin/profile', {
      method: 'PUT',
      body: { avatar_media_id: next?.id ?? null },
    })
    setUser(payload.data)
    toast(next ? 'Foto profil disimpan.' : 'Foto profil dilepas. Inisial nama yang dipakai.')
  } catch (err) {
    avatarError.value = err?.fieldErrors?.avatar_media_id ?? err?.message ?? 'Gagal menyimpan foto.'
  } finally {
    avatarSaving.value = false
  }
}
const { put, loading, error, fieldErrors } = useApi()

const FIELDS = ['current_password', 'password', 'password_confirmation']

const form = reactive({ current_password: '', password: '', password_confirmation: '' })
const localErrors = reactive({ current_password: '', password: '', password_confirmation: '' })
const success = ref('')
const { toast } = useToast()

function validate() {
  localErrors.current_password = form.current_password ? '' : 'Kata sandi lama wajib diisi.'
  localErrors.password = !form.password
    ? 'Kata sandi baru wajib diisi.'
    : form.password.length < 8
      ? 'Kata sandi baru minimal 8 karakter.'
      : ''
  localErrors.password_confirmation =
    form.password_confirmation === form.password ? '' : 'Konfirmasi kata sandi tidak sama.'
  return FIELDS.every((field) => !localErrors[field])
}

function errorFor(field) {
  return localErrors[field] || fieldErrors.value[field] || ''
}

async function submit() {
  if (loading.value) return
  success.value = ''
  if (!validate()) return

  const result = await put('/admin/password', { ...form })
  if (result) {
    success.value = result.message ?? 'Kata sandi berhasil diganti.'
    toast(success.value)
    FIELDS.forEach((field) => (form[field] = ''))
  }
}
</script>

<template>
  <section class="page account">
    <header class="ahead">
      <div>
        <h1>Akun</h1>
        <p>Kelola identitas profil dan keamanan akun admin.</p>
      </div>
    </header>

    <div class="account-grid">
      <section
        v-if="user"
        class="account-panel surface avatar-panel"
        aria-labelledby="profile-title"
      >
        <header class="panel-head">
          <h2 id="profile-title">Profil akun</h2>
          <p class="hint">Identitas yang ditampilkan pada panel admin.</p>
        </header>

        <section class="avatar-block" aria-labelledby="avatar-title" :aria-busy="avatarSaving">
          <h3 id="avatar-title" class="sr-only">Foto profil</h3>
          <fieldset class="avatar-controls" :disabled="avatarSaving">
            <LogoField
              :model-value="
                user.avatar ? { id: user.avatar_media_id ?? user.avatar.id, ...user.avatar } : null
              "
              :org="user.name"
              label="Foto profil"
              noun="foto"
              round
              :error="avatarError"
              @update:model-value="saveAvatar"
            >
              <template #preview>
                <AdminAvatar :user="user" :size="96" />
              </template>
            </LogoField>
          </fieldset>
          <p v-if="avatarSaving" class="hint" role="status">Menyimpan foto…</p>
          <p v-else class="hint">Tanpa foto, inisial nama yang dipakai.</p>
        </section>

        <dl class="profile">
          <div>
            <dt>Nama</dt>
            <dd>{{ user.name }}</dd>
          </div>
          <div>
            <dt>Email login</dt>
            <dd>{{ user.email }}</dd>
          </div>
        </dl>
      </section>

      <section class="account-panel surface" aria-labelledby="security-title">
        <header class="panel-head">
          <h2 id="security-title">Ganti kata sandi</h2>
          <p class="hint">Sesi di perangkat lain otomatis keluar setelah kata sandi diubah.</p>
        </header>

        <form class="password-form" novalidate @submit.prevent="submit">
          <p v-if="success" class="notice success" role="status">{{ success }}</p>
          <p v-if="error && error.status !== 422" class="notice danger" role="alert">
            {{ error.message }}
          </p>

          <FormField
            v-slot="{ id, invalid, describedBy }"
            label="Kata sandi lama"
            for-id="current-password"
            :error="errorFor('current_password')"
            :error-role="''"
          >
            <input
              :id="id"
              v-model="form.current_password"
              class="inp"
              type="password"
              autocomplete="current-password"
              :aria-invalid="invalid"
              :aria-describedby="describedBy"
            />
          </FormField>

          <FormField
            v-slot="{ id, invalid, describedBy }"
            label="Kata sandi baru"
            for-id="new-password"
            hint="Minimal 8 karakter."
            :error="errorFor('password')"
            :error-role="''"
          >
            <input
              :id="id"
              v-model="form.password"
              class="inp"
              type="password"
              autocomplete="new-password"
              :aria-invalid="invalid"
              :aria-describedby="describedBy"
            />
          </FormField>

          <FormField
            v-slot="{ id, invalid, describedBy }"
            label="Ulangi kata sandi baru"
            for-id="confirm-password"
            :error="errorFor('password_confirmation')"
            :error-role="''"
          >
            <input
              :id="id"
              v-model="form.password_confirmation"
              class="inp"
              type="password"
              autocomplete="new-password"
              :aria-invalid="invalid"
              :aria-describedby="describedBy"
            />
          </FormField>

          <div class="form-actions">
            <AppButton type="submit" :loading="loading" icon="check">Simpan kata sandi</AppButton>
          </div>
        </form>
      </section>
    </div>
  </section>
</template>

<style scoped src="@/assets/dashboard.css"></style>

<style scoped>
.account {
  min-width: 0;
}

/* Kedua kartu mengikuti lebar yang sama, lalu menjadi satu kolom bila ruang terbatas. */
.account-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  gap: var(--space-5);
  align-items: stretch;
}

.account-panel {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: var(--space-5);
  padding: clamp(20px, 2.5vw, 32px);
  background: var(--glass-surface);
  border: 1px solid var(--glass-edge);
  border-radius: var(--radius-2xl);
  box-shadow: var(--glass-shadow);
}

.panel-head {
  display: grid;
  min-height: 88px;
  align-content: start;
  gap: var(--space-2);
  padding-bottom: var(--space-4);
  border-bottom: 1px solid var(--color-line);
}

.panel-head h2 {
  font-size: var(--text-xl);
}

.hint {
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.avatar-block {
  display: grid;
  justify-items: center;
  text-align: center;
  gap: var(--space-3);
  padding: var(--space-5) var(--space-3);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-xl);
  background: color-mix(in srgb, var(--color-surface-2) 45%, transparent);
}

.avatar-controls {
  padding: 0;
  margin: 0;
  border: 0;
  width: 100%;
  min-width: 0;
}

.avatar-block :deep(.logo-field) {
  flex-direction: column;
  gap: var(--space-3);
}

.avatar-block :deep(.side) {
  justify-items: center;
  min-width: 0;
  max-width: 100%;
}

.avatar-block :deep(.acts) {
  justify-content: center;
}

.avatar-block :deep(.err) {
  overflow-wrap: anywhere;
}

.avatar-block :deep(.admin-avatar) {
  box-shadow: 0 0 0 5px var(--glass-edge);
}

.profile {
  margin: auto 0 0;
  display: grid;
  gap: var(--space-4);
}

.profile > div {
  display: grid;
  gap: var(--space-1);
  padding-bottom: var(--space-3);
  border-bottom: 1px solid var(--color-line);
}

.profile > div:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}

.profile dt {
  color: var(--color-muted);
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}

.profile dd {
  margin: 0;
  font-size: var(--text-md);
  font-weight: var(--weight-bold);
  overflow-wrap: anywhere;
}

.password-form {
  width: 100%;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
}

.password-form :deep(.field) {
  min-width: 0;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: auto;
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-line);
}

.notice {
  padding: var(--space-3);
  border-radius: var(--radius-lg);
  font-weight: var(--weight-semibold);
  overflow-wrap: anywhere;
}

.notice.success {
  background: var(--color-success-bg);
  color: var(--color-success);
}

.notice.danger {
  background: var(--color-danger-bg);
  color: var(--color-danger);
}

@media (max-width: 600px) {
  .account-grid {
    gap: var(--space-4);
  }

  .account-panel {
    padding: var(--space-4);
  }

  .panel-head {
    min-height: 0;
  }

  .form-actions :deep(.btn) {
    width: 100%;
  }

  .password-form :deep(.field label) {
    flex-wrap: wrap;
  }
}
</style>
