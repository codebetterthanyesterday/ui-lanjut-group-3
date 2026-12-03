<script setup>
import { reactive, ref } from 'vue'
import { useApi } from '@/composables/useApi'
import { useAuth } from '@/composables/useAuth'

const { user } = useAuth()
const { put, loading, error, fieldErrors } = useApi()

const FIELDS = ['current_password', 'password', 'password_confirmation']

const form = reactive({ current_password: '', password: '', password_confirmation: '' })
const localErrors = reactive({ current_password: '', password: '', password_confirmation: '' })
const success = ref('')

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
    FIELDS.forEach((field) => (form[field] = ''))
  }
}
</script>

<template>
  <section class="page account">
    <h1>Akun</h1>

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

      <label for="current-password">Kata sandi lama</label>
      <input
        id="current-password"
        v-model="form.current_password"
        type="password"
        autocomplete="current-password"
        :aria-invalid="Boolean(errorFor('current_password'))"
        aria-describedby="current-password-error"
      />
      <small id="current-password-error" class="field-error">{{
        errorFor('current_password')
      }}</small>

      <label for="new-password">Kata sandi baru</label>
      <input
        id="new-password"
        v-model="form.password"
        type="password"
        autocomplete="new-password"
        :aria-invalid="Boolean(errorFor('password'))"
        aria-describedby="new-password-hint new-password-error"
      />
      <small id="new-password-hint" class="hint">Minimal 8 karakter.</small>
      <small id="new-password-error" class="field-error">{{ errorFor('password') }}</small>

      <label for="confirm-password">Ulangi kata sandi baru</label>
      <input
        id="confirm-password"
        v-model="form.password_confirmation"
        type="password"
        autocomplete="new-password"
        :aria-invalid="Boolean(errorFor('password_confirmation'))"
        aria-describedby="confirm-password-error"
      />
      <small id="confirm-password-error" class="field-error">{{
        errorFor('password_confirmation')
      }}</small>

      <button type="submit" :disabled="loading">
        {{ loading ? 'Menyimpan…' : 'Simpan kata sandi' }}
      </button>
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

.password-form button {
  font: inherit;
  padding: 0.75rem;
  cursor: pointer;
}

.password-form button:disabled {
  cursor: progress;
  opacity: 0.6;
}
</style>
