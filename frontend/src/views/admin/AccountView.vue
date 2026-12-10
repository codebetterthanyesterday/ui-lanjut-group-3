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
    <h1>Akun</h1>

    <section v-if="user" class="avatar-panel" aria-labelledby="avatar-title">
      <h2 id="avatar-title">Foto profil</h2>
      <LogoField
        :model-value="
          user.avatar ? { id: user.avatar_media_id ?? user.avatar.id, ...user.avatar } : null
        "
        :org="user.name"
        label="Foto"
        noun="foto"
        round
        :error="avatarError"
        @update:model-value="saveAvatar"
      >
        <template #preview>
          <AdminAvatar :user="user" :size="72" />
        </template>
      </LogoField>
      <p class="hint">Tampil di menu admin. Tanpa foto, inisial nama yang dipakai.</p>
    </section>

    <dl v-if="user" class="profile">
      <div>
        <dt>Nama</dt>
        <dd>{{ user.name }}</dd>
      </div>
      <div>
        <dt>Email</dt>
        <dd>{{ user.email }}</dd>
      </div>
    </dl>

    <form class="password-form" novalidate @submit.prevent="submit">
      <h2>Ganti kata sandi</h2>
      <p class="hint">Setelah diganti, sesi di perangkat lain otomatis keluar.</p>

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

      <AppButton type="submit" :loading="loading" icon="check">Simpan kata sandi</AppButton>
    </form>
  </section>
</template>

<style scoped>
.profile {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem 2.5rem;
  margin: 0 0 2rem;
}

.profile dt {
  font-size: 0.875rem;
  opacity: 0.7;
}

.profile dd {
  margin: 0;
  font-weight: 700;
}

.password-form {
  width: min(100%, 420px);
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.password-form h2 {
  margin: 0;
}

.hint {
  margin: 0;
  opacity: 0.7;
}

.password-form > .hint {
  margin-bottom: 1rem;
}

.password-form input {
  font: inherit;
  padding: 0.625rem 0.75rem;
}

.field-error {
  min-height: 1.25em;
  margin-bottom: 0.5rem;
}

.notice {
  margin: 0 0 0.75rem;
  font-weight: 600;
}

.avatar-panel {
  display: grid;
  gap: var(--space-3);
  margin: var(--space-6) 0;
}

.avatar-panel h2 {
  margin: 0;
}
</style>
