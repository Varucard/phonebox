// The Task board widget: the Trello cards from /api/trello (the demo makes up four: one overdue on Work, one due today
// on Work, one next week on Home, one without a due date on Home), the boards a widget lists, the cards without a due
// date, and a tap that asks the agent to open a card on the PC by its id.
const { test, expect } = require('@playwright/test');

const config = (options = {}, display = { language: 'en' }) => ({
  night: { enabled: false }, rules: [], shortcuts: [], display, trello: { enabled: true },
  pages: [{ id: 'one', title: 'One', widgets: [{ id: 'tb', type: 'trello', x: 0, y: 0, w: 6, h: 5, options }] }],
});

async function open(page, cfg) {
  await page.goto('/panel/');
  await page.evaluate((c) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify(c));
  }, cfg);
  await page.reload();
}

test('the cards come soonest first, the overdue one marked and counted in the title', async ({ page }) => {
  await open(page, config());
  const rows = page.locator('.w-trello .tb-row');
  await expect(rows).toHaveCount(4);
  await expect(rows.locator('.tb-name')).toHaveText(['Send the invoice', 'Review the release notes', 'Book the dentist', 'Plan the garden']);
  await expect(rows.nth(0)).toHaveClass(/tb-overdue/);
  await expect(rows.nth(1)).toHaveClass(/tb-today/);
  await expect(rows.nth(0).locator('.tb-where')).toHaveText('Work · Doing');
  await expect(page.locator('.w-trello .w-sub')).toHaveText('1 overdue');
});

test('a widget shows only the boards it lists, and can leave out the cards without a due date', async ({ page }) => {
  await open(page, config({ boards: 'home', noDue: false }));
  await expect(page.locator('.w-trello .tb-name')).toHaveText(['Book the dentist']);
});

test('a tap asks the agent to open that card on the PC, by its id only', async ({ page }) => {
  await open(page, config({ open: true }));
  // the demo answers inside the page, so the call is recorded there
  await page.evaluate(() => {
    const real = window.fetch;
    window.__opened = [];
    window.fetch = (url, init) => {
      if (String(url).includes('/trello/open')) window.__opened.push({ query: new URL(String(url), location.href).search, method: init?.method });
      return real(url, init);
    };
  });
  await page.locator('.w-trello button.tb-row').first().click();
  await expect.poll(() => page.evaluate(() => window.__opened)).toEqual([{ query: '?id=' + 'a'.repeat(24), method: 'POST' }]);
  await expect(page.locator('#toast')).toContainText('Opening on the PC');
});

test('without "Open cards on the PC" the cards are not buttons', async ({ page }) => {
  await open(page, config());
  await expect(page.locator('.w-trello .tb-row')).toHaveCount(4);
  await expect(page.locator('.w-trello button.tb-row')).toHaveCount(0);
});

test('it speaks the panel language', async ({ page }) => {
  await open(page, config({}, { language: 'es' }));
  await expect(page.locator('.w-trello .w-title')).toContainText('Tablero de tareas');
  await expect(page.locator('.w-trello .w-sub')).toHaveText('1 vencidas');
});
