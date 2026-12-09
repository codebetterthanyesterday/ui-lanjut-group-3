// Peta jenis isian skema -> komponen editor. CmsField memilih komponennya lewat <component :is>.
// Setelah ImageUploader (E4-04) merged, cukup ganti baris `image` dengan ImageUploader:
// kontrak v-model { url, alt } sudah sama.
import ImageUrlField from './ImageUrlField.vue'
import ListField from './ListField.vue'
import MembersField from './MembersField.vue'
import NavField from './NavField.vue'
import NumberField from './NumberField.vue'
import SelectField from './SelectField.vue'
import TagsField from './TagsField.vue'
import TextField from './TextField.vue'
import TextareaField from './TextareaField.vue'

export const FIELD_COMPONENTS = {
  text: TextField,
  email: TextField,
  url: TextField,
  textarea: TextareaField,
  number: NumberField,
  select: SelectField,
  tags: TagsField,
  members: MembersField,
  image: ImageUrlField,
  list: ListField,
  nav: NavField,
}

/** Jenis yang nilainya teks, sehingga punya penghitung karakter. */
export const TEXT_TYPES = ['text', 'textarea', 'email', 'url']
