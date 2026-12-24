import { hasContent } from '@/utils/richText'

/** Keadaan proyek dari sudut pandang timnya, gabungan status terbit dan tinjauan. */
export function projectState(project) {
  if (project.my_status === 'invited') return 'invited'
  if (project.is_next_lead) return 'offered'
  if (project.review?.status === 'pending') return 'review'
  if (isReturned(project)) return 'returned'
  if (project.status === 'published' && project.has_changes) return 'changed'
  return project.status
}

/** Catatan admin masih berlaku selama ada isi yang perlu diperbaiki. */
export function isReturned(project) {
  if (project.review?.status !== 'returned') return false
  return project.status !== 'published' || project.has_changes || project.review.kind === 'archive'
}

/** Isian yang wajib ada sebelum proyek bisa diajukan, sama dengan pemeriksaan di server. */
export function missingFields(form) {
  return [
    ['title', 'Judul'],
    ['summary', 'Ringkasan'],
    ['category_id', 'Kategori'],
    ['year', 'Tahun'],
    ['body', 'Cerita proyek'],
    ['contribution', 'Kontribusi saya'],
  ]
    .filter(([key]) => (key === 'body' ? !hasContent(form.body) : !String(form[key] ?? '').trim()))
    .map(([, label]) => label)
}
