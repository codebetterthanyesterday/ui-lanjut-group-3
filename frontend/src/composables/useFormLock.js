import { computed, inject, provide } from 'vue'

const FORM_LOCK = Symbol('form-lock')

/** Status terkunci dari FormLock terdekat dan semua induknya. */
export function useFormLock() {
  return inject(
    FORM_LOCK,
    computed(() => false),
  )
}

export function provideFormLock(locked) {
  const parent = useFormLock()
  provide(
    FORM_LOCK,
    computed(() => locked.value || parent.value),
  )
}
