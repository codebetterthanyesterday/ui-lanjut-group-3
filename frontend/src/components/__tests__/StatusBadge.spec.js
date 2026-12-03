import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import StatusBadge from '../StatusBadge.vue'

const badge = (kind, status) => mount(StatusBadge, { props: { kind, status } })

describe('StatusBadge', () => {
  it.each([
    ['message', 'sent', 'Baru', 'lime'],
    ['message', 'read', 'Dibaca', 'blue'],
    ['message', 'replied', 'Dibalas', 'sage'],
    ['project', 'published', 'Terbit', 'sage'],
    ['project', 'draft', 'Draf', 'line'],
    ['project', 'archived', 'Arsip', 'blue'],
  ])('%s/%s -> "%s" berwarna %s', (kind, status, label, tone) => {
    const wrapper = badge(kind, status)
    expect(wrapper.text()).toBe(label)
    expect(wrapper.classes()).toContain(tone)
  })

  it('status anggota memakai titik hijau/kuning', () => {
    expect(badge('member', true).text()).toBe('Tersedia')
    expect(badge('member', false).find('.dot.off').exists()).toBe(true)
  })

  it('status tak dikenal tampil apa adanya', () => {
    expect(badge('message', 'spam').text()).toBe('spam')
  })
})
