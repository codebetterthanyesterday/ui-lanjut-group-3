<script setup>
import { ref, computed } from 'vue'
import { useRoute } from 'vue-router'
import AuthShell from '@/components/AuthShell.vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import FormField from '@/components/FormField.vue'
import FormLock from '@/components/FormLock.vue'
import { apiFetch } from '@/composables/useApi'

const route = useRoute()
const forgot = computed(() => route.name === 'forgot-password')
const activate = computed(() => route.name === 'activate')
const title = computed(() =>
  activate.value ? 'Aktifkan akun' : forgot.value ? 'Lupa kata sandi' : 'Atur ulang kata sandi',
)
const form = ref({
  email: typeof route.query.email === 'string' ? route.query.email : '',
  token: route.params.token,
  password: '',
  password_confirmation: '',
})
const busy = ref(false)
const done = ref(false)
const error = ref('')
const fieldErrors = ref({})
const showPassword = ref(false)
const showConfirmation = ref(false)
async function submit() {
  if (busy.value) return
  error.value = ''
  fieldErrors.value = {}
  busy.value = true
  try {
    await apiFetch('/auth/' + route.name, { method: 'POST', body: form.value })
    done.value = true
  } catch (e) {
    fieldErrors.value = e.fieldErrors ?? {}
    if (!Object.keys(fieldErrors.value).length) error.value = e.payload?.message || e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthShell :title="title">
    <form class="access-form auth-form" @submit.prevent="submit">
      <div class="form-heading">
        <h1>{{ title }}.</h1>
        <p>
          {{
            forgot
              ? 'Masukkan email akunmu. Kami akan mengirim tautan untuk membuat kata sandi baru.'
              : activate
                ? 'Buat kata sandi agar akunmu siap digunakan.'
                : 'Buat kata sandi baru untuk kembali mengakses Studio.'
          }}
        </p>
      </div>
      <div v-if="done" class="success" role="status">
        <AppIcon name="check" :size="22" />
        <p>
          {{
            forgot
              ? 'Jika akun aktif, tautan akan dikirim ke email tersebut.'
              : 'Kata sandi tersimpan. Silakan masuk.'
          }}
        </p>
      </div>
      <template v-else>
        <FormLock :locked="busy">
          <FormField
            v-if="!activate"
            v-slot="{ id, invalid, describedBy }"
            label="Email login"
            for-id="access-email"
            :error="fieldErrors.email || ''"
            :error-role="''"
          >
            <input
              :id="id"
              v-model.trim="form.email"
              class="inp"
              required
              type="email"
              autocomplete="email"
              placeholder="nama@email.com"
              :aria-invalid="invalid"
              :aria-describedby="describedBy"
            />
          </FormField>
          <template v-if="!forgot">
            <FormField
              v-slot="{ id, invalid, describedBy }"
              label="Kata sandi baru"
              for-id="access-password"
              :error="fieldErrors.password || ''"
              :error-role="''"
            >
              <div class="password-wrap">
                <input
                  :id="id"
                  v-model="form.password"
                  class="inp"
                  minlength="8"
                  maxlength="72"
                  :type="showPassword ? 'text' : 'password'"
                  autocomplete="new-password"
                  placeholder="Minimal 8 karakter"
                  required
                  :aria-invalid="invalid"
                  :aria-describedby="describedBy"
                />
                <button
                  type="button"
                  class="reveal"
                  :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
                  :aria-pressed="showPassword"
                  @click="showPassword = !showPassword"
                >
                  <AppIcon :name="showPassword ? 'eyeOff' : 'eye'" :size="21" />
                </button>
              </div>
            </FormField>
            <FormField
              v-slot="{ id, invalid, describedBy }"
              label="Ulangi kata sandi"
              for-id="access-confirmation"
              :error="fieldErrors.password_confirmation || ''"
              :error-role="''"
            >
              <div class="password-wrap">
                <input
                  :id="id"
                  v-model="form.password_confirmation"
                  class="inp"
                  minlength="8"
                  maxlength="72"
                  :type="showConfirmation ? 'text' : 'password'"
                  autocomplete="new-password"
                  placeholder="Ulangi kata sandi baru"
                  required
                  :aria-invalid="invalid"
                  :aria-describedby="describedBy"
                />
                <button
                  type="button"
                  class="reveal"
                  :aria-label="
                    showConfirmation
                      ? 'Sembunyikan konfirmasi kata sandi'
                      : 'Tampilkan konfirmasi kata sandi'
                  "
                  :aria-pressed="showConfirmation"
                  @click="showConfirmation = !showConfirmation"
                >
                  <AppIcon :name="showConfirmation ? 'eyeOff' : 'eye'" :size="21" />
                </button>
              </div>
            </FormField>
          </template>
        </FormLock>
        <p v-if="error" class="alert" role="alert">{{ error }}</p>
        <AppButton type="submit" block :loading="busy" icon-right="arrowR">{{
          forgot ? 'Kirim tautan' : 'Simpan kata sandi'
        }}</AppButton>
      </template>
    </form>
    <RouterLink to="/login" class="back"
      ><AppIcon name="arrowL" :size="18" /> Kembali ke login</RouterLink
    >
  </AuthShell>
</template>

<style scoped>
.access-form {
  display: grid;
  gap: var(--space-4);
  width: min(100%, 440px);
}
.form-heading {
  margin-bottom: var(--space-5);
}
.form-heading h1 {
  font-size: clamp(36px, 3.3vw, 56px);
  letter-spacing: -0.055em;
  line-height: 1;
}
.form-heading p {
  color: var(--color-muted);
  margin-top: var(--space-3);
}
.access-form :deep(.field) {
  min-width: 0;
}
.access-form :deep(.btn) {
  margin-top: var(--space-2);
}
.password-wrap {
  position: relative;
}
.password-wrap .inp {
  padding-right: 64px;
}
.reveal {
  position: absolute;
  right: 4px;
  top: 50%;
  transform: translateY(-50%);
  display: grid;
  place-items: center;
  width: 48px;
  height: 44px;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-ink);
  cursor: pointer;
}
.reveal:hover {
  background: var(--color-surface-2);
}
.reveal:focus-visible {
  outline: 3px solid var(--color-status-on);
}
.alert,
.success {
  display: flex;
  gap: var(--space-3);
  align-items: center;
  padding: var(--space-4);
  border-radius: var(--radius-lg);
}
.alert {
  background: var(--color-danger-bg);
  color: var(--color-danger);
}
.success {
  background: var(--color-success-bg);
  color: var(--color-success);
}
.success svg {
  flex-shrink: 0;
}
.back {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-muted);
  font-weight: var(--weight-semibold);
  text-decoration: none;
}
.back:hover {
  color: var(--color-ink);
}
@media (max-width: 600px) {
  .form-heading {
    margin-bottom: var(--space-2);
  }
  .form-heading h1 {
    font-size: var(--text-3xl);
  }
}
</style>

<style scoped src="@/assets/auth-form.css"></style>
