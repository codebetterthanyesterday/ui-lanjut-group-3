// Peta jenis isian skema -> komponen editor. CmsField memilih komponennya lewat <component :is>.
// Isian gambar memakai ImageUploader (E4-04) lewat ImageField, kontrak konten tetap { url, alt }.
import ImageField from './ImageField.vue'
import ListField from './ListField.vue'
import MembersField from './MembersField.vue'
import NavField from './NavField.vue'
import NumberField from './NumberField.vue'
import SelectField from './SelectField.vue'
import TagsField from './TagsField.vue'
import TextField from './TextField.vue'
import TextareaField from './TextareaField.vue'
import ThinField from './ThinField.vue'

export const FIELD_COMPONENTS = {
  text: TextField,
  email: TextField,
  url: TextField,
  textarea: TextareaField,
  thin: ThinField,
  number: NumberField,
  select: SelectField,
  tags: TagsField,
  members: MembersField,
  image: ImageField,
  list: ListField,
  nav: NavField,
}

/** Jenis yang nilainya teks, sehingga punya penghitung karakter. */
export const TEXT_TYPES = ['text', 'textarea', 'thin', 'email', 'url']
