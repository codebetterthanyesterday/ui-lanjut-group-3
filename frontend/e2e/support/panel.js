/** Langkah bersama untuk panel Admin dan Anggota. */

/** Buka bagian editor (CollapseSection) bila masih tertutup. */
export async function openSection(page, title) {
  const button = page.locator('.collapse h2 button', {
    has: page.locator('.collapse-title', { hasText: new RegExp(`^${title}$`) }),
  })
  if ((await button.getAttribute('aria-expanded')) === 'false') await button.click()
}

/** Buka menu titik tiga lalu pilih satu aksinya. */
export async function menuAction(page, menu, action) {
  await page.getByRole('button', { name: menu, exact: true }).click()
  await page.locator('.action-menu:popover-open').getByRole('button', { name: action }).click()
}
