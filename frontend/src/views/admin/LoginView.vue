<script setup>
import { reactive } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import { safeRedirect } from '@/router/guards'

const route = useRoute()
const router = useRouter()
const { login, loading, error, fieldErrors } = useAuth()

const form = reactive({ email: '', password: '' })
const localErrors = reactive({ email: '', password: '' })

function validate() {
  localErrors.email = form.email.trim() ? '' : 'Email wajib diisi.'
  localErrors.password = form.password ? '' : 'Kata sandi wajib diisi.'
  return !localErrors.email && !localErrors.password
}

function errorFor(field) {
  return localErrors[field] || fieldErrors.value[field] || ''
}

async function submit() {
  if (!validate()) return
  const ok = await login({ email: form.email.trim(), password: form.password })
  if (ok) router.replace(safeRedirect(route.query.redirect))
}
</script>

<template>
  <main class="login">
    <form class="login-card" novalidate @submit.prevent="submit">
      <h1>Masuk Admin</h1>
      <p class="hint">Masuk untuk mengelola konten portofolio.</p>

      <p v-if="error && error.status !== 422" class="alert" role="alert">{{ error.message }}</p>

      <label for="login-email">Email</label>
      <input
        id="login-email"
        v-model="form.email"
        type="email"
        name="email"
        autocomplete="username"
        :aria-invalid="Boolean(errorFor('email'))"
        aria-describedby="login-email-error"
      />
      <small id="login-email-error" class="field-error">{{ errorFor('email') }}</small>

      <label for="login-password">Kata sandi</label>
      <input
        id="login-password"
        v-model="form.password"
        type="password"
        name="password"
        autocomplete="current-password"
        :aria-invalid="Boolean(errorFor('password'))"
        aria-describedby="login-password-error"
      />
      <small id="login-password-error" class="field-error">{{ errorFor('password') }}</small>

      <button type="submit" :disabled="loading">{{ loading ? 'Memproses…' : 'Masuk' }}</button>
      <RouterLink :to="{ name: 'home' }" class="back">Kembali ke situs</RouterLink>
    </form>
  </main>
</template>

<style scoped>
.login {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 1.5rem;
}

.login-card {
  width: min(100%, 380px);
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.login-card h1 {
  margin: 0;
}

.hint {
  margin: 0 0 1rem;
}

.login-card input {
  font: inherit;
  padding: 0.625rem 0.75rem;
}

.field-error {
  min-height: 1.25em;
  margin-bottom: 0.5rem;
}

.login-card button {
  font: inherit;
  padding: 0.75rem;
  cursor: pointer;
}

.login-card button:disabled {
  cursor: progress;
  opacity: 0.6;
}

.back {
  margin-top: 1rem;
  text-align: center;
}
</style>
