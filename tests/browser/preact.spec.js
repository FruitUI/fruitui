import { test, expect } from '@playwright/test';

// The Preact components (src/preact): the Blade components' markup and behaviours, drawn by a script.
test.beforeEach(async ({ page }) => {
  await page.route('**/preact-fixture', route =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html lang="en" class="fruit-ui"><head><link rel="stylesheet" href="/src/fruitui.css"></head>
        <body><div id="root"></div><script type="module" src="/tests/browser/preact-fixture.js"></script></body></html>`,
    }),
  );
  await page.goto('/preact-fixture');
  await page.waitForFunction(() => window.fixture);
  await page.evaluate(() => window.fixture.mount());
});

test('rows are item links with the Blade markup', async ({ page }) => {
  const list = page.getByRole('list', { name: 'Conversations' });
  await expect(list).toHaveClass('f-item-list');
  await expect(list).toHaveAttribute('data-fruit-selection', 'multiple');
  const row = list.locator('li').nth(1);
  const link = row.locator('a');
  await expect(link).toHaveClass('f-item-row');
  await expect(link).toHaveAttribute('href', '#row-2');
  await expect(link).toHaveAttribute('data-unread', '');
  expect(await link.evaluate(element => [...element.children].map(child => child.className))).toEqual([
    'f-item-row__top',
    'f-item-row__subtitle',
    'f-item-row__preview',
  ]);
  expect(await link.locator('.f-item-row__top').evaluate(element => element.innerHTML)).toBe(
    '<span class="f-item-row__title">Bob Stone</span><span title="Waiting since" class="f-item-row__time">1h</span><span class="f-item-row__unread" aria-hidden="true"></span><span class="f-sr-only">Not read</span>',
  );
  // A mark is named, so color is never the only cue.
  const marked = list.locator('li').nth(2).locator('a');
  await expect(marked).toHaveAttribute('data-fruit-mark', 'green');
  await expect(marked.locator(':scope > .f-sr-only')).toHaveText('Sales mailbox');
  await expect(list.locator('li').nth(3).locator('.f-item-row__meta')).toHaveClass('f-item-row__meta row-meta');
  const checkbox = row.locator('label.f-check > input[type="checkbox"]');
  await expect(checkbox).toHaveAttribute('role', 'checkbox');
  expect(await page.evaluate(() => window.fixture.refusals())).toEqual([
    'FruitUI Button variant must be one of: default, primary, danger, ghost.',
    'FruitUI Badge tone must be one of: neutral, accent, success, warning, danger.',
    'FruitUI ItemLink needs an href.',
    'FruitUI mark needs a markLabel naming it, such as the mailbox, so color is never the only cue.',
    'FruitUI ItemLink mark must be one of: blue, purple, pink, red, orange, yellow, green, graphite.',
    'FruitUI unread must be a boolean.',
    'FruitUI Menu placement must be one of: below, above.',
    'FruitUI MenuGroup needs a label.',
    'FruitUI message continued joins a message to the one before it from the same person; notes and generated text keep their own header.',
    'FruitUI message mine marks a sent message; use it with direction="outgoing".',
    'FruitUI message original needs a label naming it, such as label="Translated from Danish" or label="Sent in Danish".',
    'FruitUI Message status tone must be one of: neutral, warning, danger.',
    'FruitUI attachment thumbnail replaces the leading and trailing slots; put commands in the actions slot.',
    'FruitUI Alert tone must be one of: info, success, warning, danger.',
    'FruitUI Thread density must be one of: comfortable, compact.',
  ]);
});

test('a history draws messages and events with the Blade markup', async ({ page }) => {
  await page.evaluate(() => window.fixture.mountConversation());
  const message = page.locator('#first');
  await expect(message).toHaveClass('f-message f-message--stacked');
  expect(await message.evaluate(element => [...element.children].map(child => child.className))).toEqual([
    'f-message__avatar',
    'f-message__header',
    'f-message__status',
    'f-message__body',
    'f-disclosure f-disclosure--quiet f-message__original',
    'f-message__attachments',
    'f-message__footer',
    'f-message__actions',
  ]);
  await expect(message.locator('.f-message__identity')).toHaveText('Casey Customer Note To: support@example.com');
  await expect(message.locator('.f-message__headers')).toHaveClass('f-message__headers recipients');
  await expect(message.locator('time')).toHaveAttribute('datetime', '2026-12-12T10:00:00Z');
  await expect(message.locator('.f-message__status')).toHaveAttribute('data-tone', 'danger');
  await expect(message.locator('.f-message__original summary')).toHaveText('Translated from Danish');
  await expect(message.locator('.f-message__original-text')).toHaveAttribute('lang', 'da');
  await expect(message.getByRole('group', { name: 'Message actions' })).toBeVisible();
  await expect(message.locator('.f-attachment__frame > a.f-attachment')).toHaveAttribute('href', '/files/1');
  await expect(message.getByRole('group', { name: 'Attachment actions' })).toHaveCount(1);
  await expect(message.locator('.f-avatar')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('#mine')).toHaveClass('f-message f-message--outgoing f-message--mine f-message--continued');
  await expect(page.locator('#event .f-message-event__text')).toHaveText('Alex assigned to Sam');
  await expect(page.getByRole('separator', { name: 'Today' })).toHaveClass('f-divider');
  await expect(page.getByRole('status')).toContainText('Sam is writing a reply');
});

test('show more folds long content and opens it', async ({ page }) => {
  await page.evaluate(() => window.fixture.mountConversation());
  const more = page.locator('#more');
  await expect(more).toHaveAttribute('data-overflowing', '');
  const toggle = more.locator('.f-more__toggle');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toContainText('Show All');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
});

test('a history opens at its newest message and offers the way back to it', async ({ page }) => {
  await page.evaluate(() => window.fixture.mountConversation());
  const history = page.getByRole('region', { name: 'Conversation History' });
  await expect
    .poll(() => history.evaluate(element => element.scrollHeight - element.scrollTop - element.clientHeight))
    .toBeLessThan(2);
  const latest = history.getByRole('button', { name: 'Newest' });
  await expect(latest).toBeHidden();
  await history.evaluate(element => element.scrollTo({ top: 0 }));
  await expect(latest).toBeVisible();
  await latest.click();
  await expect(latest).toBeHidden();
  // Ended with the component: nothing left listening.
  await page.evaluate(() => window.fixture.unmount());
  await expect(history).toHaveCount(0);
});

test('list selection checks the rows through the application state', async ({ page }) => {
  const list = page.getByRole('list', { name: 'Conversations' });
  const bar = page.getByRole('region', { name: 'Selection' });
  await expect(bar).toBeHidden();
  const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
  await list
    .locator('li')
    .nth(0)
    .locator('a')
    .click({ modifiers: [modifier] });
  await list
    .locator('li')
    .nth(2)
    .locator('a')
    .click({ modifiers: ['Shift'] });
  await expect(bar).toBeVisible();
  await expect(bar.getByRole('status')).toHaveText('3 selected');
  expect(await list.locator('input[type="checkbox"]').evaluateAll(boxes => boxes.map(box => box.checked))).toEqual([
    true,
    true,
    true,
    false,
  ]);
  // Hidden from the Tab order: the rows and their keys select.
  await expect(list.locator('input[type="checkbox"]').first()).toHaveAttribute('tabindex', '-1');
  await list.locator('li').nth(2).locator('a').press('Escape');
  await expect(bar).toBeHidden();
  // The application clears it too, and the checkboxes follow.
  await list
    .locator('li')
    .nth(3)
    .locator('a')
    .click({ modifiers: [modifier] });
  await bar.getByRole('button', { name: 'Clear' }).click();
  expect(await list.locator('input[type="checkbox"]').evaluateAll(boxes => boxes.some(box => box.checked))).toBe(false);
});

test('a menu opens from its trigger, moves with the keyboard and closes on a choice', async ({ page }) => {
  const trigger = page.getByRole('button', { name: 'Sort: Newest' });
  await expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
  await expect(trigger).toHaveClass('f-button f-button--ghost f-button--small');
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  const menu = page.getByRole('menu', { name: 'Sort By' });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitemradio', { name: 'Newest' })).toBeFocused();
  await expect(menu.getByRole('menuitemradio', { name: 'Newest' })).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('menuitemradio', { name: 'Oldest' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(menu).toBeHidden();
  await expect(page.getByRole('button', { name: 'Sort: Oldest' })).toBeVisible();
  // Items drawn after the menu started are in it too.
  await page.getByRole('button', { name: 'Sort: Oldest' }).click();
  await expect(menu.getByRole('menuitemradio', { name: 'Oldest' })).toHaveAttribute('aria-checked', 'true');
  await expect(menu.getByRole('menuitem', { name: 'Refresh' })).toContainText('R');
  await menu.getByRole('menuitem', { name: 'Refresh' }).click();
  await expect(menu).toBeHidden();
  expect(await page.evaluate(() => window.fixture.log)).toEqual(['refresh']);
});

test('one context menu serves every row and shows what it opened for', async ({ page }) => {
  const list = page.getByRole('list', { name: 'Conversations' });
  const menu = page.getByRole('menu', { name: 'Row Actions' });
  await expect(menu).toBeHidden();
  await list.locator('li').nth(2).locator('a').click({ button: 'right' });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Open Cy Park' })).toHaveAttribute('href', '#row-3');
  await expect(menu.getByRole('menuitem', { name: 'Open Cy Park' })).toBeFocused();
  await expect(list.locator('li').nth(2)).toHaveAttribute('data-fruit-context-open', '');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(menu).toBeHidden();
  expect(await page.evaluate(() => window.fixture.log)).toEqual(['read 3']);
  // From the keyboard: below the focused row, and back to it after.
  const row = list.locator('li').nth(0).locator('a');
  await row.focus();
  await page.keyboard.press('Shift+F10');
  await expect(menu.getByRole('menuitem', { name: 'Mark Ann Lee as Read' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(row).toBeFocused();
});

test('behaviours end with their components', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.evaluate(() => window.fixture.unmount());
  await expect(page.locator('#root')).toBeEmpty();
  await page.keyboard.press('Shift+F10');
  await page.mouse.click(10, 10, { button: 'right' });
  await page.evaluate(() => window.fixture.mount());
  await page.getByRole('list', { name: 'Conversations' }).locator('li').nth(1).locator('a').click({ button: 'right' });
  await expect(page.getByRole('menu', { name: 'Row Actions' })).toBeVisible();
  expect(errors).toEqual([]);
});
