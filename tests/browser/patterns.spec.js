import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { collectPageErrors, expectAccessible, shownLines, tokenColor } from './helpers.js';

test('Mail and Support consume the same conversation styles and preserve their variants', async ({ page }) => {
  for (const [path, listName, variant] of [
    ['/', 'Messages', 'filled'],
    ['/support.html', 'Conversations', 'quiet'],
  ]) {
    await page.goto(path);
    const list = page.getByRole('list', { name: listName, exact: true });
    await expect(list).toHaveClass(/f-item-list/);
    const rows = list.getByRole('button');
    await expect(rows.first()).toHaveClass(/f-item-row/);
    expect(await rows.evaluateAll(elements => elements.every(element => element.parentElement.tagName === 'LI'))).toBe(
      true,
    );
    if (variant === 'filled') await expect(rows.first()).toHaveClass(/f-item-row--filled/);
    else await expect(rows.first()).not.toHaveClass(/f-item-row--filled/);
    await page.addStyleTag({ content: '.f-item-row { --f-item-row-radius: 17px; }' });
    await expect(rows.first()).toHaveCSS('border-radius', '17px');
  }
});

test('conversation activation keeps its native button contract and independent checkbox value', async ({ page }) => {
  await page.goto('/components.html');
  const specimen = page.locator('#component-item-row');
  const row = specimen.getByRole('button', { name: /Sophie Chen/ });
  const selection = specimen.getByRole('checkbox', { name: 'Select this conversation for a bulk action' });
  await selection.check();
  await row.focus();
  await page.keyboard.press('Enter');
  await expect(row).toHaveAttribute('aria-current', 'true');
  await expect(selection).toBeChecked();
  await page.keyboard.press('Space');
  await expect(row).not.toHaveAttribute('aria-current', 'true');
  await expect(selection).toBeChecked();
  await selection.uncheck();
  await expect(row).not.toHaveAttribute('aria-current', 'true');
  await expect(row.locator('input, a, button')).toHaveCount(0);
});

test('the shared attachment retains a real native download', async ({ page }) => {
  await page.goto('/components.html');
  const link = page.locator('#component-attachment').getByRole('link', { name: /design notes/ });
  const downloaded = page.waitForEvent('download');
  await link.click();
  const file = await downloaded;
  expect(file.suggestedFilename()).toBe('fruitui-design-notes.txt');
  expect(await file.failure()).toBeNull();
});

test.describe('standalone CSS patterns', () => {
  test.use({ javaScriptEnabled: false });

  for (const appearance of ['light', 'dark']) {
    test(`work without example styles or JavaScript in ${appearance} appearance at 320px`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 950 });
      await page.emulateMedia({ colorScheme: appearance });
      await loadStandalone(page);
      await expect(page.locator('html')).toHaveCSS('color-scheme', appearance);
      await expect(page.locator('.f-item-row__preview').first()).toHaveCSS('-webkit-line-clamp', '2');
      await expect(page.locator('.f-item-row__title').first()).toHaveCSS('text-overflow', 'ellipsis');
      const row = page.getByRole('button', { name: /Sophie/ });
      await row.focus();
      await expect(row).toBeFocused();
      await expect(row).toHaveCSS('outline-style', 'solid');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      // Filled accent deliberately stays the same in both palettes. The quiet
      // row uses the changing selection surface and verifies live CSS switching.
      const quiet = page.getByRole('button', { name: /Quiet current row/ });
      const before = await quiet.evaluate(element => getComputedStyle(element).backgroundColor);
      await page.emulateMedia({ colorScheme: appearance === 'light' ? 'dark' : 'light' });
      await expect(page.locator('html')).toHaveCSS('color-scheme', appearance === 'light' ? 'dark' : 'light');
      await expect(quiet).not.toHaveCSS('background-color', before);
    });
  }
});

for (const appearance of ['light', 'dark']) {
  test(`standalone patterns meet accessibility checks in ${appearance} appearance`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 950 });
    await page.emulateMedia({ colorScheme: appearance });
    await loadStandalone(page);
    await expect(page.locator('html')).toHaveCSS('color-scheme', appearance);
    await expectAccessible(page);
  });
}

async function loadStandalone(page) {
  // Serve a fresh document with only package CSS: no showcase stylesheet,
  // Alpine, or other application scripts. Axe scans use a JS-enabled browser;
  // the separate CSS-only checks explicitly disable browser JavaScript.
  await page.route('**/patterns-fixture', route =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html lang="en" class="fruit-ui"><head><title>Patterns</title><link rel="stylesheet" href="/src/fruitui.css"></head><body><main style="padding:16px">
        <h1>Conversations</h1><ul class="f-item-list" role="list" aria-label="Conversations">
        <li><button class="f-item-row f-item-row--filled" type="button" aria-current="true">
          <span class="f-avatar f-item-row__leading" aria-hidden="true">SC</span>
          <span class="f-item-row__top"><span class="f-item-row__title">Sophie with a very long sender name that should truncate</span><span class="f-item-row__time">10:42</span></span>
          <span class="f-item-row__subtitle">A long conversation subject that should stay on one line</span>
          <span class="f-item-row__preview">A long preview that explains a conversation across multiple lines and remains within the available space on a small screen.</span>
          <span class="f-item-row__meta">Work Mailbox</span>
        </button></li><li><button class="f-item-row" type="button" aria-current="true"><span class="f-item-row__title">Quiet current row</span><span class="f-item-row__preview">A softer current state.</span></button></li></ul>
        <a class="f-attachment" href="/attachments/fruitui-design-notes.txt" download><span class="f-attachment__body">design-notes-with-a-very-long-filename-that-must-wrap.txt<small class="f-attachment__detail">Text document</small></span></a>
        <div class="f-empty-state"><h2 class="f-empty-state__title">No results</h2><p class="f-empty-state__description">Try another search.</p><div class="f-empty-state__actions"><button class="f-button" type="button">Clear Filters</button></div></div>
        </main></body></html>`,
    }),
  );
  await page.goto('/patterns-fixture');
}

test('named dialogs and the toaster respond to browser events without Livewire', async ({ page }) => {
  await page.goto('/components.html');
  await expect
    .poll(() =>
      page.getByRole('button', { name: 'Open Named Dialog' }).evaluate(button => !!button.parentElement._x_dataStack),
    )
    .toBe(true);
  await page.getByRole('button', { name: 'Open Named Dialog' }).click();
  const dialog = page.getByRole('dialog', { name: 'Archive this conversation?' });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate(element => element.matches(':modal'))).toBe(true);
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Show Toast' }).click();
  const toaster = page.getByRole('status').filter({ hasText: 'Conversation archived.' });
  await expect(toaster).toBeVisible();
  expect(await toaster.evaluate(element => element.matches(':popover-open'))).toBe(true);
  await page.evaluate(() =>
    window.dispatchEvent(new CustomEvent('fruit-dialog-open', { detail: { name: 'missing' } })),
  );
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('an initial toast action submits natively and is not reused for later notices', async ({ page }) => {
  await page.goto('http://127.0.0.1:5180/toast-action');
  const toaster = page.getByRole('status').filter({ hasText: 'Reply sent.' });
  await expect(toaster).toBeVisible();
  await expect(toaster.getByRole('button', { name: 'Undo' })).toBeVisible();
  await toaster.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('#received')).toContainText('"reply":"undo"');

  await page.goto('http://127.0.0.1:5180/toast-action');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fruit-toast', { detail: { message: 'Saved.' } })));
  await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden();
});

test('a toast action sent with a message closes the toast and runs once', async ({ page }) => {
  await page.goto('http://127.0.0.1:5180/toast-action');
  const send = (message, action) =>
    page.evaluate(
      async ({ message, action }) => {
        const { toast } = await import('http://127.0.0.1:5173/src/js/toast.js');
        window.undone ??= 0;
        const actions = {
          count: { label: 'Undo', run: () => window.undone++ },
          announce: { label: 'Undo', run: () => toast('Reopened.') },
          broken: { label: 'Undo' },
        };
        try {
          toast(message, action ? { action: actions[action] } : {});
        } catch (error) {
          return error.message;
        }
      },
      { message, action },
    );
  const toaster = page.locator('.f-toast');
  // Its own message shows: it listens.
  await expect(toaster).toBeVisible();

  await send('Conversation closed.', 'count');
  await expect(toaster).toContainText('Conversation closed.');
  // Only the message's own action shows, not the initial message's.
  await expect(toaster.locator('button[type="submit"]')).toBeHidden();
  await expect(toaster.getByRole('button', { name: 'Undo' })).toHaveCount(1);
  await toaster.getByRole('button', { name: 'Undo' }).click();
  await expect(toaster).toBeHidden();
  expect(await page.evaluate(() => window.undone)).toBe(1);

  // A toast the action sends stays, without the action.
  await send('Conversation closed.', 'announce');
  await toaster.getByRole('button', { name: 'Undo' }).click();
  await expect(toaster).toContainText('Reopened.');
  await expect(toaster.getByRole('button')).toHaveCount(0);

  // A later message without one hides it.
  await send('Conversation closed.', 'count');
  await send('Saved.');
  await expect(toaster).toContainText('Saved.');
  await expect(toaster.getByRole('button')).toHaveCount(0);
  expect(await page.evaluate(() => window.undone)).toBe(1);

  expect(await send('Conversation closed.', 'broken')).toContain('{ label, run }');
});

test('a toast announced while a modal dialog is open appears above it', async ({ page }) => {
  await page.goto('/components.html');
  await page.getByRole('button', { name: 'Open Named Dialog' }).click();
  await expect(page.getByRole('dialog', { name: 'Archive this conversation?' })).toBeVisible();
  await page.evaluate(() =>
    window.dispatchEvent(new CustomEvent('fruit-toast', { detail: { message: 'Above the dialog' } })),
  );
  const toast = page.getByRole('status').filter({ hasText: 'Above the dialog' });
  await expect(toast).toBeVisible();
  // Shown after the modal, the popover sits above it in the top layer. (Hit testing still targets the
  // dialog, because a modal makes the rest of the document inert.)
  expect(await toast.evaluate(element => element.matches(':popover-open'))).toBe(true);
});

test('a toast sits at the window’s bottom center', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/admin.html');
  const show = message =>
    page.evaluate(message => window.dispatchEvent(new CustomEvent('fruit-toast', { detail: { message } })), message);
  await show('Invitation sent');
  const toast = page.getByRole('status').filter({ hasText: 'Invitation sent' });
  await expect(toast).toBeVisible();
  let { x, y, width, height } = await toast.boundingBox();
  expect(x + width / 2).toBeCloseTo(640, 0);
  expect(800 - (y + height)).toBeCloseTo(24, 0);
  // --f-toast-bottom clears a bar of the application's own.
  await page.evaluate(() => document.documentElement.style.setProperty('--f-toast-bottom', '60px'));
  ({ y, height } = await toast.boundingBox());
  expect(800 - (y + height)).toBeCloseTo(60, 0);
  // On a phone, a long message wraps within the margins, in the middle.
  await page.setViewportSize({ width: 390, height: 844 });
  await show('Could not connect to the IMAP server for support@forma.example. Check the password.');
  const long = page.getByRole('status').filter({ hasText: 'IMAP' });
  await expect(long).toBeVisible();
  ({ x, width } = await long.boundingBox());
  expect(x).toBeGreaterThanOrEqual(16);
  expect(x + width).toBeLessThanOrEqual(374);
  expect(x + width / 2).toBeCloseTo(195, 0);
});

test('a toast shows above a composer, a save bar and dialog buttons at the bottom', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/admin.html');
  // Bars at the bottom of the window, as a chat, a settings page and a sheet have them.
  const below = (className, style) =>
    page.evaluate(
      async ({ className, style }) => {
        document.querySelector('#bar')?.remove();
        const bar = Object.assign(document.createElement('div'), { id: 'bar', className });
        bar.style.cssText = `position: fixed; inset: auto 0 0; ${style}`;
        bar.innerHTML =
          '<div class="f-composer__footer" style="position: absolute; inset: auto 0 0; height: 40px"></div>';
        document.body.append(bar);
        window.dispatchEvent(new CustomEvent('fruit-toast', { detail: { message: 'Closed' } }));
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        return Math.round(
          window.innerHeight - document.querySelector('.f-toast:popover-open').getBoundingClientRect().bottom,
        );
      },
      { className, style },
    );
  expect(await below('f-composer', 'height: 100px')).toBe(112);
  expect(await below('f-page__footer', 'height: 56px')).toBe(68);
  expect(await below('f-dialog__footer', 'height: 70px')).toBe(82);
  // Beside it, or above it: in nobody's way.
  expect(await below('f-composer', 'height: 100px; right: auto; width: 200px')).toBe(24);
  expect(await below('f-composer', 'height: 100px; bottom: 300px')).toBe(24);
  // One that fills the window: above its buttons.
  expect(await below('f-composer', 'height: 700px')).toBe(52);
});

test('a click or Escape closes a toast, unless it selects its text or a menu takes Escape', async ({ page }) => {
  await page.goto('/support.html');
  const show = message =>
    page.evaluate(message => window.dispatchEvent(new CustomEvent('fruit-toast', { detail: { message } })), message);
  const toast = page.getByRole('status').filter({ hasText: 'Starred' });
  await show('Starred');
  await toast.click();
  await expect(toast).toBeHidden();
  // Escape closes it from wherever focus is, unless a menu or dialog takes it first.
  await show('Starred');
  await page.locator('body').press('Escape');
  await expect(toast).toBeHidden();
  const filter = page.locator('.support-filter > summary');
  await filter.click();
  await show('Starred');
  await page.keyboard.press('Escape');
  await expect(page.locator('.support-filter')).not.toHaveAttribute('open', '');
  await expect(toast).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(toast).toBeHidden();
  // Selecting its text to copy leaves it open.
  await show('Could not connect to the IMAP server.');
  const error = page.getByRole('status').filter({ hasText: 'IMAP' });
  const box = await error.boundingBox();
  await page.mouse.move(box.x + 20, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 20, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  expect(await page.evaluate(() => String(window.getSelection()))).toContain('IMAP');
  await expect(error).toBeVisible();
});

test('print keeps the conversation and leaves application chrome off paper', async ({ page }) => {
  await page.goto('/support.html');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.support-sidebar')).toBeHidden();
  await expect(page.locator('.support-composer')).toBeHidden();
  await expect(page.locator('.f-workspace').first()).toHaveCSS('display', 'block');
  await expect(page.getByText('Beginning of this conversation')).toBeAttached();
  await expect(page.locator('.support-thread')).toBeVisible();
});

for (const [name, url, frame] of [
  ['Mail', '/', '#mail'],
  ['Support', '/support.html', '#support'],
  ['Chat', '/chat.html', '#chat'],
  ['Admin', '/admin.html', '#admin'],
  ['Widget', '/widget.html', '#widget'],
]) {
  test(`${name} switches between its responsive layout and a phone-sized preview`, async ({ page }) => {
    const errors = [];
    collectPageErrors(page, errors);
    await page.goto(url);
    const workspace = page.locator(frame);
    expect((await workspace.boundingBox()).width).toBeGreaterThan(900);
    await page.getByRole('radio', { name: 'Phone', exact: true }).check();
    await expect.poll(async () => Math.round((await workspace.boundingBox()).width)).toBe(390);
    expect((await workspace.boundingBox()).height).toBeLessThanOrEqual(820);
    expect(await workspace.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    await page.getByRole('radio', { name: 'Responsive', exact: true }).check();
    await expect.poll(async () => (await workspace.boundingBox()).width).toBeGreaterThan(900);
    expect(errors).toEqual([]);
  });
}

test('item links are real links with current state, and list items carry a checkbox and a trailing toggle', async ({
  page,
}) => {
  await page.goto('/components.html');
  const list = page.getByRole('list', { name: 'Linked conversations' });
  const link = list.getByRole('link', { name: /Jordan Lee/ });
  await expect(link).toHaveAttribute('href', '#component-item-row');
  await expect(link).toHaveAttribute('aria-current', 'page');
  await expect(link).toHaveCSS('text-decoration-line', 'none');
  // The list item draws the current background across the checkbox, the row and the toggle.
  const item = list.locator('li');
  await expect(item).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(link).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  const star = list.getByRole('button', { name: 'Star Jordan Lee' });
  const [title, toggle] = await Promise.all([link.locator('.f-item-row__title').boundingBox(), star.boundingBox()]);
  expect(Math.abs(title.y + title.height / 2 - (toggle.y + toggle.height / 2))).toBeLessThan(2);
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await expect(list.getByRole('checkbox', { name: 'Select Jordan Lee' })).not.toBeChecked();
});

test('the selection bar follows a script-set count and hides at zero', async ({ page }) => {
  await page.goto('/components.html');
  const card = page.locator('#component-selection-bar');
  const bar = card.getByRole('region', { name: 'Selected conversations' });
  await expect(bar.getByRole('status')).toHaveText('1 selected');
  await card.getByRole('checkbox', { name: 'Select Sophie Chen' }).check();
  await expect(bar.getByRole('status')).toHaveText('2 selected');
  await bar.getByRole('button', { name: 'Clear Selection' }).click();
  await expect(bar).toBeHidden();
  // Plain DOM scripts (jQuery included) set the attribute directly.
  await card.locator('.f-selection-bar').evaluate(element => (element.dataset.count = '3'));
  await expect(bar.getByRole('status')).toHaveText('3 selected');
});

test('a message overflow menu opens from its actions and keeps them visible while open', async ({ page }) => {
  await page.goto('/components.html');
  const message = page.locator('#component-message').getByRole('article', { name: 'Customer Message', exact: true });
  const actions = message.locator('.f-message__actions');
  const opacity = () => actions.evaluate(element => getComputedStyle(element).opacity);
  await message.hover();
  await message.getByRole('button', { name: 'More Actions' }).click();
  const menu = page.getByRole('menu', { name: 'More actions for Sophie Chen’s message' });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Show Original' })).toBeFocused();
  await page.mouse.move(0, 0);
  await expect.poll(opacity).toBe('1');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  // Header lines and thread events read as text beside the messages.
  await expect(message.locator('.f-message__headers')).toContainText('Cc: mia@studio-north.example');
  await expect(page.locator('#component-message .f-message-event')).toContainText(
    'Mia Patel assigned this to Alex Morgan',
  );
});

test('a thread separates messages, and sent, own, note and generated messages each look distinct', async ({ page }) => {
  await page.goto('/components.html');
  const card = page.locator('#component-thread');
  const entries = card.locator('.f-thread > li');
  await expect(entries).toHaveCount(7);
  const lines = await entries.evaluateAll(items => items.map(item => getComputedStyle(item).borderTopWidth));
  // Lines only between plain messages; events and cards sit without them.
  expect(lines).toEqual(['0px', '0px', '0px', '0px', '0px', '1px', '0px']);
  // The space between messages is larger than a blank line between paragraphs.
  const [question, answer] = await entries.evaluateAll(items =>
    items.slice(4, 6).map(item => item.querySelector('.f-message').getBoundingClientRect()),
  );
  expect(answer.top - question.bottom).toBeGreaterThanOrEqual(40);

  const style = (name, read) => card.getByRole('article', { name }).first().evaluate(read);
  const bar = element => {
    const before = getComputedStyle(element, '::before');
    return [before.borderInlineStartWidth, before.borderInlineStartColor];
  };
  // The bar is the accent, softened: it runs the message's whole length.
  const accent = await page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.color = 'color-mix(in srgb, var(--f-accent) 55%, transparent)';
    document.querySelector('.fruit-ui body, body').append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  // Sent: your own in the accent, a teammate's in a neutral color; customers have no bar.
  const [ownWidth, ownColor] = await style('Your reply', bar);
  const [teamWidth, teamColor] = await style('Reply from Mia Patel', bar);
  expect([ownWidth, teamWidth]).toEqual(['2px', '2px']);
  expect(ownColor).toBe(accent);
  expect(teamColor).not.toBe(accent);
  expect((await style('Customer Message', bar))[0]).toBe('0px');
  // Not sent: a yellow note and an indigo generated card, each named in its meta text.
  const background = element => getComputedStyle(element).backgroundColor;
  const note = await style('Internal Note', background);
  // A generated summary is compact: an icon and its text on the generated tint, named for screen readers.
  const summary = card.locator('.f-generated');
  const generated = await summary.evaluate(background);
  expect(new Set([note, generated, 'rgba(0, 0, 0, 0)']).size).toBe(3);
  await expect(summary).toContainText('Studio North moved to the Team plan with annual billing.');
  await expect(summary.locator('.f-sr-only')).toHaveText('Summary');
  await expect(summary.locator('svg')).toHaveAttribute('aria-hidden', 'true');
});

test('a long name or address in a message heading wraps beside the time', async ({ page }) => {
  await page.goto('/components.html');
  const outside = await page.evaluate(() => {
    const host = document.createElement('div');
    host.style.cssText = 'width: 260px; position: relative';
    document.querySelector('#component-message .fruit-ui, .fruit-ui').append(host);
    const author = 'maximiliana.featherstonehaugh-cholmondeley@customer-service.example';
    const found = [];
    for (const layout of ['stacked', 'inline']) {
      host.innerHTML = `<article class="f-message${layout === 'stacked' ? ' f-message--stacked' : ''}"><span class="f-message__avatar"><span class="f-avatar">M</span></span><header class="f-message__header"><div class="f-message__identity"><strong class="f-message__author"><a href="#">${author}</a></strong><span class="f-message__meta">Assigned to Wilhelmina Featherstonehaugh-Cholmondeley van der Westhuizen</span></div><time class="f-message__time">Just now</time></header><div class="f-message__body">Hello</div><div class="f-message__actions" role="group" aria-label="Actions"><button class="f-button f-button--icon">…</button></div></article>`;
      const edge = host.getBoundingClientRect().right;
      const time = host.querySelector('time').getBoundingClientRect();
      for (const part of host.querySelectorAll('.f-message__author, .f-message__meta')) {
        const range = document.createRange();
        range.selectNodeContents(part);
        for (const line of range.getClientRects()) {
          if (line.right > edge + 1) found.push(`${layout} ${part.className} leaves the message`);
          if (
            line.right > time.left + 1 &&
            line.left < time.right &&
            line.bottom > time.top + 2 &&
            line.top < time.bottom - 2
          )
            found.push(`${layout} ${part.className} runs into the time`);
        }
      }
      if (time.height > 24) found.push(`${layout} the time wraps`);
    }
    host.remove();
    return found;
  });
  expect(outside).toEqual([]);
});

test('the Support thread lists its entries newest first without a line before the first', async ({ page }) => {
  await page.goto('/support.html');
  const first = page.locator('.support-thread .f-thread > li').filter({ visible: true }).first();
  await expect(first).toBeVisible();
  // The newest entry leads and the opening message ends the thread, above the start divider. The
  // summary of where it stands heads the conversation, under the subject, not the thread.
  await expect(first.locator('.f-generated')).toHaveCount(0);
  await expect(page.locator('.support-conversation-heading .f-generated')).toContainText(
    'Studio North moved to the Team plan',
  );
  await expect(page.locator('.support-thread .f-thread > li').last()).toContainText('Hi there');
  expect(
    await page.locator('.support-thread').evaluate(thread => thread.lastElementChild.matches('.support-thread-start')),
  ).toBe(true);
  expect(
    await page
      .locator('.support-conversation-content')
      .evaluate(
        content =>
          content.querySelector('.f-composer').compareDocumentPosition(content.querySelector('.support-thread')) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ),
  ).toBeTruthy();
  expect(await first.evaluate(element => getComputedStyle(element).borderTopWidth)).toBe('0px');
  await page.locator('#support-reply').fill('Happy to help.');
  await page.getByRole('button', { name: 'Send Reply' }).click();
  // Newest first: the reply just sent leads the thread, below the composer.
  await expect(page.locator('.support-thread .f-message--outgoing').first()).toContainText('Happy to help.');
});

test('a thread event shows its actions on hover or focus and keeps them while their menu is open', async ({ page }) => {
  await page.goto('/components.html');
  const event = page.locator('#component-message-event .f-message-event').first();
  const actions = event.getByRole('group', { name: 'Event actions' });
  const opacity = () => actions.evaluate(element => getComputedStyle(element).opacity);
  await page.mouse.move(0, 0);
  await expect.poll(opacity).toBe('0');
  // The actions keep the line its own height.
  const plain = await page.locator('#component-message-event .f-message-event').nth(1).boundingBox();
  expect((await event.boundingBox()).height).toBeLessThanOrEqual(plain.height + 1);
  await event.hover();
  await expect.poll(opacity).toBe('1');
  await event.getByRole('button', { name: 'More Actions' }).click();
  await expect(page.getByRole('menuitem', { name: 'Outgoing Emails' })).toBeFocused();
  await page.mouse.move(0, 0);
  await expect.poll(opacity).toBe('1');
  await page.keyboard.press('Escape');
});

test('toast tones lead with an icon, announce errors assertively and keep them twice as long', async ({ page }) => {
  await page.clock.install();
  await page.goto('/components.html');
  const toast = page.locator('#component-toast .f-toast[x-data]');
  const card = page.locator('#component-toast');
  const icon = () => toast.evaluate(element => getComputedStyle(element, '::before').content);

  await card.getByRole('button', { name: 'Error' }).click();
  await expect(toast).toHaveText('Could not connect to the IMAP server.');
  await expect(toast).toHaveAttribute('data-tone', 'danger');
  await expect(toast).toHaveAttribute('aria-live', 'assertive');
  expect(await icon()).toBe('""');
  // The default 4 seconds have passed; an error is still showing until 8.
  await page.mouse.move(0, 0);
  await page.clock.runFor(6000);
  await expect(toast).toBeVisible();
  await page.clock.runFor(2500);
  await expect(toast).toBeHidden();

  await card.getByRole('button', { name: 'Success' }).click();
  await expect(toast).toHaveAttribute('data-tone', 'success');
  await expect(toast).toHaveAttribute('aria-live', 'polite');
  await card.getByRole('button', { name: 'Show Toast' }).click();
  await expect(toast).toHaveText('Conversation archived.');
  await expect(toast).not.toHaveAttribute('data-tone');
  expect(await icon()).toBe('none');
});

test('the confirmer asks once per request and answers each in turn', async ({ page }) => {
  await page.goto('/components.html');
  const card = page.locator('#component-confirm');
  const answer = card.getByRole('status');
  const dialog = page.getByRole('alertdialog');

  await card.getByRole('button', { name: 'Delete Conversation…' }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleName('Delete this conversation?');
  await expect(dialog).toHaveAccessibleDescription('It moves to Trash, where it stays for 30 days.');
  // A destructive question starts on Cancel, so Enter never deletes by accident.
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await expect(dialog.getByRole('button', { name: 'Delete' })).toHaveClass(/f-button--danger/);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(answer).toHaveText('Kept.');

  await card.getByRole('button', { name: 'Delete Conversation…' }).click();
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(answer).toHaveText('Deleted.');

  // Any other question starts on its action; without a message there is no description.
  await card.getByRole('button', { name: 'Mark All as Read…' }).click();
  await expect(dialog.getByRole('button', { name: 'Mark as Read' })).toBeFocused();
  await expect(dialog.getByRole('button', { name: 'Mark as Read' })).toHaveClass(/f-button--primary/);
  await expect(dialog.locator('.f-confirm__message')).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(answer).toHaveText('All read.');

  // Requests made together (here through the outlet's own event) wait their turn and resolve in order.
  const answers = page.evaluate(() => {
    const ask = title =>
      new Promise(resolve =>
        window.dispatchEvent(
          new CustomEvent('fruit-confirm', { detail: { title, message: '', tone: 'default', resolve } }),
        ),
      );
    return Promise.all([ask('First?'), ask('Second?')]);
  });
  await expect(dialog).toHaveAccessibleName('First?');
  await dialog.getByRole('button', { name: 'OK' }).click();
  await expect(dialog).toHaveAccessibleName('Second?');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  expect(await answers).toEqual([true, false]);
});

test('each question starts with its buttons ready, even after a page’s script marked one busy', async ({ page }) => {
  await page.goto('/components.html');
  const card = page.locator('#component-confirm');
  const answer = card.getByRole('status');
  const dialog = page.getByRole('alertdialog');
  // A page's own script marks a submitting form's button busy until the next page, as many do; the
  // confirmer answers through its form (method="dialog"), which leaves nothing.
  await page.evaluate(() =>
    document.addEventListener('submit', event => event.submitter?.setAttribute('aria-busy', 'true')),
  );
  await card.getByRole('button', { name: 'Delete Conversation…' }).click();
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(answer).toHaveText('Deleted.');
  // The next question isn't stuck: its buttons are ready, and its action answers.
  const next = page.evaluate(
    () =>
      new Promise(resolve =>
        window.dispatchEvent(
          new CustomEvent('fruit-confirm', {
            detail: { title: 'Delete another?', message: '', confirm: 'Delete', tone: 'danger', resolve },
          }),
        ),
      ),
  );
  await expect(dialog).toHaveAccessibleName('Delete another?');
  await expect(dialog.getByRole('button', { name: 'Delete' })).not.toHaveAttribute('aria-busy');
  await dialog.getByRole('button', { name: 'Delete' }).click();
  expect(await next).toBe(true);
});

test('without a confirmer on the page, confirm() asks with the browser', async ({ page }) => {
  await page.route('**/confirm-fixture', route =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html lang="en" class="fruit-ui"><body><button x-data
        @click="$confirm({ title: 'Leave this page?', message: 'Your draft is kept.' }).then(confirmed => $el.dataset.answer = confirmed)">Leave</button></body></html>`,
    }),
  );
  await page.goto('/confirm-fixture');
  for (const path of ['build/livewire.global.js', 'node_modules/alpinejs/dist/cdn.min.js'])
    await page.addScriptTag({ path: fileURLToPath(new URL(`../../${path}`, import.meta.url)) });
  const asked = [];
  page.once('dialog', dialog => {
    asked.push(dialog.message());
    dialog.accept();
  });
  await page.getByRole('button', { name: 'Leave' }).click();
  await expect(page.getByRole('button', { name: 'Leave' })).toHaveAttribute('data-answer', 'true');
  expect(asked).toEqual(['Leave this page?\n\nYour draft is kept.']);
  // Dialogs from script: html or url, a size, and promises for the content and the answer.
  const opened = await page.evaluate(async () => {
    const shown = window.FruitUI.dialog({ title: 'Outgoing Emails', html: '<p>Sent at 10:42</p>', size: 'large' });
    const body = await shown.loaded;
    const result = { text: body.textContent, large: shown.element.classList.contains('f-dialog--large') };
    shown.close('done');
    result.closed = await shown.closed;
    result.removed = !shown.element.isConnected;
    return result;
  });
  expect(opened).toEqual({ text: 'Sent at 10:42', large: true, closed: 'done', removed: true });
  expect(
    await page.evaluate(() => {
      try {
        window.FruitUI.dialog({ title: 'Nothing' });
      } catch (error) {
        return error.message;
      }
    }),
  ).toBe('FruitUI dialog needs either html or url.');
  // Code outside Alpine uses the same helpers through the global build.
  page.once('dialog', dialog => dialog.dismiss());
  expect(await page.evaluate(() => window.FruitUI.confirm({ title: 'Discard draft?', tone: 'danger' }))).toBe(false);
  expect(
    await page.evaluate(
      () =>
        new Promise(resolve => {
          window.addEventListener('fruit-toast', event => resolve(event.detail), { once: true });
          window.FruitUI.toast('Saved.', { tone: 'success' });
        }),
    ),
  ).toEqual({ message: 'Saved.', tone: 'success' });
  // Invalid requests fail loudly; Alpine reports expression errors as page errors.
  const errors = [];
  collectPageErrors(page, errors);
  await page.evaluate(() => {
    for (const expression of [
      "$confirm({ title: 'Go?', tone: 'loud' })",
      "$confirm({ message: 'No title' })",
      "$toast('Hi', { tone: 'loud' })",
    ])
      window.Alpine.evaluate(document.body, expression);
  });
  await expect
    .poll(() => errors.join(' '))
    .toMatch(/confirm tone must be one of[\s\S]*needs a title[\s\S]*toast tone must be one of/);
});

test('a copy button copies its value, confirms in place and reports failures', async ({ page }) => {
  await page.addInitScript(() => {
    window.copied = [];
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async text => {
          if (window.failCopy) throw new Error('Denied');
          window.copied.push(text);
        },
      },
    });
  });
  await page.clock.install();
  await page.goto('/components.html');
  const card = page.locator('#component-copy-button');
  const invite = card.getByRole('button', { name: 'Copy Invite Link' });
  const status = value => card.locator(`.f-copy:has([data-fruit-copy="${value}"])`).getByRole('status');
  const events = [];
  await page.exposeFunction('copiedEvent', value => events.push(value));
  await card.evaluate(element =>
    element.addEventListener('fruit-copied', event => window.copiedEvent(event.detail.value)),
  );

  await invite.click();
  expect(await page.evaluate(() => window.copied)).toEqual(['https://forma.example/invite/7f3a']);
  await expect(card.getByRole('button', { name: 'Copied' })).toBeVisible();
  await expect(status('https://forma.example/invite/7f3a')).toHaveText('Copied');
  await expect.poll(() => events).toEqual(['https://forma.example/invite/7f3a']);
  await page.clock.runFor(2100);
  await expect(invite).toBeVisible();
  await expect(status('https://forma.example/invite/7f3a')).toHaveText('');

  // An icon button keeps its name and swaps its icon.
  const secret = card.getByRole('button', { name: 'Copy webhook secret' });
  await secret.press('Enter');
  expect(await page.evaluate(() => window.copied.at(-1))).toBe('whsec_7f3a91c2b8');
  await expect(secret.locator('.f-copy__done-icon')).toBeVisible();
  await expect(secret.locator('.f-copy__icon')).toBeHidden();

  await page.evaluate(() => (window.failCopy = true));
  await card.getByRole('button', { name: 'Copy Number' }).click();
  await expect(status('#1042')).toHaveText('Could not copy');
  await expect(card.getByRole('button', { name: 'Copy Number' })).toBeVisible();
});

test('a Field label slot with markup still names its control', async ({ page }) => {
  await page.goto('/components.html');
  const field = page.locator('#component-field').getByRole('textbox', { name: 'Type DELETE to confirm' });
  await expect(field).toHaveAccessibleDescription('This removes the workspace for everyone.');
  await page.locator('#component-field').getByText('DELETE', { exact: true }).click();
  await expect(field).toBeFocused();
});

test('a selectable list selects with modifier clicks and keys and the header swaps to the selection bar', async ({
  page,
}) => {
  await page.goto('/components.html');
  const card = page.locator('#component-list-header');
  const row = name => card.getByRole('button', { name: new RegExp(name) });
  const bar = card.getByRole('region', { name: 'Selected conversations' });
  const values = () =>
    card.locator('input[type=checkbox]').evaluateAll(boxes => boxes.filter(box => box.checked).map(box => box.value));
  const select = card.getByRole('button', { name: 'Select', exact: true });

  await row('Emma Thompson').click({ modifiers: ['ControlOrMeta'] });
  expect(await values()).toEqual(['1042', '1040']);
  await expect(bar.getByRole('status')).toHaveText('2 selected');
  await expect(select).toBeHidden();
  await row('Jordan Lee').click({ modifiers: ['ControlOrMeta'] });
  await row('Emma Thompson').click({ modifiers: ['ControlOrMeta'] });
  expect(await values()).toEqual(['1042', '1041']);
  await row('Daniel Brooks').click({ modifiers: ['Shift'] });
  expect(await values()).toEqual(['1042', '1041', '1040', '1039']);
  await expect(row('Daniel Brooks')).toBeFocused();
  // Checked items take the current highlight.
  const background = name => row(name).evaluate(button => getComputedStyle(button.closest('li')).backgroundColor);
  expect(await background('Daniel Brooks')).not.toBe('rgba(0, 0, 0, 0)');
  await page.keyboard.press('Escape');
  expect(await values()).toEqual([]);
  await expect(select).toBeVisible();
  // Outside select mode the checkboxes take no Tab stop; the optional Select toggle gives them one.
  const tabStops = () =>
    card.locator('input[type=checkbox]').evaluateAll(boxes => boxes.map(box => box.getAttribute('tabindex')));
  expect(new Set(await tabStops())).toEqual(new Set(['-1']));
  await select.click();
  expect(new Set(await tabStops())).toEqual(new Set([null]));
  await select.click();

  await row('Jordan Lee').focus();
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  expect(await values()).toEqual(['1041', '1040', '1039']);
  await page.keyboard.press('Shift+ArrowUp');
  expect(await values()).toEqual(['1041', '1040']);
  await page.keyboard.press('ControlOrMeta+a');
  expect(await values()).toEqual(['1042', '1041', '1040', '1039']);
  // A plain click clears the selection; the row then acts as usual.
  await row('Sophie Chen').click();
  expect(await values()).toEqual([]);

  // Select shows the checkboxes, and a plain click toggles.
  const shown = () =>
    card
      .locator('.f-check')
      .first()
      .evaluate(label => label.getBoundingClientRect().width > 1);
  expect(await shown()).toBe(false);
  await select.click();
  await expect(select).toHaveAttribute('aria-pressed', 'true');
  expect(await shown()).toBe(true);
  await row('Jordan Lee').click();
  expect(await values()).toEqual(['1041']);
  await card.getByRole('button', { name: 'Clear Selection' }).click();
  await select.click();
  expect(await shown()).toBe(false);
  // Outside select mode Tab passes the checkboxes by, so they never show: the rows' keys select.
  await row('Sophie Chen').focus();
  await page.keyboard.press('Shift+Tab');
  await expect(card.getByRole('checkbox', { name: 'Select Sophie Chen' })).not.toBeFocused();
  expect(await shown()).toBe(false);
});

test('a link opens its content in a loaded dialog that closes, cleans up and returns focus', async ({ page }) => {
  let release;
  const delayed = new Promise(resolve => (release = resolve));
  await page.route('**/fragments/merge-conversation.html', async route => {
    await delayed;
    await route.continue();
  });
  await page.goto('/components.html');
  const card = page.locator('#component-remote-dialog');
  const trigger = card.getByRole('link', { name: 'Merge Conversation…' });
  const loadedEvents = [];
  await page.exposeFunction('dialogLoaded', url => loadedEvents.push(url));
  await page.evaluate(() =>
    document.addEventListener('fruit-dialog-loaded', event => window.dialogLoaded(event.detail.url)),
  );
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Merge Conversation' });
  await expect(dialog).toBeVisible();
  // While loading: a busy body with a skeleton and a polite status.
  await expect(dialog.locator('.f-dialog__body')).toHaveAttribute('aria-busy', 'true');
  await expect(dialog.getByRole('status')).toHaveText('Loading…');
  release();
  await expect(dialog.getByRole('combobox', { name: 'Merge Into' })).toBeVisible();
  await expect(dialog.locator('.f-dialog__body')).not.toHaveAttribute('aria-busy');
  expect(loadedEvents).toEqual(['fragments/merge-conversation.html']);
  // The content's trailing footer becomes the dialog's own, outside the scrolling body.
  expect(await dialog.evaluate(element => element.lastElementChild.matches('.f-dialog__footer'))).toBe(true);
  await dialog.getByRole('combobox', { name: 'Merge Into' }).selectOption('1041');
  await dialog.getByRole('button', { name: 'Merge' }).click();
  await expect(page.locator('#component-toast .f-toast[x-data]')).toHaveText('Merged into #1041.');
  // Closing removes the dialog from the page.
  expect(await page.evaluate(() => document.querySelectorAll('dialog[aria-labelledby^="fruit-dialog"]').length)).toBe(
    0,
  );
  await expect(trigger).toBeFocused();

  // Content supplied as HTML; Escape and the close button close it.
  await card.getByRole('button', { name: 'Keyboard Shortcuts' }).click();
  const shortcuts = page.getByRole('dialog', { name: 'Keyboard Shortcuts' });
  await expect(shortcuts).toContainText('Select a Range');
  await page.keyboard.press('Escape');
  await expect(shortcuts).toHaveCount(0);
  await card.getByRole('button', { name: 'Keyboard Shortcuts' }).click();
  await shortcuts.getByRole('button', { name: 'Close' }).click();
  await expect(shortcuts).toHaveCount(0);
});

test('a viewer dialog keeps a long title in the window and closes on a click outside or Escape, even from a frame', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/components.html');
  const card = page.locator('#component-remote-dialog');
  const trigger = card.getByRole('button', { name: 'Preview Attachment' });
  const name = 'IMG_20261015_move_project_dialog_screenshot_for_the_workspace_migration_guide.png';
  await trigger.scrollIntoViewIfNeeded();
  await trigger.click();
  // Named by the whole title; on screen it stays on one line, cut, and the dialog stays in the window.
  const viewer = page.getByRole('dialog', { name });
  await expect(viewer).toBeVisible();
  const heading = viewer.getByRole('heading', { name });
  const layout = await viewer.evaluate(dialog => {
    const box = element => element.getBoundingClientRect();
    const title = dialog.querySelector('h2');
    const close = box(dialog.querySelector('[data-fruit-dialog-close]'));
    return {
      inWindow: box(dialog).left >= 0 && box(dialog).right <= innerWidth,
      scrollsSideways: dialog.scrollWidth > dialog.clientWidth,
      closeInside: close.left >= box(dialog).left && close.right <= box(dialog).right,
      oneLine: box(title).height < parseFloat(getComputedStyle(title).lineHeight) * 1.5,
      cut: title.scrollWidth > title.clientWidth,
    };
  });
  expect(layout).toEqual({ inWindow: true, scrollsSideways: false, closeInside: true, oneLine: true, cut: true });
  // Pointing at a cut title shows it in full.
  await heading.hover();
  await expect(heading).toHaveAttribute('title', name);
  // A click outside closes a viewer, and focus returns to the opener.
  await page.mouse.click(5, 5);
  await expect(viewer).toHaveCount(0);
  await expect(trigger).toBeFocused();

  // By default a click outside leaves a dialog open (it may hold input); Escape closes it.
  await card.getByRole('button', { name: 'Keyboard Shortcuts' }).click();
  const shortcuts = page.getByRole('dialog', { name: 'Keyboard Shortcuts' });
  await page.mouse.click(5, 5);
  await expect(shortcuts).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(shortcuts).toHaveCount(0);

  // Escape while focus is in a same-origin frame inside the dialog closes it too.
  await page.evaluate(async () => {
    const { dialog } = await import('/src/js/remote-dialog.js');
    dialog({
      title: 'merge-conversation.html',
      html: '<iframe src="fragments/merge-conversation.html" title="merge-conversation.html"></iframe>',
      size: 'large',
    });
  });
  const framed = page.getByRole('dialog', { name: 'merge-conversation.html' });
  await page.frameLocator('dialog iframe').getByRole('combobox').focus();
  await page.keyboard.press('Escape');
  await expect(framed).toHaveCount(0);

  // An authored header title wraps, even within a long word, instead of widening the dialog.
  const wrapped = await page.evaluate(name => {
    const dialog = document.createElement('dialog');
    dialog.className = 'f-dialog';
    dialog.innerHTML = `<header class="f-dialog__header"><h2>${name}</h2></header><div class="f-dialog__body"><p>Body</p></div>`;
    document.body.append(dialog);
    dialog.showModal();
    const title = dialog.querySelector('h2');
    const result = {
      scrollsSideways: dialog.scrollWidth > dialog.clientWidth,
      wraps: title.getBoundingClientRect().height > parseFloat(getComputedStyle(title).lineHeight) * 1.5,
    };
    dialog.remove();
    return result;
  }, name);
  expect(wrapped).toEqual({ scrollsSideways: false, wraps: true });
  expect(
    await page.evaluate(async () => {
      const { dialog } = await import('/src/js/remote-dialog.js');
      try {
        dialog({ title: 'Viewer', html: '<p></p>', closedBy: 'none' });
      } catch (error) {
        return error.message;
      }
    }),
  ).toBe('FruitUI dialog closedBy must be one of: closerequest, any.');
});

test('a valueless dialog attribute rendered by Blade still loads the link', async ({ page }) => {
  await page.goto('/components.html');
  await page.evaluate(() => {
    const link = document.querySelector('#component-remote-dialog a[data-fruit-dialog-url]');
    link.setAttribute('data-fruit-dialog-url', 'data-fruit-dialog-url');
  });
  await page.locator('#component-remote-dialog').getByRole('link', { name: 'Merge Conversation…' }).click();
  await expect(page.getByRole('dialog', { name: 'Merge Conversation' }).getByRole('combobox')).toBeVisible();
});

test('a loaded dialog that fails offers to try again', async ({ page }) => {
  let fail = true;
  await page.route('**/fragments/merge-conversation.html', route =>
    fail ? route.fulfill({ status: 500, body: 'Error' }) : route.continue(),
  );
  await page.goto('/components.html');
  await page.locator('#component-remote-dialog').getByRole('link', { name: 'Merge Conversation…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Merge Conversation' });
  await expect(dialog.getByRole('alert')).toHaveText('Could not load this content.');
  fail = false;
  await dialog.getByRole('button', { name: 'Try Again' }).click();
  await expect(dialog.getByRole('combobox', { name: 'Merge Into' })).toBeVisible();
});

test('a dialog rejects JSON and loads the fragment on retry', async ({ page }) => {
  let returnJson = true;
  await page.route('**/fragments/merge-conversation.html', route =>
    returnJson
      ? route.fulfill({ status: 200, contentType: 'application/json', body: '{"message":"Not a dialog"}' })
      : route.continue(),
  );
  await page.goto('/components.html');
  await page.evaluate(() => {
    window.dialogErrors = [];
    document.addEventListener('fruit-dialog-error', event =>
      window.dialogErrors.push({ reason: event.detail.reason, response: event.detail.response }),
    );
  });
  const trigger = page.locator('#component-remote-dialog').getByRole('link', { name: 'Merge Conversation…' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Merge Conversation' });
  await expect(dialog.getByRole('alert')).toHaveText('Could not load this content.');
  await expect(dialog).not.toContainText('Not a dialog');
  expect(await page.evaluate(() => window.dialogErrors[0])).toMatchObject({
    reason: 'content-type',
    response: { status: 200, redirected: false, contentType: 'application/json' },
  });
  returnJson = false;
  await dialog.getByRole('button', { name: 'Try Again' }).click();
  await expect(dialog.getByRole('combobox', { name: 'Merge Into' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('a dialog reports a followed redirect without embedding the destination', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright cannot fulfill a request with a redirect status in WebKit.');
  await page.route('**/fragments/merge-conversation.html', route =>
    route.fulfill({ status: 302, headers: { Location: '/dialog-login' }, body: '' }),
  );
  await page.route('**/dialog-login', route =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body><h1>Sign In</h1></body></html>' }),
  );
  await page.goto('/components.html');
  await page.evaluate(() => {
    window.dialogErrors = [];
    document.addEventListener('fruit-dialog-error', event =>
      window.dialogErrors.push({ reason: event.detail.reason, response: event.detail.response }),
    );
  });
  await page.locator('#component-remote-dialog').getByRole('link', { name: 'Merge Conversation…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Merge Conversation' });
  await expect(dialog.getByRole('alert')).toHaveText('Could not load this content.');
  await expect(dialog).not.toContainText('Sign In');
  const error = await page.evaluate(() => window.dialogErrors[0]);
  expect(error).toMatchObject({ reason: 'redirect', response: { status: 200, redirected: true } });
  expect(new URL(error.response.url).pathname).toBe('/dialog-login');
});

test('a dialog rejects a full HTML document at the requested URL', async ({ page }) => {
  await page.route('**/fragments/merge-conversation.html', route =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body><h1>Full Page</h1></body></html>' }),
  );
  await page.goto('/components.html');
  await page.evaluate(() => {
    window.dialogErrorReasons = [];
    document.addEventListener('fruit-dialog-error', event => window.dialogErrorReasons.push(event.detail.reason));
  });
  await page.locator('#component-remote-dialog').getByRole('link', { name: 'Merge Conversation…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Merge Conversation' });
  await expect(dialog.getByRole('alert')).toHaveText('Could not load this content.');
  await expect(dialog).not.toContainText('Full Page');
  expect(await page.evaluate(() => window.dialogErrorReasons)).toEqual(['document']);
});

test('a network failure keeps the dialog retryable and closeable', async ({ page }) => {
  let offline = true;
  await page.route('**/fragments/merge-conversation.html', route =>
    offline ? route.abort('failed') : route.continue(),
  );
  await page.goto('/components.html');
  await page.evaluate(() => {
    window.dialogErrors = [];
    document.addEventListener('fruit-dialog-error', event =>
      window.dialogErrors.push({ reason: event.detail.reason, response: event.detail.response }),
    );
  });
  const trigger = page.locator('#component-remote-dialog').getByRole('link', { name: 'Merge Conversation…' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Merge Conversation' });
  await expect(dialog.getByRole('alert')).toHaveText('Could not load this content.');
  expect(await page.evaluate(() => window.dialogErrors[0])).toEqual({ reason: 'network', response: null });
  offline = false;
  await dialog.getByRole('button', { name: 'Try Again' }).click();
  await expect(dialog.getByRole('combobox', { name: 'Merge Into' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('a thread reads in the reader’s language, the other language collapsed under its label', async ({ page }) => {
  await page.goto('/components.html');
  const emma = page.locator('#component-message').getByRole('article', { name: 'Customer message from Emma Thompson' });
  const specimen = emma.filter({ hasText: 'easiest way' });
  await expect(specimen.locator('.f-message__body')).toContainText('What’s the easiest way to move our projects');
  const original = specimen.locator('details.f-message__original');
  await expect(original).not.toHaveAttribute('open', '');
  await expect(original.locator('summary')).toHaveText('Translated from Danish');
  await expect(original.locator('.f-message__original-text')).toBeHidden();
  await original.locator('summary').click();
  await expect(original.locator('.f-message__original-text')).toHaveAttribute('lang', 'da');
  await expect(original.locator('.f-message__original-text')).toContainText('Hvad er den nemmeste måde');
  // The translate icon is gray, as the rest of the line: the accent is left for what is selected.
  const icon = await original.locator('.f-message__original-icon').evaluate(icon => ({
    color: getComputedStyle(icon).color,
    width: icon.getBoundingClientRect().width,
  }));
  expect(icon).toEqual({ color: await tokenColor(page, '--f-secondary'), width: 16 });
  // A message that wasn't translated says so on the same line, below it, with the reason folded away.
  const untranslated = emma.filter({ hasText: 'gather-studio.example' }).locator('details.f-message__original');
  await expect(untranslated.locator('summary')).toHaveText('Not translated');
  await expect(untranslated.getByText('The message has no text to translate.')).toBeHidden();
  expect(
    await untranslated.locator('.f-message__original-icon').evaluate(icon => icon.getBoundingClientRect().width),
  ).toBe(16);
  await untranslated.locator('summary').click();
  await expect(untranslated.getByText('The message has no text to translate.')).toBeVisible();
  await expect(untranslated.locator('.f-message__original-text')).not.toHaveAttribute('lang');

  await page.goto('/support.html');
  await page.locator('button.support-ticket', { hasText: 'Emma Thompson' }).click();
  const thread = page.getByRole('region', { name: 'Conversation history' });
  const messages = thread.locator('.support-message');
  // Emma's latest message: the translation is the message, the Danish original collapsed.
  const latest = messages.nth(0);
  await expect(latest.locator('.f-message__body')).toHaveText(
    'Thanks! Do our guests move too, or do we invite them again?',
  );
  await expect(latest.locator('.f-message__body')).not.toHaveAttribute('lang', /./);
  const summary = latest.getByRole('group').locator('summary');
  await expect(summary).toHaveText('Translated from Danish');
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(latest.locator('.f-message__original-text')).toHaveText(
    'Tak! Flytter vores gæster også med, eller skal vi invitere dem igen?',
  );
  // Alex's reply: what he wrote is the message, the version sent in Danish collapsed.
  const reply = messages.nth(1);
  await expect(reply.locator('.f-message__body')).toContainText('Open the project’s menu, choose Move Project');
  await expect(reply.locator('summary')).toHaveText('Sent in Danish');
  await expect(reply.locator('.f-message__original-text')).toBeHidden();
  await reply.locator('summary').click();
  await expect(reply.locator('.f-message__original-text')).toHaveAttribute('lang', 'da');
  await expect(reply.locator('.f-message__original-text')).toContainText('Åbn projektets menu');
  // The list previews the translation too.
  await expect(page.locator('button.support-ticket', { hasText: 'Emma Thompson' })).toContainText(
    'Thanks! Do our guests move too',
  );
});

test('a summary opens to its background, with the translation line’s quiet chevron', async ({ page }) => {
  await page.goto('/support.html');
  const summary = page.locator('.support-conversation-heading .f-generated');
  const details = summary.locator('details.f-disclosure--quiet');
  const toggle = details.locator('summary');
  await expect(toggle).toHaveText(
    'Studio North moved to the Team plan with annual billing. One guest invite link expired and needs to be sent again.',
  );
  await expect(details.locator('li')).toHaveCount(3);
  await expect(details.locator('li').first()).toBeHidden();
  const chevron = () => toggle.evaluate(element => getComputedStyle(element, '::after').maskImage);
  expect(await chevron()).toContain('m9 18');
  // The chevron is joined to the last word, on the summary's last line.
  const lines = await toggle.evaluate(element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const rects = [...range.getClientRects()];
    return {
      gap: element.getBoundingClientRect().bottom - rects.at(-1).bottom,
      line: parseFloat(getComputedStyle(element).lineHeight),
    };
  });
  // Alone on a line, the chevron would add a whole line below the text.
  expect(lines.gap).toBeLessThan(lines.line / 2);
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(details.locator('li').first()).toBeVisible();
  await expect(details.locator('li').first()).toHaveText(/^Sophie asked to bring all 12/);
  expect(await chevron()).toContain('m6 9');
  // What it reveals sits on the same bar as a message's original.
  const bar = await details.locator('ul').evaluate(element => getComputedStyle(element).borderInlineStartWidth);
  expect(bar).toBe('2px');
  // In a right-to-left page the closed chevron points left.
  await page.keyboard.press('Enter');
  await page.evaluate(() => (document.documentElement.dir = 'rtl'));
  expect(await chevron()).toContain('m15 18');
});

test('a picture in a message is a thumbnail where it sits, linked to the full image', async ({ page }) => {
  await page.goto('/support.html');
  await page.locator('button.support-ticket', { hasText: 'Maya Rodriguez' }).click();
  const message = page.getByRole('region', { name: 'Conversation history' }).locator('.support-message', {
    hasText: 'Maya Rodriguez',
  });
  const link = message.getByRole('link', { name: 'The export, with two files missing' });
  await expect(link).toHaveAttribute('href', 'attachments/export-missing-files.png');
  await expect(link).toHaveAttribute('target', '_blank');
  const image = link.locator('img');
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate(element => element.complete && element.naturalWidth)).toBe(640);
  const box = await image.boundingBox();
  // 120px tall with its border, the picture in proportion inside it.
  expect(box.height).toBeCloseTo(120, 0);
  expect((box.width - 2) / (box.height - 2)).toBeCloseTo(640 / 400, 2);
  // Where the text placed it: between the line that refers to it and the rest.
  const order = await message
    .locator('.f-message__body > p')
    .evaluateAll(paragraphs => paragraphs.map(p => (p.querySelector('img') ? 'image' : p.textContent.slice(0, 12))));
  expect(order).toEqual(['Hi,\n\nOur pro', 'image', 'We have a cl']);
  await expect(link).toHaveCSS('cursor', 'zoom-in');
});

for (const colorScheme of ['light', 'dark']) {
  test(`a summary’s background and translated messages’ originals are accessible in ${colorScheme} appearance`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/support.html');
    const thread = page.getByRole('region', { name: 'Conversation history' });
    await page.locator('.support-conversation-heading .f-generated summary').click();
    await expectAccessible(page, '.support-conversation-heading');
    await expectAccessible(page, '.support-thread');
    await page.locator('button.support-ticket', { hasText: 'Emma Thompson' }).click();
    await expectAccessible(page, '.support-thread');
    for (const summary of await thread.locator('.f-message__original > summary').all()) await summary.click();
    await thread.locator('.f-message__original > summary').first().focus();
    await expectAccessible(page, '.support-thread');
  });
}

test('a segmented control in a toolbar is named for assistive technology only', async ({ page }) => {
  await page.goto('/components.html');
  const group = page.locator('#component-segmented').getByRole('group', { name: 'Conversation Type' });
  await expect(group).toBeVisible();
  await expect(group.locator('legend')).toHaveCSS('position', 'absolute');
  await expect(group.getByRole('radio', { name: 'Email' })).toBeChecked();
});

test('a suggestion shows a skeleton while it is made, then the draft, its translation and actions', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/components.html');
  const card = page.locator('#component-suggestion .f-suggestion').first();
  await expect(card).toHaveRole('region');
  await expect(card).toHaveAccessibleName('AI draft');
  await expect(card.getByRole('button', { name: 'Insert into Reply' })).toBeVisible();
  await expect(card.locator('.f-suggestion__placeholder')).toBeHidden();
  await expect(card.locator('.f-suggestion__translation')).toHaveAttribute('lang', 'nl');
  await expect(card.locator('.f-suggestion__sources small').first()).toHaveText('forma.example/help');

  await card.getByRole('button', { name: 'Draft Again' }).click();
  await expect(card).toHaveAttribute('aria-busy', 'true');
  await expect(card.getByRole('status')).toHaveText('Waiting in the queue…');
  await expect(card.locator('.f-suggestion__placeholder')).toBeVisible();
  await expect(card.locator('.f-suggestion__body')).toBeHidden();
  await expect(card.locator('.f-suggestion__details')).toBeHidden();
  await expect(card.locator('.f-suggestion__status-spinner')).toBeVisible();
  await page.clock.runFor(1000);
  await expect(card.getByRole('status')).toHaveText('Drafting…');
  await page.clock.runFor(1600);
  await expect(card).toHaveAttribute('aria-busy', 'false');
  await expect(card.locator('.f-suggestion__body')).toBeVisible();
  await expect(card.getByRole('status')).toBeHidden();

  await card.getByRole('button', { name: 'Dismiss draft' }).click();
  await expect(card).toBeHidden();
});

test('a suggestion already where it is used shows its title and details, with nothing setting them apart', async ({
  page,
}) => {
  await page.goto('/components.html');
  const card = page.locator('#component-suggestion .f-suggestion').nth(1);
  await expect(card).toHaveRole('region');
  await expect(card).toHaveAccessibleName('AI draft');
  await expect(card.locator(':scope > *')).toHaveCount(2);
  await expect(card.locator('.f-suggestion__meta')).toHaveText('English · Medium confidence');
  await expect(card.locator('.f-suggestion__body, .f-suggestion__placeholder')).toHaveCount(0);
  const details = card.locator('.f-suggestion__details');
  await expect(details).toHaveCSS('border-top-style', 'none');
  await expect(details).toHaveCSS('padding-top', '0px');
  await expect(card.getByRole('link', { name: 'Inviting guests to a project' })).toBeVisible();
  // A card with its draft keeps the line above its details.
  await expect(page.locator('#component-suggestion .f-suggestion').first().locator('.f-suggestion__details')).toHaveCSS(
    'border-top-style',
    'solid',
  );
  // In a narrow card the meta wraps beside the title; the icon and Dismiss stay on the title's line.
  await page.setViewportSize({ width: 360, height: 800 });
  const middle = locator =>
    locator.evaluate(element => element.getBoundingClientRect().top + element.getBoundingClientRect().height / 2);
  const title = card.locator('.f-suggestion__title');
  expect((await card.locator('.f-suggestion__meta').boundingBox()).height).toBeGreaterThan(
    (await title.boundingBox()).height * 1.5,
  );
  expect(await middle(card.locator('.f-suggestion__icon'))).toBeCloseTo(await middle(title), 0);
  expect(await middle(card.locator('.f-suggestion__dismiss .f-button'))).toBeCloseTo(await middle(title), 0);
  await card.getByRole('button', { name: 'Dismiss draft details' }).click();
  await expect(card).toBeHidden();
});

test('long content shows its first lines until Show More, and content a line or two longer shows in full', async ({
  page,
}) => {
  await page.goto('/components.html');
  const long = page.locator('#component-more .f-more').first();
  const short = page.locator('#component-more .f-more').nth(1);
  const content = long.locator('.f-more__content');
  // Four lines of text, the last faded (a gap between paragraphs isn't a line), and a native button
  // that says it is collapsed.
  const more = long.getByRole('button', { name: 'Show More' });
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  expect((await shownLines(content)).shown).toBe(4);
  await expect(content).toHaveCSS('overflow-y', 'hidden');
  expect(
    await content.evaluate(element => getComputedStyle(element).maskImage || getComputedStyle(element).webkitMaskImage),
  ).toContain('linear-gradient');
  await more.press('Enter');
  const less = long.getByRole('button', { name: 'Show Less' });
  await expect(less).toHaveAttribute('aria-expanded', 'true');
  await expect(less).toBeFocused();
  expect(await content.evaluate(element => element.scrollHeight - element.clientHeight)).toBe(0);
  await expect(content).toHaveCSS('mask-image', 'none');
  await less.click();
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  // A phone shows two.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => (await shownLines(content)).shown).toBe(2);
  // Headings aren't among them: a suggestion's Notes heading shows with two notes under it.
  const notes = page.locator('#component-suggestion .f-suggestion').first().locator('.f-more__content');
  await expect.poll(async () => (await shownLines(notes)).shown).toBe(2);
  expect(
    await notes.evaluate(element => {
      const heading = element.querySelector('h4');
      return heading.getBoundingClientRect().bottom <= element.getBoundingClientRect().bottom;
    }),
  ).toBe(true);
  // --f-more-lines sets how many show, phones included (read when the content is measured: here, as
  // the width changes).
  await long.evaluate(element => element.style.setProperty('--f-more-lines', '3'));
  await page.setViewportSize({ width: 1000, height: 1100 });
  await expect.poll(async () => (await shownLines(content)).shown).toBe(3);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => (await shownLines(content)).shown).toBe(3);
  await page.setViewportSize({ width: 1440, height: 1100 });
  // A short one has no button; content that grows (a morph, a script) is measured again.
  await expect(short.locator('.f-more__toggle')).toBeHidden();
  expect(await short.locator('.f-more__content').evaluate(element => element.scrollHeight - element.clientHeight)).toBe(
    0,
  );
  await short
    .locator('.f-more__content')
    .evaluate(element => element.insertAdjacentHTML('beforeend', '<p>It works for seven days.</p>'.repeat(6)));
  await expect(short.getByRole('button', { name: 'Show More' })).toBeVisible();
});

test('a message history opens at its newest message and follows what the docked composer sends', async ({ page }) => {
  await page.goto('/components.html');
  const card = page.locator('#component-history');
  const history = card.getByRole('region', { name: 'Conversation with Sophie Chen' });
  await card.scrollIntoViewIfNeeded();
  const fromEnd = () => history.evaluate(element => element.scrollHeight - element.scrollTop - element.clientHeight);
  expect(await history.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
  await expect.poll(fromEnd).toBeLessThan(2);
  const reply = card.getByRole('textbox', { name: 'Message Sophie Chen' });
  await reply.fill('Glad to hear it.');
  await reply.press('Enter');
  await expect(history.getByText('Glad to hear it.')).toBeVisible();
  await expect.poll(fromEnd).toBeLessThan(2);
  await expect(reply).toHaveValue('');
  await history.evaluate(element => element.scrollTo({ top: 0 }));
  const jump = history.getByRole('button', { name: 'Jump to Latest' });
  await expect(jump).toBeVisible();
  await jump.click();
  await expect.poll(fromEnd).toBeLessThan(2);
  await expect(jump).toBeHidden();
  await expect(history).toBeFocused();
  // A chat sits on the grouped background, and so does the composer docked below it, apart from an
  // email thread on the plain surface; --f-history-background chooses another surface for both.
  const grouped = await tokenColor(page, '--f-grouped-background');
  const composer = card.locator('.f-composer');
  await expect(history).toHaveCSS('background-color', grouped);
  await expect(composer).toHaveCSS('background-color', grouped);
  await card.evaluate(element => element.style.setProperty('--f-history-background', 'rgb(1, 2, 3)'));
  await expect(history).toHaveCSS('background-color', 'rgb(1, 2, 3)');
  await expect(composer).toHaveCSS('background-color', 'rgb(1, 2, 3)');
  await card.evaluate(element => element.style.removeProperty('--f-history-background'));
  await expectAccessible(page, '#component-history');
});

test('a history whose content is replaced in place keeps following the newest message', async ({ page }) => {
  await page.goto('/components.html');
  const history = page.locator('#component-history').getByRole('region', { name: 'Conversation with Sophie Chen' });
  await history.scrollIntoViewIfNeeded();
  const fromEnd = () => history.evaluate(element => element.scrollHeight - element.scrollTop - element.clientHeight);
  await expect.poll(fromEnd).toBeLessThan(2);
  // As a template re-renders its groups: the content goes and returns longer. WebKit moves the
  // position to the top as the nodes go; reading it here makes every engine do the same.
  await history.evaluate(element => {
    const latest = element.querySelector(':scope > .f-history__latest');
    const content = [...element.children].filter(child => child !== latest);
    content.forEach(child => child.remove());
    if (element.scrollTop !== 0) throw new Error('The position should clamp to the top.');
    const arrival = Object.assign(document.createElement('p'), { textContent: 'A new message.' });
    arrival.style.minHeight = '120px';
    for (const child of [...content, arrival]) element.insertBefore(child, latest);
  });
  await expect.poll(fromEnd).toBeLessThan(2);
});

test('a bounded history keeps its visible message in place and lets a host load the actual latest page', async ({
  page,
}) => {
  await page.goto('/components.html');
  const card = page.locator('#component-history');
  await card.scrollIntoViewIfNeeded();
  const history = card.getByRole('region', { name: 'Conversation with Sophie Chen' });
  await history.evaluate(element => element.scrollTo({ top: 0 }));
  const anchor = history.locator('[data-fruit-history-anchor="yesterday-1"]');
  const top = () => anchor.evaluate(element => element.getBoundingClientRect().top);
  const before = await top();
  await history.getByRole('button', { name: 'Load earlier messages' }).click();
  await expect(history.getByText('I started the export this afternoon.')).toBeVisible();
  await expect.poll(top).toBeGreaterThan(before - 2);
  expect(Math.abs((await top()) - before)).toBeLessThan(2);

  const fromEnd = () => history.evaluate(element => element.scrollHeight - element.scrollTop - element.clientHeight);
  const jump = history.getByRole('button', { name: 'Jump to Latest' });
  await history.evaluate(element => element.scrollBy({ top: -50 }));
  await expect.poll(fromEnd).toBeGreaterThan(160);
  await expect(jump).toBeVisible();
  await history.evaluate(element =>
    element.addEventListener('fruit-history-latest', event => event.preventDefault(), { once: true }),
  );
  await jump.click();
  expect(await fromEnd()).toBeGreaterThan(160);
  await jump.click();
  await expect.poll(fromEnd).toBeLessThan(2);
});

test('an inline message keeps its time beside the name, and a run’s sent bar is unbroken', async ({ page }) => {
  await page.goto('/components.html');
  await page.evaluate(() => {
    const thread = document.createElement('ol');
    thread.className = 'f-thread f-thread--compact';
    thread.id = 'probe-thread';
    const message = (classes, meta, headers) =>
      `<li><article class="f-message ${classes}"><span class="f-avatar f-message__avatar">AB</span><header class="f-message__header"><span class="f-message__identity"><strong class="f-message__author">Ana</strong> <small class="f-message__meta">${meta}</small>${headers ? `<span class="f-message__headers"><span>${headers}</span></span>` : ''}</span><time class="f-message__time">6 min ago</time></header><div class="f-message__body"><p>Hi</p></div></article></li>`;
    thread.innerHTML =
      message('', 'Customer', 'From: Android 16') +
      message('f-message--outgoing', 'You', '') +
      message('f-message--outgoing f-message--continued', 'You', '');
    document.querySelector('main, body').append(thread);
  });
  const [withHeaders, first, continued] = await page.locator('#probe-thread .f-message').all();
  const box = locator => locator.evaluate(element => element.getBoundingClientRect().toJSON());
  // A header line (From) goes below; the time stays on the name's line, right after the meta.
  const meta = await box(withHeaders.locator('.f-message__meta'));
  const time = await box(withHeaders.locator('.f-message__time'));
  const headers = await box(withHeaders.locator('.f-message__headers'));
  expect(Math.abs(time.top + time.height / 2 - (meta.top + meta.height / 2))).toBeLessThan(3);
  expect(time.left - meta.right).toBeLessThan(16);
  expect(headers.top).toBeGreaterThan(time.bottom - 1);
  // The bar of a run has square joins, without a gap.
  const bar = locator =>
    locator.evaluate(element => {
      const style = getComputedStyle(element, '::before');
      return { top: style.borderStartStartRadius, bottom: style.borderEndStartRadius };
    });
  expect((await bar(first)).bottom).toBe('0px');
  expect((await bar(continued)).top).toBe('0px');
  expect((await box(continued)).top - (await box(first)).bottom).toBeLessThan(1);
});

test('a composer’s message has no box: its text and an editor’s icons are on the composer’s edges', async ({
  page,
}) => {
  await page.goto('/components.html');
  const edges = form =>
    form.evaluate(element => {
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      return [box.left + parseFloat(style.paddingLeft), box.right - parseFloat(style.paddingRight)];
    });
  const textEdges = text =>
    text.evaluate(element => {
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      const inset = side => parseFloat(style[`padding${side}`]) + parseFloat(style[`border${side}Width`]);
      return [box.left + inset('Left'), box.right - inset('Right')];
    });
  const near = (actual, expected) =>
    actual.forEach((value, index) => expect(Math.abs(value - expected[index])).toBeLessThan(2));

  const plain = page.getByRole('form', { name: 'Composer preview' });
  const message = plain.getByRole('textbox', { name: 'Message to the Team' });
  near(await textEdges(message), await edges(plain));
  await expect(message).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
  await expect(message).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(message).toHaveCSS('resize', 'none');
  // An error shows in its message; the text keeps no box.
  await message.evaluate(element => element.setAttribute('aria-invalid', 'true'));
  await expect(message).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
  // The caret shows where typing goes.
  await message.focus();
  await expect(message).toHaveCSS('outline-style', 'none');

  const rich = page.getByRole('form', { name: 'Reply preview' });
  const editor = rich.locator('.f-editor');
  const surface = rich.locator('.tiptap');
  await expect(surface).toBeVisible();
  near(await textEdges(surface), await edges(rich));
  await expect(editor).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
  await expect(editor).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  // The toolbar's first icon lines up with the text; its button's padding is outside it.
  const icon = await rich
    .locator('.f-editor__toolbar svg')
    .first()
    .evaluate(svg => svg.getBoundingClientRect().left);
  near([icon], (await textEdges(surface)).slice(0, 1));
  await surface.click();
  await expect(editor).toHaveCSS('outline-style', 'none');

  // A long message grows up to half the window's height, then scrolls; a phone allows all of it, and
  // a chat's field keeps its few lines.
  await page.setViewportSize({ width: 1280, height: 1000 });
  for (let line = 0; line < 40; line++) await page.keyboard.press('Enter');
  const height = () => surface.evaluate(element => element.getBoundingClientRect().height);
  const { innerHeight } = await page.evaluate(() => ({ innerHeight: window.innerHeight }));
  expect(Math.abs((await height()) - innerHeight / 2)).toBeLessThan(2);
  expect(await surface.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
  await expect(message).toHaveCSS('max-height', `${innerHeight / 2}px`);
  const chat = page.locator('#component-history .f-composer__field .f-composer__input');
  await expect(chat).toHaveCSS('max-height', '160px');
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(message).toHaveCSS('max-height', `${viewport.height}px`);
    await expect(surface).toHaveCSS('max-height', `${viewport.height}px`);
    await expect(chat).toHaveCSS('max-height', '160px');
  }
});

test('a chat’s message field is one line that grows, with Send only on touch screens', async ({ page, browser }) => {
  await page.goto('/components.html');
  const card = page.locator('#component-history');
  const field = card.locator('.f-composer__field');
  const box = card.getByRole('textbox', { name: 'Message Sophie Chen' });
  const height = () => box.evaluate(element => element.getBoundingClientRect().height);
  const oneLine = await height();
  expect(oneLine).toBeLessThan(44);
  await expect(card.getByRole('button', { name: 'Send' })).toBeHidden();
  await expect(card.getByRole('button', { name: 'Attach Files' })).toBeVisible();
  // The field carries the focus ring for the borderless textarea inside it. Back from Attach Files
  // reaches it by keyboard without entering the history, which scrolls to show what takes focus.
  await card.getByRole('button', { name: 'Attach Files' }).focus();
  await page.keyboard.press('Shift+Tab');
  await expect(box).toBeFocused();
  await expect(field).not.toHaveCSS('outline-style', 'none');
  await expect(box).toHaveAccessibleDescription('Enter to send, Shift+Enter for a new line.');
  // Lines grow the field where the browser sizes fields to their content.
  if (await page.evaluate(() => CSS.supports('field-sizing', 'content'))) {
    await box.fill('One');
    await box.press('Shift+Enter');
    await box.pressSequentially('Two');
    expect(await height()).toBeGreaterThan(oneLine + 10);
  }
  // A touch screen shows Send.
  const context = await browser.newContext({ hasTouch: true, isMobile: browser.browserType().name() === 'chromium' });
  const touch = await context.newPage();
  await touch.goto('/components.html');
  await expect(touch.locator('#component-history').getByRole('button', { name: 'Send' })).toBeVisible();
  await context.close();
});

test('an item row’s subject takes one line, or as many as --f-item-row-subtitle-lines allows', async ({ page }) => {
  await page.goto('/components.html');
  const lines = await page.evaluate(() => {
    const row = document.createElement('button');
    row.className = 'f-item-row';
    row.style.width = '280px';
    row.innerHTML =
      '<span class="f-item-row__title">Sophie Chen</span><span class="f-item-row__subtitle">' +
      'A very long subject that tells the whole story of what happened with the invoice, the plan and the team'.repeat(
        2,
      ) +
      '</span>';
    document.querySelector('main').append(row);
    const subject = row.querySelector('.f-item-row__subtitle');
    const count = () =>
      Math.round(subject.getBoundingClientRect().height / parseFloat(getComputedStyle(subject).lineHeight));
    const one = count();
    row.style.setProperty('--f-item-row-subtitle-lines', '2');
    const two = count();
    const clipped = subject.scrollHeight > subject.clientHeight;
    row.remove();
    return { one, two, clipped };
  });
  expect(lines).toEqual({ one: 1, two: 2, clipped: true });
});
