import { expect, test, type Page } from '@playwright/test';

const PASSWORD = process.env.DEMO_PASSWORD ?? '';
const ADMIN = 'admin@example.test';

/** The marker of a report on the map. */
const marker = (page: Page, text: string) => page.locator(`.leaflet-marker-icon[aria-label*="${text}"]`);

test('a report becomes public only after an administrator approves it', async ({ browser }) => {
  test.skip(!PASSWORD, 'Set DEMO_PASSWORD, the password of the demo accounts');
  const text = `Ice at the bus stop ${Date.now()}`;
  const open = async (path = '/') => {
    const page = await (await browser.newContext()).newPage(); // a new context is another person
    await page.goto(path);
    return page;
  };

  // A visitor wants to report, so an account is needed first.
  const citizen = await open();
  await citizen.getByRole('button', { name: 'Report a hazard' }).click();
  await citizen.getByRole('tab', { name: 'Create account' }).click();
  await citizen.getByRole('textbox', { name: 'Email' }).fill(`citizen-${Date.now()}@example.test`);
  await citizen.getByRole('textbox', { name: 'Password' }).fill('three-red-trams');
  await citizen.getByRole('checkbox').check();
  await citizen.getByRole('button', { name: 'Create account' }).click();

  // An empty report is not sent.
  await citizen.getByRole('button', { name: 'Send report' }).click();
  await expect(citizen.getByText('Choose a point on the map.')).toBeVisible();
  await expect(citizen.getByText('Write what happened.')).toBeVisible();

  await citizen.mouse.click(900, 300);
  await citizen.getByRole('textbox', { name: 'Description' }).fill(text);
  await citizen.getByRole('button', { name: 'Send report' }).click();
  await expect(marker(citizen, text)).toContainText('Pending');

  // Nobody else sees it.
  const visitor = await open();
  await visitor.getByRole('tab', { name: 'Hazards' }).click();
  await expect(visitor.getByText('Hazards on the map')).toBeVisible();
  await expect(visitor.getByText(text)).toHaveCount(0);
  await expect(marker(visitor, text)).toHaveCount(0);

  // The administrator approves it as a high risk.
  const admin = await open('/moderation');
  await admin.getByRole('textbox', { name: 'Email' }).fill(ADMIN);
  await admin.getByRole('textbox', { name: 'Password' }).fill(PASSWORD);
  await admin.getByRole('button', { name: 'Sign in' }).click();
  const card = admin.getByRole('article').filter({ hasText: text });
  const head = card.locator('.card-head');
  if ((await head.getAttribute('aria-expanded')) === 'false') await head.click();
  await card.getByRole('button', { name: 'High' }).click();
  await card.getByRole('button', { name: `Approve: ${text}` }).click();
  await expect(card).toHaveCount(0);

  // FR-09 and FR-10: both see the decision within 5 seconds, without reloading the page.
  await expect(marker(visitor, text)).toBeVisible({ timeout: 5_000 });
  await expect(visitor.getByRole('article').filter({ hasText: text })).toContainText('High');
  await expect(citizen.getByRole('article').filter({ hasText: text })).toContainText('Approved', { timeout: 5_000 });

  // The administrator takes it off the map again.
  await admin.getByRole('button', { name: `Withdraw: ${text}` }).click();
  await expect(marker(visitor, text)).toHaveCount(0, { timeout: 5_000 });
});
