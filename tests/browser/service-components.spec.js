import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { expectAccessible, tokenColor } from './helpers.js';

const combo = page => page.getByRole('combobox', { name: 'Assign Conversation' });
const tokens = page => page.getByRole('textbox', { name: 'Recipients', exact: true });
const signature = page => page.getByRole('textbox', { name: 'Reply Signature', exact: true });
const value = (page, form, name) => page.locator(form).evaluate((form, name) => new FormData(form).get(name), name);

const runtimeErrors = new WeakMap();
test.afterEach(async ({ page }) => {
  expect(runtimeErrors.get(page) || []).toEqual([]);
});
test.beforeEach(async ({ page }) => {
  const errors = [];
  runtimeErrors.set(page, errors);
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/components.html');
  await expect(combo(page)).toBeVisible();
  await expect(signature(page)).toHaveAttribute('contenteditable', 'true');
  expect(errors).toEqual([]);
});

test('searchable choice keeps one native value and skips disabled options', async ({ page }) => {
  await combo(page).fill('Mia');
  await expect(page.getByRole('option', { name: 'Mia Patel' })).toBeVisible();
  await combo(page).press('Enter');
  await expect(combo(page)).toHaveValue('Mia Patel');
  expect(await value(page, '#combobox-example', 'assignee')).toBe('mia');
  await combo(page).click();
  await expect(page.getByRole('option', { name: 'Noah Williams' })).toHaveCount(0);
  await combo(page).press('ArrowUp');
  await combo(page).press('Enter');
  expect(await value(page, '#combobox-example', 'assignee')).toBe('alex');
});

test('choice Escape cancels pending search; external model changes and reset update the query', async ({ page }) => {
  await combo(page).fill('unmatched');
  await expect(page.locator('#component-combobox')).toContainText('No matches');
  await combo(page).press('Escape');
  await expect(combo(page)).toHaveValue('Support Team');
  await page.getByRole('button', { name: 'Assign Mia Externally' }).click();
  await expect(combo(page)).toHaveValue('Mia Patel');
  await page.getByRole('button', { name: 'Reset Choice' }).click();
  await expect(combo(page)).toHaveValue('Support Team');
  expect(await value(page, '#combobox-example', 'assignee')).toBe('support');
});

test('enhanced required validation focuses the visible query; disabled values stay out of submission', async ({
  page,
}) => {
  await page.locator('#gallery-assignee').evaluate(select => {
    select.value = '';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.locator('#combobox-example').evaluate(form => form.requestSubmit());
  await expect(combo(page)).toBeFocused();
  await expect(combo(page)).toHaveAttribute('aria-invalid', 'true');
  await page.locator('#gallery-assignee').evaluate(select => {
    select.disabled = true;
  });
  await expect(combo(page)).toBeDisabled();
  expect(await value(page, '#combobox-example', 'assignee')).toBeNull();
});

test('token entry publishes a newline string, rejects invalid entries, and supports keyboard removal', async ({
  page,
}) => {
  await tokens(page).fill('mia@example.com');
  await tokens(page).press('Enter');
  expect(await value(page, '#token-example', 'recipients')).toBe('sophie@example.com\nmia@example.com');
  await tokens(page).fill('bad-address');
  await tokens(page).press(',');
  await expect(tokens(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#token-example [role=status]').first()).toHaveText('Enter an email address.');
  expect(await value(page, '#token-example', 'recipients')).not.toContain('bad-address');
  await tokens(page).press('Escape');
  await tokens(page).press('Backspace');
  const remove = page.getByRole('button', { name: 'Remove mia@example.com' });
  await expect(remove).toBeFocused();
  await remove.press('Enter');
  await expect(tokens(page)).toBeFocused();
  expect(await value(page, '#token-example', 'recipients')).toBe('sophie@example.com');
});

test('a clicked token is selected; Delete removes it and Copy and Cut take its value', async ({ page }) => {
  const field = page.locator('#token-example .f-token-field');
  await tokens(page).fill('mia@example.com');
  await tokens(page).press('Enter');
  await tokens(page).fill('noah@example.com');
  await tokens(page).press('Enter');
  const chip = name => field.locator('.f-chip', { hasText: name });
  // Copy events report what they put on the clipboard.
  await page.evaluate(() => {
    window.clipboard = [];
    document.addEventListener('copy', event => window.clipboard.push(event.clipboardData.getData('text/plain')));
  });

  await chip('mia@example.com').locator('span').click();
  await expect(page.getByRole('button', { name: 'Remove mia@example.com' })).toBeFocused();
  // Attribute changes on the native control (a morph, a style) keep the selection.
  await page.locator('#gallery-recipients').evaluate(textarea => textarea.setAttribute('style', 'color: inherit'));
  await expect(page.getByRole('button', { name: 'Remove mia@example.com' })).toBeFocused();
  await expect(chip('mia@example.com')).toHaveCSS('color', await tokenColor(page, '--f-on-accent'));
  await expect(chip('sophie@example.com')).not.toHaveCSS('color', await tokenColor(page, '--f-on-accent'));
  expect(await page.evaluate(() => getSelection().toString())).toBe('mia@example.com');
  await page.keyboard.press('ControlOrMeta+c');
  expect(await page.evaluate(() => window.clipboard)).toEqual(['mia@example.com']);
  expect(await value(page, '#token-example', 'recipients')).toContain('mia@example.com');

  // Left/Right move the selection; Delete removes the selected token and returns to entry.
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('button', { name: 'Remove sophie@example.com' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Delete');
  await expect(tokens(page)).toBeFocused();
  expect(await value(page, '#token-example', 'recipients')).toBe('sophie@example.com\nnoah@example.com');
  await expect(page.locator('#token-example [role=status]').first()).toHaveText('Removed mia@example.com');

  // Backspace in the empty entry selects the last token; a second Backspace removes it.
  await tokens(page).press('Backspace');
  await expect(page.getByRole('button', { name: 'Remove noah@example.com' })).toBeFocused();
  await page.keyboard.press('Backspace');
  expect(await value(page, '#token-example', 'recipients')).toBe('sophie@example.com');

  // Cut copies and removes; typing on a selected token goes on in the entry.
  await chip('sophie@example.com').locator('span').click();
  await page.keyboard.press('ControlOrMeta+x');
  expect(await value(page, '#token-example', 'recipients')).toBe('');
  expect(await page.evaluate(() => window.clipboard)).toEqual(['mia@example.com', 'sophie@example.com']);
  await tokens(page).fill('ava@example.com');
  await tokens(page).press('Enter');
  await chip('ava@example.com').locator('span').click();
  await page.keyboard.type('liam');
  await expect(tokens(page)).toBeFocused();
  await expect(tokens(page)).toHaveValue('liam');
});

test('a read-only token field shows tokens that select and copy but do not remove', async ({ page }) => {
  await page.locator('#gallery-recipients').evaluate(textarea => {
    textarea.readOnly = true;
  });
  const field = page.locator('#token-example .f-token-field');
  const chip = field.locator('.f-chip');
  await expect(field.getByRole('button')).toHaveCount(0);
  await expect(tokens(page)).toHaveAttribute('placeholder', '');
  await page.evaluate(() => {
    window.clipboard = [];
    document.addEventListener('copy', event => window.clipboard.push(event.clipboardData.getData('text/plain')));
  });
  await chip.click();
  await expect(chip).toBeFocused();
  await expect(chip).toHaveCSS('color', await tokenColor(page, '--f-on-accent'));
  await page.keyboard.press('Delete');
  await page.keyboard.press('ControlOrMeta+c');
  expect(await page.evaluate(() => window.clipboard)).toEqual(['sophie@example.com']);
  expect(await value(page, '#token-example', 'recipients')).toBe('sophie@example.com');
  await page.keyboard.press('Escape');
  await expect(tokens(page)).toBeFocused();
  await tokens(page).press('Backspace');
  await expect(chip).toBeFocused();
  await expectAccessible(page, '#token-example');
});

test('pasted tokens deduplicate and external updates, readonly, and resets preserve native state', async ({ page }) => {
  await tokens(page).evaluate(input => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', 'sophie@example.com,mia@example.com\nnoah@example.com');
    const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
    // Firefox discards clipboardData in synthetic constructors. Supply the native event interface.
    Object.defineProperty(event, 'clipboardData', { value: clipboardData });
    input.dispatchEvent(event);
  });
  expect(await value(page, '#token-example', 'recipients')).toBe(
    'sophie@example.com\nmia@example.com\nnoah@example.com',
  );
  await page.getByRole('button', { name: 'Set Recipients Externally' }).click();
  await expect(page.locator('#token-example .f-chip')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Remove mia@example.com' })).toBeVisible();
  await page.locator('#gallery-recipients').evaluate(textarea => {
    textarea.readOnly = true;
  });
  await expect(tokens(page)).toHaveAttribute('readonly');
  await expect(page.getByRole('button', { name: 'Remove mia@example.com' })).toHaveCount(0);
  await expect(page.locator('#token-example .f-chip')).toHaveText('mia@example.com');
  await page.getByRole('button', { name: 'Reset Recipients' }).click();
  expect(await value(page, '#token-example', 'recipients')).toBe('sophie@example.com');
});

test('a token field can post one value per token and add suggested entries', async ({ page }) => {
  const field = page.getByRole('textbox', { name: 'Invite Teammates' });
  const posted = () => page.locator('#token-list-example').evaluate(form => new FormData(form).getAll('invites[]'));
  // The textarea's name moves to one hidden invites[] input per token.
  expect(await posted()).toEqual(['mia@studio.example']);
  expect(await page.locator('#gallery-invites').evaluate(textarea => textarea.name)).toBe('');
  const queries = [];
  await page.exposeFunction('suggested', query => queries.push(query));
  await page
    .locator('#gallery-invites')
    .evaluate(textarea => textarea.addEventListener('fruit-suggest', event => window.suggested(event.detail.query)));

  await field.pressSequentially('no');
  const list = page.getByRole('listbox', { name: 'Suggestions' });
  await expect(list.getByRole('option')).toHaveText(['Noah Williamsnoah@studio.example']);
  await expect(field).toHaveAttribute('aria-activedescendant', /.+/);
  // Escape closes the list and keeps the text; typing again reopens it.
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(field).toHaveValue('no');
  await field.press('Backspace');
  await field.pressSequentially('o');
  await expect(list).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(list).toBeHidden();
  await expect(field).toHaveValue('');
  expect(await posted()).toEqual(['mia@studio.example', 'noah@studio.example']);
  expect(queries).toEqual(['n', 'no', 'n', 'no']);

  // Tokens already added are not suggested again; typed text still adds as typed.
  await field.pressSequentially('mia');
  await expect(list).toBeHidden();
  await field.fill('');
  await field.pressSequentially('a');
  await expect(list.getByRole('option')).toHaveCount(1);
  await list.getByRole('option', { name: /Alex Morgan/ }).click();
  await expect(field).toBeFocused();
  await field.pressSequentially('lee@studio.example');
  await expect(list).toBeHidden();
  await page.keyboard.press(',');
  expect(await posted()).toEqual([
    'mia@studio.example',
    'noah@studio.example',
    'alex@studio.example',
    'lee@studio.example',
  ]);
  await page.getByRole('button', { name: 'Remove noah@studio.example' }).click();
  expect(await posted()).toEqual(['mia@studio.example', 'alex@studio.example', 'lee@studio.example']);
  // A disabled field posts nothing.
  await page.locator('#gallery-invites').evaluate(textarea => (textarea.disabled = true));
  await expect.poll(posted).toEqual([]);
});

test('menu opens with arrows, skips disabled commands, supports typeahead and restores focus', async ({ page }) => {
  const root = page.locator('#component-menu');
  const trigger = root.getByText('More Actions', { exact: true });
  await trigger.focus();
  await trigger.press('ArrowDown');
  await expect(root.getByRole('menuitem', { name: 'Archive', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(root.getByRole('menuitem', { name: 'Mark Unread' })).toBeFocused();
  await page.keyboard.press('End');
  await expect(root.getByRole('menuitem', { name: 'Delete' })).toBeFocused();
  await page.keyboard.press('a');
  await expect(root.getByRole('menuitem', { name: 'Archive', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await trigger.press('ArrowUp');
  await page.keyboard.press('Space');
  await expect(root.getByRole('status')).toHaveText('Deleted');
  await expect(trigger).toBeFocused();
});

test('menu Tab leaves and outside dismissal closes; tooltip responds to focus and Escape', async ({ page }) => {
  const root = page.locator('#component-menu');
  const trigger = root.getByText('More Actions', { exact: true });
  await trigger.click();
  await page.keyboard.press('Tab');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await trigger.click();
  await page.locator('#component-menu h2').click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  const tooltip = page.getByRole('tooltip');
  const button = page.locator('#component-tooltip button');
  await button.focus();
  await expect(tooltip).toBeVisible();
  await button.press('Escape');
  await expect(tooltip).toBeHidden();
  await button.press('Tab');
  await button.focus();
  await expect(tooltip).toBeVisible();
  await button.press('Tab');
  await button.hover();
  await expect(tooltip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tooltip).toBeHidden();
});

test('in-page tabs change panels with keyboard while section links stay links', async ({ page }) => {
  const profile = page.getByRole('tab', { name: 'Profile', exact: true });
  await profile.focus();
  await profile.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'History' })).toBeFocused();
  await expect(page.getByRole('tabpanel')).toContainText('Two conversations');
  await page.keyboard.press('Home');
  await expect(profile).toBeFocused();
  await expect(profile).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#component-section-nav a')).toHaveCount(3);
  // A leading icon sits on the label's line, so a tab with one is as tall as one without.
  const tabs = page.locator('#component-section-nav a');
  const box = locator => locator.evaluate(element => element.getBoundingClientRect().toJSON());
  const [plain, flagged] = [await box(tabs.nth(0)), await box(tabs.nth(2))];
  expect(flagged.height).toBe(plain.height);
  const icon = await box(tabs.nth(2).locator('svg'));
  expect(Math.abs(icon.top + icon.height / 2 - (flagged.top + flagged.height / 2))).toBeLessThan(2);
  await expect(tabs.nth(2)).toHaveAccessibleName(/^Reports ?, needs attention$/);
  await expect(page.locator('#component-section-nav [role=tab]')).toHaveCount(0);
});

test('rich editing submits HTML and supports formatting, external updates, reset and readonly', async ({ page }) => {
  await signature(page).fill('Hello Sophie');
  await signature(page).press('ControlOrMeta+a');
  await page.locator('#editor-example').getByRole('button', { name: 'Bold', exact: true }).click();
  await expect(signature(page).locator('strong')).toHaveText('Hello Sophie');
  expect(await value(page, '#editor-example', 'signature')).toContain('<strong>Hello Sophie</strong>');
  await page.getByRole('button', { name: 'Set Signature Externally' }).click();
  await expect(signature(page)).toHaveText('Mia Patel');
  await page.getByRole('button', { name: 'Reset Signature' }).click();
  await expect(signature(page)).toContainText('Alex Morgan');
  await page.locator('#gallery-editor').evaluate(textarea => {
    textarea.readOnly = true;
  });
  await expect(signature(page)).toHaveAttribute('contenteditable', 'false');
  await expect(page.locator('#editor-example').getByRole('button', { name: 'Bold', exact: true })).toBeDisabled();
  await page.locator('#gallery-editor').evaluate(textarea => {
    textarea.disabled = true;
  });
  await expect(signature(page)).toHaveAttribute('tabindex', '-1');
  expect(await value(page, '#editor-example', 'signature')).toBeNull();
});

test('upload composition reads real files and supports cancel, retry, error and removal', async ({ page }) => {
  const root = page.locator('#component-upload');
  await root
    .locator('input[type=file]')
    .setInputFiles({ name: 'brief.txt', mimeType: 'text/plain', buffer: Buffer.from('FruitUI brief') });
  await expect(root.getByRole('list', { name: 'Attachments' }).locator('.f-upload__row')).toContainText('brief.txt');
  await root.getByRole('button', { name: 'Cancel brief.txt' }).click();
  await expect(root.getByRole('list', { name: 'Attachments' }).locator('.f-upload__row')).toHaveAttribute(
    'data-state',
    'cancelled',
  );
  await root.getByRole('button', { name: 'Retry' }).click();
  await root.getByRole('button', { name: 'Simulate Error' }).click();
  await expect(root.getByRole('list', { name: 'Attachments' }).locator('.f-upload__row')).toHaveAttribute(
    'data-state',
    'error',
  );
  await root.getByRole('button', { name: 'Retry' }).click();
  await expect(root.getByRole('list', { name: 'Attachments' }).locator('.f-upload__row')).toHaveAttribute(
    'data-state',
    'complete',
    { timeout: 7000 },
  );
  await expect(root.getByRole('link', { name: 'Download Local File' })).toHaveAttribute('href', /^blob:/);
  await root.getByRole('button', { name: 'Remove brief.txt' }).click();
  await expect(root.getByRole('list', { name: 'Attachments' }).locator('.f-upload__row')).toHaveCount(0);
});

for (const scheme of ['light', 'dark']) {
  test(`new controls remain accessible and fit a small phone in ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 320, height: 800 });
    await combo(page).click();
    await expect(page.locator('#component-combobox').getByRole('listbox')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await expectAccessible(
      page,
      '#component-combobox',
      '#component-token-field',
      '#component-editor',
      '#component-tabs',
      '#component-alert',
      '#component-pagination',
      '#component-prose',
    );
  });
}

test('a data table in written content keeps its grid; a quiet select reads as its value', async ({ page }) => {
  // Tables in prose are data, with a grid; only a message's email tables go without (support.spec).
  const cell = page.locator('#component-prose td').first();
  await expect(cell).toHaveCSS('border-top-style', 'solid');
  await expect(cell).toHaveCSS('padding-top', '8px');
  const quiet = page.locator('#component-select').getByRole('combobox', { name: 'Replies In' });
  await expect(quiet).toHaveClass(/f-input--quiet/);
  await expect(quiet).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await quiet.focus();
  await expect(quiet).toBeFocused();
  await quiet.selectOption('da');
  await expect(quiet).toHaveValue('da');
});

test('helper destruction restores the native controls and removes generated UI', async ({ page }) => {
  await page
    .locator('#component-combobox .f-combobox, #component-token-field .f-token-field, #editor-example .f-editor')
    .evaluateAll(async roots => {
      const { default: Alpine } = await import('/node_modules/alpinejs/dist/module.esm.js');
      for (const root of roots) Alpine.destroyTree(root);
    });
  await expect(page.locator('#gallery-assignee')).toBeVisible();
  await expect(page.locator('#component-combobox input[role=combobox]')).toHaveCount(0);
  await expect(page.locator('#gallery-recipients')).toBeVisible();
  await expect(page.locator('#component-token-field .f-token-field__entry')).toHaveCount(0);
  // A list-submitting field gets its name back and drops its hidden inputs.
  await expect(page.locator('#gallery-invites')).toHaveAttribute('name', 'invites');
  await expect(page.locator('#token-list-example input[type=hidden]')).toHaveCount(0);
  await expect(page.locator('#gallery-editor')).toBeVisible();
  await expect(page.locator('#editor-example .tiptap')).toHaveCount(0);
});

test('a busy button covers its label with a spinner, keeps its width and name, and ignores clicks', async ({
  page,
}) => {
  const card = page.locator('#component-spinner');
  const save = card.getByRole('button', { name: 'Save Changes', exact: true });
  const after = (locator, property) =>
    locator.evaluate((el, property) => getComputedStyle(el, '::after')[property], property);
  const fill = locator => locator.evaluate(el => getComputedStyle(el).webkitTextFillColor);
  const width = await save.evaluate(el => el.getBoundingClientRect().width);
  expect(await after(save, 'content')).toBe('none');
  let clicks = 0;
  await page.exposeFunction('countSaveClick', () => clicks++);
  await save.evaluate(el => el.addEventListener('click', () => window.countSaveClick()));
  await save.click();
  await expect(save).toHaveAttribute('aria-busy', 'true');
  // The spinner shows after the delay; the label stays for the width and the accessible name.
  await expect.poll(() => after(save, 'opacity')).toBe('1');
  expect(await fill(save)).toBe('rgba(0, 0, 0, 0)');
  expect(await save.evaluate(el => el.getBoundingClientRect().width)).toBeCloseTo(width, 0);
  await save.click({ force: true });
  await save.press('Enter');
  expect(clicks).toBe(1);
  await expect(save).toBeFocused();
  await expect(save).toHaveAttribute('aria-busy', 'false', { timeout: 4000 });
  expect(await after(save, 'content')).toBe('none');
  // An icon button hides its icon the same way; a button with its own spinner keeps its label.
  const sync = card.getByRole('button', { name: 'Sync Mailbox' });
  expect(await sync.locator('svg').evaluate(el => getComputedStyle(el).opacity)).toBe('0');
  expect(await after(sync, 'content')).not.toBe('none');
  const labelled = card.getByRole('button', { name: 'Saving Changes…' });
  expect(await after(labelled, 'content')).toBe('none');
  expect(await fill(labelled)).not.toBe('rgba(0, 0, 0, 0)');
});

for (const appearance of ['light', 'dark']) {
  test(`aria-disabled links and menu triggers look disabled, keep focus and ignore activation in ${appearance}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: appearance });
    const url = page.url();
    // A link styled as a button looks like the disabled button beside it, without a hover.
    const button = page.locator('#component-button');
    const link = button.getByRole('link', { name: 'Disabled Link' });
    const native = button.getByRole('button', { name: 'Disabled', exact: true });
    for (const property of ['opacity', 'cursor'])
      await expect(link).toHaveCSS(property, await native.evaluate((el, p) => getComputedStyle(el)[p], property));
    await expect(link).toHaveCSS('opacity', '0.45');
    const background = await link.evaluate(el => getComputedStyle(el).backgroundColor);
    await link.hover();
    await expect(link).toHaveCSS('background-color', background);
    // It stays focusable and isn't followed, by pointer or keyboard.
    await link.click({ force: true });
    await link.focus();
    await link.press('Enter');
    await expect(link).toBeFocused();
    expect(page.url()).toBe(url);
    // A menu's trigger (a summary) with aria-disabled doesn't open.
    const menus = page.locator('#component-menu');
    const trigger = menus.locator('summary[aria-disabled="true"]');
    await expect(trigger).toHaveCSS('opacity', '0.45');
    await expect(trigger).toHaveCSS('cursor', 'not-allowed');
    await trigger.click({ force: true });
    for (const key of ['Enter', ' ', 'ArrowDown', 'ArrowUp']) await trigger.press(key);
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(await trigger.evaluate(el => el.parentElement.open)).toBe(false);
    // A menu link with aria-disabled: dimmed, no highlight, skipped by the arrows, not followed.
    const more = menus.getByRole('button', { name: /More Actions/ });
    await more.press('ArrowDown');
    const item = page.getByRole('menuitem', { name: 'Open in New Tab' });
    await expect(item).toHaveCSS('opacity', '0.45');
    await expect(page.getByRole('menuitem', { name: 'Archive' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitem', { name: 'Mark Unread' })).toBeFocused();
    await item.hover();
    await expect(item).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await item.click({ force: true });
    expect(page.url()).toBe(url);
    await page.keyboard.press('Escape');
    await expect(more).toHaveAttribute('aria-expanded', 'false');
    // An unavailable calendar day keeps its own look rather than the dimmed one.
    const day = await page.evaluate(() => {
      const probe = document.createElement('button');
      probe.className = 'f-calendar__day';
      probe.setAttribute('aria-disabled', 'true');
      (document.querySelector('.fruit-ui') ?? document.body).append(probe);
      const opacity = getComputedStyle(probe).opacity;
      probe.remove();
      return opacity;
    });
    expect(day).toBe('1');
    await expectAccessible(page, '#component-button', '#component-menu');
  });
}

test('forced colors preserve choice focus and reduced motion slows activity animation', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await combo(page).focus();
  await combo(page).press('ArrowDown');
  const active = await combo(page).getAttribute('aria-activedescendant');
  await expect(page.locator(`[id="${active}"]`)).toBeVisible();
  await expect(combo(page)).toBeFocused();
  const spinner = page.locator('#component-spinner .f-spinner');
  // Activity indicators keep showing progress under reduced motion, more slowly.
  expect(await spinner.evaluate(el => getComputedStyle(el).animationDuration)).toBe('2.4s');
  const busy = page.locator('#component-spinner').getByRole('button', { name: 'Refresh' });
  expect(await busy.evaluate(el => getComputedStyle(el, '::after').animationDuration)).toBe('0s, 2.4s');
  await combo(page).press('Enter');
  expect(await value(page, '#combobox-example', 'assignee')).not.toBeNull();
});

test.describe('CSS-only fallbacks', () => {
  // A separate context checks the same serialized controls without enhancement.
  test('single choice and serialized token/HTML values remain native editable controls', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:5173/components.html');
    await expect(page.locator('#gallery-assignee')).toBeVisible();
    await page.locator('#gallery-assignee').selectOption('mia');
    expect(await value(page, '#combobox-example', 'assignee')).toBe('mia');
    await expect(page.locator('#gallery-recipients')).toBeVisible();
    await page.locator('#gallery-recipients').fill('alex@example.com\nmia@example.com');
    expect(await value(page, '#token-example', 'recipients')).toBe('alex@example.com\nmia@example.com');
    await expect(page.locator('#gallery-editor')).toBeVisible();
    await expect(page.locator('#gallery-editor')).toHaveValue('<p>Thanks,<br><strong>Alex Morgan</strong></p>');
    await context.close();
  });
});

test('menus include groups, separators, checked items, links and shortcut hints', async ({ page }) => {
  const root = page.locator('#component-menu-item');
  const trigger = root.getByText('View', { exact: true });
  await trigger.focus();
  await trigger.press('ArrowDown');
  await expect(root.getByRole('menuitemradio', { name: 'Date' })).toBeFocused();
  await expect(root.getByRole('menuitemradio', { name: 'Date' })).toHaveAttribute('aria-checked', 'true');
  await expect(root.getByRole('group', { name: 'Sort By' })).toBeVisible();
  await expect(root.getByRole('separator')).toHaveCount(2);
  await page.keyboard.press('s');
  await expect(root.getByRole('menuitemradio', { name: 'Sender' })).toBeFocused();
  // Typeahead accumulates and ignores the shortcut hint.
  await page.keyboard.press('h');
  await expect(root.getByRole('menuitemcheckbox', { name: 'Show Previews' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(trigger).toBeFocused();
  await expect(root.getByText('Sorted by date, without previews')).toBeVisible();
  await trigger.press('ArrowUp');
  await expect(root.getByRole('menuitem', { name: 'Open Support' })).toBeFocused();
  await page.keyboard.press('Escape');
  await trigger.click();
  await root.getByRole('menuitemradio', { name: 'Sender' }).click();
  await expect(root.getByText('Sorted by sender, without previews')).toBeVisible();
  await trigger.click();
  await expect(root.getByRole('menuitemradio', { name: 'Sender' })).toHaveAttribute('aria-checked', 'true');
  await expect(root.getByRole('menuitemcheckbox', { name: 'Show Previews' })).toHaveAttribute('aria-checked', 'false');
});

test('autocomplete suggests mentions and saved replies and inserts them into the native field', async ({ page }) => {
  const reply = page.getByRole('textbox', { name: 'Reply', exact: true });
  await expect(reply).toHaveAttribute('aria-autocomplete', 'list');
  await reply.fill('Thanks @m');
  const suggestions = page.getByRole('listbox', { name: 'Suggestions' });
  await expect(suggestions).toBeVisible();
  // Word-start matches, with label prefixes first: Mia, then Alex Morgan.
  await expect(suggestions.getByRole('option')).toHaveText(['Mia Patel@mia', 'Alex Morgan@alex']);
  await expect(reply).toHaveAttribute('aria-haspopup', 'listbox');
  await expect(page.locator('#component-autocomplete [role="status"]').first()).toHaveText('2 suggestions');
  await reply.press('ArrowDown');
  await expect(reply).toHaveAttribute('aria-activedescendant', /-1$/);
  await reply.press('Enter');
  await expect(reply).toHaveValue('Thanks @alex ');
  await expect(suggestions).toBeHidden();
  await reply.pressSequentially('and @a');
  await expect(suggestions.getByRole('option')).toHaveText(['Alex Morgan@alex']);
  await reply.press('Escape');
  await expect(suggestions).toBeHidden();
  await expect(reply).toHaveValue('Thanks @alex and @a');
  const saved = page.getByRole('textbox', { name: 'Saved Reply' });
  await saved.fill('/sc');
  await page.getByRole('option', { name: /screenshot/ }).click();
  await expect(saved).toHaveValue('Could you send a screenshot of what you see? ');
});

test('the command palette opens with its shortcut, filters, and activates commands by keyboard', async ({ page }) => {
  await page.keyboard.press('ControlOrMeta+k');
  const palette = page.getByRole('dialog', { name: 'Go To' });
  await expect(palette).toBeVisible();
  const search = palette.getByRole('combobox', { name: 'Go To' });
  await expect(search).toBeFocused();
  await expect(palette.getByRole('option')).toHaveCount(5);
  await search.fill('toa');
  await expect(palette.getByRole('option', { name: /Show a Toast/ })).toHaveAttribute('aria-selected', 'true');
  await expect(palette.getByRole('group', { name: 'Examples' })).toBeHidden();
  await search.press('Enter');
  await expect(palette).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: 'Command palette works.' })).toBeVisible();
  await page.getByRole('button', { name: 'Open Command Palette' }).click();
  await expect(search).toHaveValue('');
  await search.fill('zzz');
  await expect(palette.getByText('No results')).toBeVisible();
  await search.fill('');
  await search.press('ArrowDown');
  await expect(search).toHaveAttribute(
    'aria-activedescendant',
    await palette.getByRole('option', { name: 'Support' }).getAttribute('id'),
  );
  await search.press('Enter');
  await expect(page).toHaveURL(/support\.html$/);
});

test('the command palette keeps search focus, rounds its search ring and keeps selected shortcuts legible', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Open Command Palette' }).click();
  const palette = page.getByRole('dialog', { name: 'Go To' });
  const search = palette.getByRole('combobox', { name: 'Go To' });
  await expect(search).toBeFocused();
  // The inset focus ring follows the dialog's rounded top corners.
  expect(parseFloat(await search.evaluate(element => getComputedStyle(element).borderTopLeftRadius))).toBeGreaterThan(
    0,
  );

  // Pointer presses inside the palette leave focus in the search field.
  const toast = palette.getByRole('option', { name: /Show a Toast/ });
  await toast.hover();
  await expect(toast).toHaveAttribute('aria-selected', 'true');
  const list = await palette.getByRole('listbox').boundingBox();
  await page.mouse.click(list.x + list.width - 4, list.y + 3);
  await expect(search).toBeFocused();

  // A selected row's shortcut is text in the row's own color, not a light keycap.
  const shortcut = toast.locator('.f-command__shortcut');
  const styles = await shortcut.evaluate(element => {
    const style = getComputedStyle(element);
    return { color: style.color, background: style.backgroundColor, border: style.borderTopWidth };
  });
  expect(styles.color).toBe(await toast.evaluate(element => getComputedStyle(element).color));
  expect(styles.background).toBe('rgba(0, 0, 0, 0)');
  expect(styles.border).toBe('0px');
  // Menu shortcuts share the same text presentation on highlighted items.
  const menuShortcut = page.locator('.f-menu-item__shortcut').first();
  expect(await menuShortcut.evaluate(element => getComputedStyle(element).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
});

test('a panel that would cross the window’s edge lines up with its trigger’s other side', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  // A sidebar's footer: a notifications button and an account menu at the start edge, opening above;
  // and the same menu at the end edge, where the panel keeps its usual end alignment.
  await page.evaluate(() =>
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div id="edge-probe" style="position:fixed;z-index:50;inset:auto 0 12px;display:flex;justify-content:space-between;padding:0 16px">
        <span style="display:flex;gap:4px">
          <details class="f-floating-disclosure f-floating-disclosure--above" x-data="fruitFloatingDisclosure"><summary class="f-button" aria-label="Notifications">N</summary><div class="f-floating-disclosure__content" style="--f-floating-width: 300px">No notifications</div></details>
          <details x-data="fruitMenu" class="f-menu f-menu--above"><summary role="button" class="f-button" aria-haspopup="menu">Me</summary><div class="f-menu__items" role="menu" aria-label="Account at the start" style="min-width:200px"><button type="button" role="menuitem" class="f-menu-item">Profile</button></div></details>
        </span>
        <details x-data="fruitMenu" class="f-menu f-menu--above"><summary role="button" class="f-button" aria-haspopup="menu">More</summary><div class="f-menu__items" role="menu" aria-label="Account at the end" style="min-width:200px"><button type="button" role="menuitem" class="f-menu-item">Profile</button></div></details>
      </div>`,
    ),
  );
  const probe = page.locator('#edge-probe');
  const left = locator => locator.evaluate(element => element.getBoundingClientRect().left);
  const right = locator => locator.evaluate(element => element.getBoundingClientRect().right);

  const bell = probe.locator('.f-floating-disclosure > summary');
  await bell.click();
  const panel = probe.locator('.f-floating-disclosure__content');
  await expect(panel).toBeVisible();
  expect(Math.abs((await left(panel)) - (await left(bell)))).toBeLessThan(1);
  expect(await right(panel)).toBeLessThan(800);
  // Content that comes after it opens (fetched) grows it upward: it stays above its trigger.
  const top = locator => locator.evaluate(element => element.getBoundingClientRect().top);
  const bottom = locator => locator.evaluate(element => element.getBoundingClientRect().bottom);
  await panel.evaluate(element => {
    element.innerHTML = '<p style="height:300px;margin:0">Today</p>';
  });
  await expect.poll(async () => (await top(bell)) - (await bottom(panel))).toBeGreaterThanOrEqual(0);
  expect((await top(bell)) - (await bottom(panel))).toBeLessThan(10);
  await page.keyboard.press('Escape');

  const account = probe.getByRole('button', { name: 'Me' });
  await account.click();
  const start = probe.getByRole('menu', { name: 'Account at the start' });
  await expect(start).toBeVisible();
  expect(Math.abs((await left(start)) - (await left(account)))).toBeLessThan(1);
  await page.keyboard.press('Escape');

  const more = probe.getByRole('button', { name: 'More' });
  await more.click();
  const end = probe.getByRole('menu', { name: 'Account at the end' });
  await expect(end).toBeVisible();
  expect(Math.abs((await right(end)) - (await right(more)))).toBeLessThan(1);
});

test('a context menu opens at the pointer or from the keyboard and returns focus when it closes', async ({ page }) => {
  const card = page.locator('#component-context-menu');
  const row = card.getByRole('button', { name: /Sophie Chen/ });
  const item = row.locator('xpath=..');
  const menu = item.getByRole('menu', { name: 'Conversation actions' });
  await expect(menu).toBeHidden();

  // A secondary click opens at the pointer, marks its target and focuses the first command.
  await row.scrollIntoViewIfNeeded();
  const box = await row.boundingBox();
  await page.mouse.click(box.x + 60, box.y + 10, { button: 'right' });
  await expect(menu).toBeVisible();
  await expect(item).toHaveAttribute('data-fruit-context-open', '');
  await expect(menu.getByRole('menuitem', { name: /Mark as Unread/ })).toBeFocused();
  const position = await menu.boundingBox();
  expect(Math.abs(position.x - (box.x + 60))).toBeLessThan(2);
  expect(position.y).toBeGreaterThanOrEqual(box.y + 10);

  // Typeahead ignores the shortcut text; Enter runs the command and closes the menu.
  await page.keyboard.press('d');
  await expect(menu.getByRole('menuitem', { name: 'Delete' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(menu).toBeHidden();
  await expect(item).not.toHaveAttribute('data-fruit-context-open');
  await expect(page.getByRole('status').filter({ hasText: 'Deleted Sophie Chen.' })).toBeVisible();

  // Shift+F10 opens below the focused row; arrows wrap; Escape returns focus to the row.
  await row.focus();
  await page.keyboard.press('Shift+F10');
  await expect(menu.getByRole('menuitem', { name: /Mark as Unread/ })).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(menu.getByRole('menuitem', { name: 'Delete' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(row).toBeFocused();

  // Tab closes and returns focus; a press outside closes without moving focus.
  await page.keyboard.press('ContextMenu');
  await expect(menu).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(menu).toBeHidden();
  await expect(row).toBeFocused();
  await page.keyboard.press('Shift+F10');
  await page.mouse.click(5, 5);
  await expect(menu).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: 'Opened Sophie Chen.' })).toHaveCount(0);
});

test('one context menu serves every row of a list, for the row it opens on', async ({ page }) => {
  const card = page.locator('#component-context-menu');
  const rows = card.getByRole('list', { name: 'Mailboxes with one context menu' });
  const menu = card.getByRole('menu', { name: /^Actions for/ });
  await expect(card.locator('[data-fruit-targets]')).toHaveCount(1);
  const support = rows.getByRole('button', { name: /Support/ });
  const billing = rows.getByRole('button', { name: /Billing/ });

  // A secondary click opens it for the row under the pointer, which it names and outlines.
  await support.scrollIntoViewIfNeeded();
  await support.click({ button: 'right' });
  await expect(menu).toHaveAccessibleName('Actions for Support');
  await expect(support.locator('xpath=..')).toHaveAttribute('data-fruit-context-open', '');
  await expect(menu.getByRole('menuitem', { name: 'Mark All as Read' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'Marked Support as read.' })).toBeVisible();
  await expect(support.locator('xpath=..')).not.toHaveAttribute('data-fruit-context-open');

  // From the keyboard, for the focused row; Escape returns focus to it.
  await billing.focus();
  await page.keyboard.press('Shift+F10');
  await expect(menu).toHaveAccessibleName('Actions for Billing');
  await expect(billing.locator('xpath=..')).toHaveAttribute('data-fruit-context-open', '');
  await expect(support.locator('xpath=..')).not.toHaveAttribute('data-fruit-context-open');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(billing).toBeFocused();

  // A right-click on another row while it is open moves it there.
  await support.click({ button: 'right' });
  await expect(menu).toHaveAccessibleName('Actions for Support');
  await billing.click({ button: 'right' });
  await expect(menu).toHaveAccessibleName('Actions for Billing');
  await expect(support.locator('xpath=..')).not.toHaveAttribute('data-fruit-context-open');
  await page.keyboard.press('Escape');

  // Data a morph changes on the same row is read anew when it opens again.
  await billing.locator('xpath=..').evaluate(row => (row.dataset.mailbox = 'Invoices'));
  await billing.click({ button: 'right' });
  await expect(menu).toHaveAccessibleName('Actions for Invoices');
  await page.keyboard.press('Escape');

  // Elsewhere in its parent, the browser's own menu remains.
  const prevented = await rows.evaluate(list => {
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    list.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(prevented).toBe(false);
  await expect(menu).toBeHidden();
});

for (const colorScheme of ['light', 'dark']) {
  test(`an open context menu is accessible in ${colorScheme} appearance`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    const row = page.locator('#component-context-menu').getByRole('button', { name: /Jordan Lee/ });
    await row.focus();
    await page.keyboard.press('Shift+F10');
    await page.keyboard.press('ArrowDown');
    await expectAccessible(page, '#component-context-menu');
  });
}

test('a split button menu trigger matches the height of the button beside it', async ({ page }) => {
  for (const path of ['/components.html', '/support.html']) {
    await page.goto(path);
    for (const group of await page.locator('.f-button-group:has(> .f-menu)').all()) {
      const edges = await group.evaluate(element =>
        [...element.children].map(child => {
          const rect = (child.matches('details') ? child.querySelector('summary') : child).getBoundingClientRect();
          return [rect.top, rect.bottom];
        }),
      );
      for (const edge of edges) expect(edge, path).toEqual(edges[0]);
    }
  }
});

test('alert actions wrap below the text when they don’t fit beside it, never squeezing it', async ({ page }) => {
  const css = readFileSync(new URL('../../build/fruitui.css', import.meta.url), 'utf8');
  const actions =
    '<div class="f-alert__actions"><button class="f-button f-button--ghost f-button--small" type="button">Show Images</button><button class="f-button f-button--ghost f-button--small" type="button">Always Show Images From sophie@example.com</button></div>';
  const icon = '<span class="f-alert__icon" aria-hidden="true"><svg class="f-icon" viewBox="0 0 24 24"></svg></span>';
  await page.setContent(`<!doctype html><html><head><style>${css}</style></head><body class="fruit-ui">
    ${[900, 500, 320, 240]
      .flatMap(width => [
        `<div style="width: ${width}px" data-width="${width}"><div class="f-alert f-alert--warning"><div class="f-alert__body">Images from other servers are not shown.</div>${actions}</div></div>`,
        `<div style="width: ${width}px" data-width="${width}" data-icon><div class="f-alert f-alert--warning">${icon}<div class="f-alert__body">Images from other servers are not shown.</div>${actions}</div></div>`,
      ])
      .join('')}</body></html>`);
  const layouts = await page.locator('[data-width]').evaluateAll(frames =>
    frames.map(frame => {
      const box = selector => frame.querySelector(selector).getBoundingClientRect();
      const [alert, body, actions] = [box('.f-alert'), box('.f-alert__body'), box('.f-alert__actions')];
      return {
        width: Number(frame.dataset.width),
        icon: frame.hasAttribute('data-icon'),
        body: body.width,
        beside: Math.abs(actions.top - body.top) < 1,
        below: actions.top >= body.bottom,
        trailing: alert.right - actions.right,
        aligned: Math.abs(actions.left - body.left) < 1,
        iconLine: frame.querySelector('.f-alert__icon') ? Math.abs(box('.f-alert__icon').top - body.top) < 1 : true,
      };
    }),
  );
  // A label longer than the alert wraps inside its button instead of widening it.
  expect(
    await page
      .locator('[data-width] .f-alert')
      .evaluateAll(alerts =>
        alerts.every(
          alert => alert.scrollWidth <= alert.clientWidth && alert.offsetWidth <= alert.parentElement.clientWidth,
        ),
      ),
  ).toBe(true);
  for (const layout of layouts) {
    const name = `${layout.width}px${layout.icon ? ' with an icon' : ''}`;
    // The text keeps a readable width and stays beside the icon.
    expect(layout.body, name).toBeGreaterThan(Math.min(250, layout.width - 90));
    expect(layout.iconLine, name).toBe(true);
    // Wide: the actions sit beside the text, at the trailing edge; narrower: on a row under the text,
    // lined up with it past the icon.
    if (layout.width === 900) {
      expect(layout.beside, name).toBe(true);
      expect(layout.trailing, name).toBeLessThan(20);
    } else {
      expect(layout.below, name).toBe(true);
      expect(layout.aligned, name).toBe(true);
    }
  }
});
