<script setup>
/**
 * Editor teks berformat dengan `v-model` berisi Markdown (E14-02). Dipasang di slot FormField:
 *
 *   <FormField v-slot="{ id, invalid, describedBy }" label="Cerita proyek">
 *     <RichTextEditor :id="id" v-model="form.body" :invalid="invalid" :described-by="describedBy" />
 *   </FormField>
 *
 * Tiptap baru diunduh saat editor tampil, jadi halaman publik tidak ikut memuatnya.
 */
import { defineAsyncComponent } from 'vue'
import EditorSkeleton from './rich-text/EditorSkeleton.vue'
import PlainMarkdown from './rich-text/PlainMarkdown.vue'
import { editorProps } from './rich-text/props'

defineProps(editorProps)
defineEmits(['update:modelValue'])

const EditorCore = defineAsyncComponent({
  loader: () => import('./rich-text/EditorCore.vue').catch(() => PlainMarkdown),
  loadingComponent: EditorSkeleton,
  delay: 0,
})
</script>

<template>
  <EditorCore v-bind="$props" @update:model-value="$emit('update:modelValue', $event)" />
</template>
