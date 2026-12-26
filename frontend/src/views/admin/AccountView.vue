<script setup>
import AppButton from '@/components/AppButton.vue'
import FormField from '@/components/FormField.vue'
import FormLock from '@/components/FormLock.vue'
import CollapseSection from '@/components/admin/CollapseSection.vue'
import AdminAvatar from '@/components/admin/AdminAvatar.vue'
import LogoField from '@/components/admin/LogoField.vue'
import { apiFetch } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'
import { reactive, ref } from 'vue'
import { useApi } from '@/composables/useApi'
import { useAuth } from '@/composables/useAuth'
import { useSections } from '@/composables/useSections'

const { user, setUser } = useAuth()
const { open } = useSections([], ['profile', 'password'])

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
      <h1>Akun</h1>
    </header>

    <div class="leaf">
      <CollapseSection
        v-if="user"
        v-model:open="open.profile"
        title="Profil akun"
        :summary="`${user.name} · ${user.email}`"
      >
        <section class="avatar-panel" aria-label="Foto profil" :aria-busy="avatarSaving">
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
      </CollapseSection>

      <CollapseSection
        v-model:open="open.password"
        title="Kata sandi"
        summary="Sesi di perangkat lain keluar setelah diganti"
      >
        <p class="hint">Sesi di perangkat lain otomatis keluar setelah kata sandi diganti.</p>
        <form class="password-form" novalidate @submit.prevent="submit">
          <p v-if="success" class="notice success" role="status">{{ success }}</p>
          <p v-if="error && error.status !== 422" class="notice danger" role="alert">
            {{ error.message }}
          </p>

          <FormLock :locked="loading">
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
          </FormLock>

          <AppButton type="submit" :loading="loading">Simpan kata sandi</AppButton>
        </form>
      </CollapseSection>
    </div>
  </section>
</template>

<style scoped>
.avatar-controls {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.hint {
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.avatar-panel .hint {
  margin-top: var(--space-2);
}

.profile {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 48px;
  margin: 0;
}

.profile dt {
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.profile dd {
  margin: 0;
  font-weight: var(--weight-semibold);
  overflow-wrap: anywhere;
}

.password-form {
  display: grid;
  justify-items: start;
  gap: 18px;
}

.password-form :deep(.field) {
  width: 100%;
  max-width: 420px;
}

.password-form > .notice {
  margin: 0;
}
</style>
