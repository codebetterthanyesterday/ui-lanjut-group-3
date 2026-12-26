<script setup>
/** Isi RichTextEditor. Dimuat terpisah karena membawa Tiptap; pakai lewat RichTextEditor. */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch } from 'vue'
import { Editor, EditorContent } from '@tiptap/vue-3'
import '@/assets/rich-text.css'
import AppButton from '@/components/AppButton.vue'
import { createExtensions, mapPastedHeadings, normalizeLink, toMarkdown } from './markdown'
import { editorProps } from './props'
import { isThin, thinDocument, thinExtensions, toThinText, toggleThin } from './thin'

const props = defineProps(editorProps)
const emit = defineEmits(['update:modelValue'])

const full = props.mode === 'full'
const thin = props.mode === 'thin'
const write = thin ? toThinText : toMarkdown
const autoId = useId()
const areaId = computed(() => props.id || `rich-text-${autoId}`)

// Ikon toolbar ditulis di sini, bukan di AppIcon, supaya tidak ikut terunduh di halaman publik.
const MARKDOWN_TOOLS = [
  {
    name: 'h2',
    label: 'Judul',
    text: 'H2',
    full: true,
    active: ['heading', { level: 2 }],
    run: (c) => c.toggleHeading({ level: 2 }),
  },
  {
    name: 'h3',
    label: 'Subjudul',
    text: 'H3',
    full: true,
    active: ['heading', { level: 3 }],
    run: (c) => c.toggleHeading({ level: 3 }),
  },
  {
    name: 'bold',
    label: 'Tebal',
    icon: 'M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z',
    active: ['bold'],
    run: (c) => c.toggleBold(),
  },
  {
    name: 'italic',
    label: 'Miring',
    icon: 'M10 5h8M6 19h8M14 5l-4 14',
    active: ['italic'],
    run: (c) => c.toggleItalic(),
  },
  {
    name: 'link',
    label: 'Tautan',
    icon: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
    active: ['link'],
  },
  {
    name: 'bulletList',
    label: 'Daftar',
    icon: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
    active: ['bulletList'],
    run: (c) => c.toggleBulletList(),
  },
  {
    name: 'orderedList',
    label: 'Daftar bernomor',
    icon: 'M10 6h10M10 12h10M10 18h10M4 4.5 5.5 4v5M4 14.5c0-2 3-2 3 0 0 1.2-3 2-3 4h3',
    active: ['orderedList'],
    run: (c) => c.toggleOrderedList(),
  },
  {
    name: 'blockquote',
    label: 'Kutipan',
    icon: 'M5 5v14M10 8h10M10 12h10M10 16h6',
    full: true,
    active: ['blockquote'],
    run: (c) => c.toggleBlockquote(),
  },
  {
    name: 'code',
    label: 'Kode sebaris',
    icon: 'M8 7l-5 5 5 5M16 7l5 5-5 5',
    full: true,
    active: ['code'],
    run: (c) => c.toggleCode(),
  },
  {
    name: 'codeBlock',
    label: 'Blok kode',
    icon: 'M4 4h16v16H4zM10 9l-3 3 3 3M14 9l3 3-3 3',
    full: true,
    active: ['codeBlock'],
    run: (c) => c.toggleCodeBlock(),
  },
  {
    name: 'hr',
    label: 'Garis pemisah',
    icon: 'M3 12h18',
    full: true,
    run: (c) => c.setHorizontalRule(),
  },
  {
    name: 'undo',
    label: 'Urungkan',
    icon: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
    can: (e) => e.can().undo(),
    run: (c) => c.undo(),
  },
  {
    name: 'redo',
    label: 'Ulangi',
    icon: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
    can: (e) => e.can().redo(),
    run: (c) => c.redo(),
  },
].filter((tool) => full || !tool.full)

const THIN_TOOLS = [
  {
    name: 'thin',
    label: 'Huruf tipis',
    text: 'Huruf tipis',
    active: ['thin'],
    on: isThin,
    run: toggleThin,
  },
]

const TOOLS = thin ? THIN_TOOLS : MARKDOWN_TOOLS

const editor = shallowRef(null)
const revision = ref(0)
const length = ref(0)

// `source` adalah nilai dari luar, `baseline` bentuk Markdown-nya menurut Tiptap. Selama isi
// editor sama dengan baseline, pengguna belum mengubah apa pun meski tulisannya berbeda.
let source = ''
let baseline = ''
let current = ''
let sent = null

const count = (text) => [...text].length

function areaProps() {
  const labelledBy = !props.label && props.id ? `${props.id}-label` : undefined
  return {
    attributes: Object.fromEntries(
      Object.entries({
        id: areaId.value,
        class: 'rich-text area',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': props.label,
        'aria-labelledby': labelledBy,
        'aria-invalid': String(props.invalid),
        'aria-describedby': props.describedBy,
        'aria-disabled': props.disabled ? 'true' : '',
        'aria-placeholder': props.placeholder,
      }).filter(([, value]) => value),
    ),
    transformPastedHTML: mapPastedHeadings,
  }
}

/** EditorContent masih memakai editor lama sampai tick berikutnya. */
function discard() {
  const old = editor.value
  if (old) nextTick(() => old.destroy())
}

/** Editor dibuat ulang tiap nilai diganti dari luar, supaya Urungkan tidak kembali ke isi lama. */
function load(value) {
  discard()
  source = value
  const next = new Editor({
    extensions: thin ? thinExtensions() : createExtensions(full),
    editable: !props.disabled,
    editorProps: areaProps(),
    onUpdate: changed,
    onTransaction: () => revision.value++,
  })
  next
    .chain()
    .setMeta('addToHistory', false)
    .setContent(thin ? thinDocument(value) : value, {
      contentType: thin ? 'json' : 'markdown',
      emitUpdate: false,
    })
    .setTextSelection(0)
    .run()
  baseline = current = write(next)
  length.value = count(value)
  sent = value
  linkOpen.value = false
  editor.value = next
}

function changed({ editor: instance }) {
  const markdown = write(instance)
  if (markdown === current) return
  current = markdown
  sent = markdown === baseline ? source : markdown
  length.value = count(sent)
  emit('update:modelValue', sent)
}

const isActive = (tool) =>
  revision.value >= 0 &&
  Boolean(tool.on ? tool.on(editor.value) : tool.active && editor.value?.isActive(...tool.active))
const isDisabled = (tool) =>
  revision.value >= 0 && (props.disabled || Boolean(tool.can && !tool.can(editor.value)))
const isEmpty = computed(() => {
  const doc = revision.value >= 0 && editor.value?.state.doc
  return (
    doc &&
    doc.childCount === 1 &&
    doc.firstChild.type.name === 'paragraph' &&
    !doc.firstChild.childCount
  )
})

function use(tool) {
  if (isDisabled(tool)) return
  if (tool.name === 'link') toggleLink()
  else tool.run(editor.value.chain().focus(), editor.value).run()
}

/** Isi kerangka sebagai satu perubahan biasa, jadi bisa dibatalkan dengan Urungkan. */
function insertOutline() {
  const content = props.outline.flatMap((text) => [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text }] },
    { type: 'paragraph' },
  ])
  const firstLine = props.outline[0].length + 3
  editor.value
    .chain()
    .insertContentAt({ from: 0, to: editor.value.state.doc.content.size }, content)
    .setTextSelection(firstLine)
    .run()
  // Fokus sesudah isinya terpasang. Di Android, fokus di rantai yang sama membuat huruf pertama
  // masuk ke judul, bukan ke paragraf di bawahnya.
  editor.value.view.focus()
}

/* ---------- Toolbar: satu perhentian Tab, panah untuk berpindah ---------- */
const toolbar = ref(null)
const focused = ref(0)

function moveFocus(event) {
  const last = TOOLS.length - 1
  const next = {
    ArrowRight: focused.value === last ? 0 : focused.value + 1,
    ArrowLeft: focused.value === 0 ? last : focused.value - 1,
    Home: 0,
    End: last,
  }[event.key]
  if (next === undefined) return
  event.preventDefault()
  focused.value = next
  toolbar.value.children[next].focus()
}

/* ---------- Isian tautan ---------- */
const linkOpen = ref(false)
const linkUrl = ref('')
const linkError = ref('')
const linkInput = ref(null)
const linkId = `rich-link-${autoId}`

async function toggleLink() {
  if (linkOpen.value) return closeLink()
  linkUrl.value = editor.value.getAttributes('link').href ?? ''
  linkError.value = ''
  linkOpen.value = true
  await nextTick()
  linkInput.value?.focus()
}

function closeLink() {
  linkOpen.value = false
  editor.value.commands.focus()
}

function applyLink() {
  const href = normalizeLink(linkUrl.value)
  if (!href) {
    linkError.value = 'Masukkan alamat web atau email yang lengkap, mis. https://contoh.com.'
    linkInput.value.focus()
    return
  }
  const chain = editor.value.chain().focus().extendMarkRange('link')
  if (editor.value.state.selection.empty && !editor.value.isActive('link')) {
    const text = linkUrl.value.trim()
    chain.insertContent({ type: 'text', text, marks: [{ type: 'link', attrs: { href } }] })
  } else {
    chain.setLink({ href })
  }
  chain.run()
  linkOpen.value = false
}

function removeLink() {
  editor.value.chain().focus().extendMarkRange('link').unsetLink().run()
  linkOpen.value = false
}

/* ---------- Siklus hidup ---------- */
load(props.modelValue ?? '')

watch(
  () => props.modelValue ?? '',
  (value) => {
    if (value !== sent) load(value)
  },
)
watch(
  () => [
    props.id,
    props.label,
    props.invalid,
    props.describedBy,
    props.placeholder,
    props.disabled,
  ],
  () => {
    editor.value.setEditable(!props.disabled, false)
    editor.value.setOptions({ editorProps: areaProps() })
    if (props.disabled) linkOpen.value = false
  },
)

// <label for> bawaan browser hanya memfokuskan input, bukan area contenteditable.
let label = null
const focusArea = () => editor.value?.view.focus()
onMounted(() => {
  label = props.id ? document.getElementById(`${props.id}-label`) : null
  label?.addEventListener('click', focusArea)
})
onBeforeUnmount(() => {
  label?.removeEventListener('click', focusArea)
  discard()
})
</script>

<template>
  <div class="editor-box" :class="{ invalid, disabled, compact: !full, 'one-line': thin }">
    <div
      ref="toolbar"
      class="toolbar"
      role="toolbar"
      aria-label="Format teks"
      :aria-controls="areaId"
      @keydown="moveFocus"
    >
      <button
        v-for="(tool, i) in TOOLS"
        :key="tool.name"
        type="button"
        :class="{ on: isActive(tool), wide: thin }"
        :title="tool.label"
        :aria-label="tool.label"
        :aria-pressed="tool.active ? isActive(tool) : undefined"
        :aria-disabled="isDisabled(tool) || undefined"
        :aria-expanded="tool.name === 'link' ? linkOpen : undefined"
        :tabindex="i === focused ? 0 : -1"
        @focus="focused = i"
        @mousedown.prevent
        @click="use(tool)"
      >
        <span v-if="tool.text" aria-hidden="true">{{ tool.text }}</span>
        <svg v-else viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path :d="tool.icon" />
        </svg>
      </button>
    </div>

    <div v-if="linkOpen" class="link-row" @keydown.esc.stop.prevent="closeLink">
      <label :for="linkId">Alamat tautan</label>
      <input
        :id="linkId"
        ref="linkInput"
        v-model="linkUrl"
        type="text"
        inputmode="url"
        autocomplete="off"
        placeholder="https://"
        :aria-invalid="Boolean(linkError)"
        :aria-describedby="linkError ? `${linkId}-error` : undefined"
        @keydown.enter.prevent="applyLink"
      />
      <div class="link-acts">
        <AppButton size="sm" @click="applyLink">Terapkan</AppButton>
        <AppButton
          v-if="isActive({ active: ['link'] })"
          size="sm"
          variant="soft"
          @click="removeLink"
        >
          Hapus tautan
        </AppButton>
        <AppButton size="sm" variant="ghost" @click="closeLink">Batal</AppButton>
      </div>
      <p v-if="linkError" :id="`${linkId}-error`" class="link-error" role="alert">
        {{ linkError }}
      </p>
    </div>

    <div class="body">
      <p v-if="placeholder && isEmpty" class="hint" aria-hidden="true">{{ placeholder }}</p>
      <EditorContent :editor="editor" />
      <AppButton
        v-if="full && outline.length && isEmpty && !disabled"
        class="outline"
        size="sm"
        variant="soft"
        @click="insertOutline"
      >
        Pakai kerangka
      </AppButton>
    </div>

    <p v-if="maxLength" class="count" :class="{ over: length > maxLength }">
      {{ length.toLocaleString('id-ID') }} / {{ maxLength.toLocaleString('id-ID') }} karakter
      <span class="sr-only" role="status">{{
        length > maxLength ? 'Isi melebihi batas karakter.' : ''
      }}</span>
    </p>
  </div>
</template>

<style scoped>
.editor-box {
  min-width: 0;
  border: 1px solid var(--color-line-strong);
  border-radius: var(--radius-md);
  background: var(--panel-field);
}

.editor-box:has(.area:focus) {
  outline: 2px solid var(--color-ink);
  outline-offset: -1px;
}

.editor-box.invalid {
  border-color: var(--color-danger);
}

.editor-box.disabled {
  background: var(--disabled-bg);
}

.editor-box.disabled :deep(.area) {
  color: var(--disabled-ink);
  cursor: not-allowed;
}

.toolbar {
  display: flex;
  gap: 2px;
  padding: 4px;
  border-bottom: 1px solid var(--color-line);
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}

.toolbar button {
  display: grid;
  flex: none;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: none;
  color: var(--color-muted);
  font-size: var(--text-sm);
  font-weight: var(--weight-bold);
  cursor: pointer;
  transition: background var(--duration-fast);
}

.toolbar button:hover {
  background: var(--panel-hover);
  color: var(--color-ink);
}

.toolbar button.on {
  background: var(--panel-soft);
  color: var(--color-ink);
}

.toolbar button:focus-visible {
  outline-offset: -2px;
  border-radius: var(--radius-md);
}

.toolbar button[aria-disabled] {
  background: none;
  color: var(--disabled-icon);
  cursor: not-allowed;
}

.toolbar button.wide {
  width: auto;
  padding-inline: 14px;
}

.toolbar svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.link-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3);
  border-bottom: 1px solid var(--color-line);
}

/* Label di dalam FormField mewarisi gaya label kolom, jadi ditulis lebih spesifik. */
.link-row > label {
  flex: 1 0 100%;
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}

.link-row > input {
  flex: 1 1 200px;
  min-width: 0;
  min-height: 44px;
  padding: 8px 14px;
  border: 1px solid var(--color-line-strong);
  border-radius: var(--radius-md);
  background: var(--color-surface);
}

.link-row > input[aria-invalid='true'] {
  border-color: var(--color-danger);
}

.link-acts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1);
}

.link-error {
  flex: 1 0 100%;
  color: var(--color-danger);
  font-size: var(--text-sm);
}

.body {
  position: relative;
}

.hint {
  position: absolute;
  inset: 0 0 auto;
  padding: var(--space-3) var(--space-4);
  color: var(--color-muted);
  line-height: 1.65;
  pointer-events: none;
}

.body :deep(.area) {
  min-height: 180px;
  max-height: 60vh;
  padding: var(--space-3) var(--space-4);
  overflow-y: auto;
  outline: none;
  white-space: pre-wrap;
}

.compact :deep(.area) {
  min-height: 110px;
}

/* Beda tebalnya sama dengan di situs, supaya kata tipis mudah dikenali. */
.one-line :deep(.area) {
  font-weight: 700;
}

.one-line :deep(.thin) {
  color: var(--color-muted);
}

.outline {
  position: absolute;
  bottom: var(--space-3);
  left: var(--space-4);
}

.count {
  padding: 0 var(--space-4) var(--space-2);
  color: var(--color-muted);
  font-size: var(--text-xs);
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.count.over {
  color: var(--color-danger);
  font-weight: 700;
}
</style>
