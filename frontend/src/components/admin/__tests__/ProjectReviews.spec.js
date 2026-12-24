import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { ApiError, apiFetch } from '@/composables/useApi'
import ProjectReviews from '../ProjectReviews.vue'

vi.mock('@/composables/useApi', async (original) => ({ ...(await original()), apiFetch: vi.fn() }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }))
enableAutoUnmount(afterEach)

const review = {
  id: 1,
  kind: 'publish',
  project: { id: 7, title: 'Pantau', status: 'published', version: 3, draft_version: 2 },
  lead: { name: 'Dina' },
  conflict: true,
  before: { category_id: 1 },
  content: { category_id: 2 },
  images: {},
  categories: { 1: 'Web App', 2: 'Mobile' },
}

async function render(...answers) {
  apiFetch.mockReset()
  answers.forEach((a) =>
    a instanceof Error ? apiFetch.mockRejectedValueOnce(a) : apiFetch.mockResolvedValueOnce(a),
  )
  const wrapper = mount(ProjectReviews, { global: { stubs: { teleport: true } } })
  await flushPromises()
  return wrapper
}
const press = async (wrapper, text) => {
  await wrapper
    .findAll('button')
    .find((b) => b.text() === text)
    .trigger('click')
  await flushPromises()
}

describe('ProjectReviews', () => {
  it('tidak tampil saat antrean kosong', async () => {
    expect((await render({ data: [] })).find('section').exists()).toBe(false)
  })

  it('tautan dari editor langsung membuka pengajuannya', async () => {
    apiFetch.mockReset().mockResolvedValueOnce({ data: [review] })
    const wrapper = mount(ProjectReviews, {
      props: { projectId: 7 },
      global: { stubs: { teleport: true } },
    })
    await flushPromises()
    expect(wrapper.find('.before').exists()).toBe(true)
  })

  it('membandingkan perubahan lalu menyetujui walau versi terbit bergeser', async () => {
    const wrapper = await render({ data: [review] }, null, { data: [] })
    await wrapper.find('button.line').trigger('click')
    expect(wrapper.find('.before').text()).toContain('Web App')
    expect(wrapper.find('.after').text()).toContain('Mobile')
    await press(wrapper, 'Setujui')
    expect(apiFetch.mock.calls[1]).toEqual([
      '/admin/projects/7/review',
      {
        method: 'POST',
        body: { action: 'approve', note: null, version: 3, draft_version: 2, rebase: true },
      },
    ])
    expect(wrapper.emitted('decided')).toHaveLength(1)
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('mewajibkan catatan saat mengembalikan dan menampilkan penolakan server', async () => {
    const wrapper = await render(
      { data: [review] },
      new ApiError(422, 'x', { summary: 'Ringkasan wajib diisi.' }),
    )
    await wrapper.find('button.line').trigger('click')
    await press(wrapper, 'Kembalikan')
    expect(apiFetch).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('Tulis apa yang perlu diperbaiki.')
    await press(wrapper, 'Setujui')
    expect(wrapper.text()).toContain('Ringkasan wajib diisi.')
  })

  it('menampilkan cerita berformat, dan Markdown-nya bila tampilannya sama', async () => {
    const story = (before, content) => ({ ...review, before, content })
    const wrapper = await render({
      data: [
        story(
          { body: 'Lama', body_html: '<p>Lama</p>' },
          { body: '**A**', body_html: '<p><b>A</b></p>' },
        ),
        story({ body: '* a', body_html: '<ul></ul>' }, { body: '- a', body_html: '<ul></ul>' }),
      ],
    })
    const [first, second] = wrapper.findAll('button.line')
    await first.trigger('click')
    expect(wrapper.find('.after .rich-text b').text()).toBe('A')
    expect(wrapper.text()).not.toContain('**')
    await second.trigger('click')
    expect(wrapper.find('dt').text()).toContain('Tampilannya sama')
    expect(wrapper.find('.before').text()).toContain('* a')
    expect(wrapper.find('.after').text()).toContain('- a')
  })
})
