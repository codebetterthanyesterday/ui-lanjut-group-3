<script setup>
import AppIcon from '@/components/AppIcon.vue'
import { useToast } from '@/composables/useToast'

// Wadah semua toast; cukup dipasang sekali di App.vue.
const { toasts, runAction } = useToast()
</script>

<template>
  <div class="toasts" aria-live="polite">
    <TransitionGroup name="toast">
      <div v-for="t in toasts" :key="t.id" class="toast" :class="{ bad: t.bad }" role="status">
        <span class="ti">
          <AppIcon :name="t.bad ? 'alert' : 'check'" :size="15" :stroke-width="3" />
        </span>
        <span class="tx">{{ t.text }}</span>
        <button v-if="t.action" type="button" class="act" @click="runAction(t)">
          {{ t.action.label }}
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toasts {
  position: fixed;
  z-index: var(--z-toast);
  left: 50%;
  translate: -50% 0;
  top: calc(env(safe-area-inset-top, 0px) + 14px);
  display: grid;
  gap: 8px;
  width: min(420px, calc(100% - 24px));
  pointer-events: none;
}

.toast {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 12px 16px 12px 12px;
  border-radius: var(--radius-pill);
  background: var(--palette-dark);
  color: var(--palette-paper);
  font-weight: 700;
  font-size: 15px;
  box-shadow: var(--shadow-toast);
  width: fit-content;
  justify-self: center;
  pointer-events: auto;
}

.ti {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--palette-lime);
  color: var(--palette-dark);
  flex: none;
}

.toast.bad .ti {
  background: var(--color-toast-bad);
}

/* Tambahan dari backlog (tidak ada di prototype): tombol aksi seperti "Urungkan" */
.act {
  margin-left: 6px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--palette-lime);
  font-weight: var(--weight-bold);
  cursor: pointer;
  white-space: nowrap;
}

.act:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.toast-enter-active,
.toast-leave-active {
  transition: all var(--duration-slow) var(--ease-spring);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-20px) scale(0.9);
}
</style>
