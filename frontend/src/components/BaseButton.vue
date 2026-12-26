<script setup>
/**
 * Tombol dasar tanpa gaya: satu sumber aturan nonaktif dan loading (Modul 3).
 * Dipakai AppButton, tombol ikon, dan item menu. Gayanya dari class pemakai.
 *
 * Props:
 *  - disabled       : tidak bisa dipakai
 *  - disabledReason : kenapa nonaktif dan apa langkah berikutnya. Tombol tetap bisa difokus dan
 *                     alasannya tampil saat hover, fokus, atau ketuk
 *  - loading        : aksi tombol ini sedang berjalan; klik berikutnya diabaikan
 *  - to / href      : tautan. Saat nonaktif menjadi <a> tanpa href
 *
 * Tanpa alasan, tombol memakai `disabled` asli. Dengan alasan atau saat loading memakai
 * `aria-disabled`, supaya fokus keyboard tidak hilang dan alasannya dibacakan.
 */
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useReason } from '@/composables/useReason'

const props = defineProps({
  type: { type: String, default: 'button' },
  disabled: { type: Boolean, default: false },
  disabledReason: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  to: { type: [String, Object], default: null },
  href: { type: String, default: '' },
})

const { reason: shown, show, hide } = useReason()
const root = ref(null)
const reasonId = `alasan-${useId()}`

const blocked = computed(() => props.disabled || props.loading)
const reason = computed(() => (props.disabled && !props.loading ? props.disabledReason : ''))
const isLink = computed(() => Boolean(props.to || props.href))
const soft = computed(
  () => blocked.value && (isLink.value || props.loading || Boolean(reason.value)),
)

const attributes = computed(() => ({
  'aria-disabled': soft.value ? 'true' : undefined,
  'aria-busy': props.loading || undefined,
  'aria-describedby': reason.value ? reasonId : undefined,
}))

function guard(event) {
  if (!blocked.value) return
  // Menahan submit, menu yang menutup sendiri, dan semua @click milik pemakai.
  event.preventDefault()
  event.stopImmediatePropagation()
  explain()
}
function explain() {
  if (reason.value) show(root.value, reason.value)
}
const quiet = () => hide(root.value)

watch(reason, (text) => {
  if (!root.value || shown.anchor !== root.value) return
  if (text) explain()
  else quiet()
})
onBeforeUnmount(quiet)
</script>

<template>
  <a
    v-if="isLink && blocked"
    ref="root"
    role="link"
    tabindex="0"
    v-bind="attributes"
    @click="guard"
    @mouseenter="explain"
    @mouseleave="quiet"
    @focus="explain"
    @blur="quiet"
    ><slot /><span v-if="reason" v-show="false" :id="reasonId">{{ reason }}</span></a
  >
  <RouterLink v-else-if="to" :to="to"><slot /></RouterLink>
  <a v-else-if="href" :href="href"><slot /></a>
  <button
    v-else
    ref="root"
    :type="type"
    :disabled="blocked && !soft"
    v-bind="attributes"
    @click="guard"
    @mouseenter="explain"
    @mouseleave="quiet"
    @focus="explain"
    @blur="quiet"
  >
    <slot /><span v-if="reason" v-show="false" :id="reasonId">{{ reason }}</span>
  </button>
</template>
