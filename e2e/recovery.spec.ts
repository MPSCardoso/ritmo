import { test, expect, type Page } from '@playwright/test'

const at = (page: Page, minutes: number) =>
  page.clock.setFixedTime(new Date(Date.UTC(2026, 11, 23, 12, minutes)))
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test.use({ hasTouch: true })
test.beforeEach(async ({ page }) => {
  await at(page, 0)
  await page.goto('./')
  await button(page, 'Iniciar').tap()
  await expect(button(page, 'Pausar')).toBeVisible()
  await at(page, 25)
})

test('recupera a conexão encerrada pelo navegador e registra os toques', async ({ page }) => {
  // Simula a conexão que foi invalidada enquanto o PWA estava suspenso.
  await page.evaluate(() => {
    const transaction = IDBDatabase.prototype.transaction
    IDBDatabase.prototype.transaction = function (...args) {
      IDBDatabase.prototype.transaction = transaction
      this.close()
      return transaction.apply(this, args)
    }
  })
  await button(page, 'Pausar').tap()
  await expect(button(page, 'Retomar')).toBeVisible({ timeout: 2500 })
  await at(page, 35)
  await button(page, 'Retomar').tap()
  await expect(button(page, 'Pausar')).toBeVisible()
  await at(page, 70)
  await button(page, 'Finalizar').tap()
  await expect(page.locator('.session')).toContainText('01:00:00')
  await page.reload()
  await expect(page.locator('.session')).toContainText('01:00:00')
})

// Uma leitura aberta em outra janela do mesmo site impede o commit do PWA.
// A conexão só é liberada ao fechar a outra janela.
async function holdReader(page: Page) {
  const other = await page.context().newPage()
  await other.goto('./')
  await expect(button(other, 'Pausar')).toBeVisible()
  await other.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('ritmo-estudos')
        req.onerror = () => reject(req.error)
        req.onsuccess = () => {
          const tx = req.result.transaction('local')
          const store = tx.objectStore('local')
          const read = () => {
            store.get('waiting').onsuccess = read
          }
          read()
          resolve()
        }
      }),
  )
  await page.bringToFront()
  return other
}

test('interrompe no instante do toque mesmo com a escrita bloqueada por outra janela', async ({
  page,
}) => {
  const other = await holdReader(page)
  try {
    await button(page, 'Pausar').tap()
    await expect(button(page, 'Retomar')).toBeVisible({ timeout: 1500 })
    await at(page, 35)
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(page.getByRole('timer')).toHaveAttribute('aria-label', '00:25:00')
    await button(page, 'Retomar').tap()
    await expect(button(page, 'Pausar')).toBeVisible()
    await at(page, 70)
    await button(page, 'Finalizar').tap()
    await expect(page.locator('.session')).toContainText('01:00:00', { timeout: 1500 })
  } finally {
    await other.close()
  }
  await page.reload()
  await expect(page.locator('.session')).toHaveCount(1)
  await expect(page.locator('.session')).toContainText('01:00:00')
})

test('fecha o PWA durante a escrita e recupera a finalização offline sem duplicar', async ({
  page,
  context,
}) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  const other = await holdReader(page)
  await context.setOffline(true)
  await button(page, 'Finalizar').tap()
  await expect(page.locator('.session')).toContainText('00:25:00')
  expect(
    await page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('ritmo:timer:'))),
  ).toBeTruthy()
  const reopened = await context.newPage()
  await page.close()
  await other.close()
  await at(reopened, 65)
  await reopened.goto('./')
  await expect(reopened.locator('.session')).toContainText('00:25:00')
  expect(
    await reopened.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('ritmo:timer:'))),
  ).toBeFalsy()
  await reopened.reload()
  await expect(reopened.locator('.session')).toHaveCount(1)
  await expect(button(reopened, 'Iniciar')).toBeVisible()
})

test('troca de app sem iniciar leitura oculta e mantém controles sem localStorage', async ({ page }) => {
  const reads = await page.evaluate(async () => {
    let count = 0
    const transaction = IDBDatabase.prototype.transaction
    IDBDatabase.prototype.transaction = function (...args) {
      count++
      return transaction.apply(this, args)
    }
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    await new Promise((resolve) => setTimeout(resolve, 120))
    const hiddenReads = count
    Reflect.deleteProperty(document, 'visibilityState')
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Bloqueado', 'SecurityError')
      },
    })
    document.dispatchEvent(new Event('resume'))
    document.dispatchEvent(new Event('visibilitychange'))
    return hiddenReads
  })
  expect(reads).toBe(0)
  await button(page, 'Pausar').tap()
  await expect(button(page, 'Retomar')).toBeVisible()
  await at(page, 45)
  await button(page, 'Finalizar').tap()
  await expect(page.locator('.session')).toContainText('00:25:00')
})
