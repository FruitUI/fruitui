import { test, expect } from '@playwright/test';
import { collectPageErrors } from './helpers.js';

// The Preact components (src/preact): the Blade components' markup and behaviours, drawn by a script.
test.beforeEach(async ({ page }) => {
  await page.route('**/preact-fixture', route =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html lang="en" class="fruit-ui"><head><link rel="stylesheet" href="/src/fruitui.css"><link rel="stylesheet" href="/src/editor.css"></head>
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
    'FruitUI AccentPicker value must be one of: blue, purple, pink, red, orange, yellow, green, graphite.',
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
    'FruitUI Composer placement must be one of: bottom, top.',
    'FruitUI Field layout must be one of: stacked, row, inline.',
    'FruitUI Select controlSize must be one of: regular, small.',
    'FruitUI TokenField search must be one of: local, server.',
    'FruitUI FloatingDisclosure placement must be one of: below, above.',
    'FruitUI Suggestion statusTone must be one of: neutral, working, warning, danger.',
    'FruitUI Editor mode must be one of: rich, markdown.',
    'FruitUI Editor formats is a list, or null for all.',
    'FruitUI Combobox search must be one of: local, server.',
    'FruitUI DateField type must be one of: date, datetime-local.',
    'FruitUI FormSection level must be one of: 2, 3, 4.',
    'FruitUI Notification needs an href.',
    'FruitUI Autocomplete trigger must be one or two punctuation characters, such as @ or :.',
    'FruitUI Workspace frame must be one of: card, fill.',
    'FruitUI Splitter needs aria-label or aria-labelledby.',
    'FruitUI splitter requires pane/flexible IDs, a --f- variable, positive bounds and start/end edge.',
    'FruitUI DrilldownColumn requires a title that names its level.',
    'FruitUI BackLink needs an href.',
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
  collectPageErrors(page, errors);
  await page.evaluate(() => window.fixture.unmount());
  await expect(page.locator('#root')).toBeEmpty();
  await page.keyboard.press('Shift+F10');
  await page.mouse.click(10, 10, { button: 'right' });
  await page.evaluate(() => window.fixture.mount());
  await page.getByRole('list', { name: 'Conversations' }).locator('li').nth(1).locator('a').click({ button: 'right' });
  await expect(page.getByRole('menu', { name: 'Row Actions' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a reply form draws its fields, tokens and editors with the Blade markup', async ({ page }) => {
  await page.evaluate(() => window.fixture.mountComposer());
  const form = page.locator('#composer');
  await expect(form).toHaveClass('f-composer f-composer--top');
  const to = form.locator('.f-field').nth(0);
  await expect(to).toHaveClass('f-field f-field--inline');
  await expect(to.locator('.f-help')).toHaveAttribute('id', 'to-description');
  await expect(form.locator('.f-error')).toHaveAttribute('id', 'status-error');
  await expect(form.locator('#status')).toHaveClass('f-input f-input--small');
  // The token field shows its first value as a token and adds what the user types.
  const tokens = to.locator('.f-token-field');
  await expect(tokens.locator('textarea')).toBeHidden();
  await expect(tokens.locator('.f-chip')).toHaveText(['ann@example.com']);
  const entry = tokens.getByPlaceholder('Add a recipient');
  await entry.fill('bob@example.com');
  await entry.press('Enter');
  await expect(tokens.locator('.f-chip')).toHaveText(['ann@example.com', 'bob@example.com']);
  await expect(tokens.locator('textarea')).toHaveValue('ann@example.com\nbob@example.com');
  expect(await page.evaluate(() => window.fixture.log)).toContain('to ann@example.com,bob@example.com');
  // The editor starts with its value, offers only its formats, and writes back to its textarea.
  const editor = form.locator('.f-editor').nth(0);
  await expect(editor).toHaveAttribute('data-fruit-formats', 'bold italic link');
  await expect(editor.locator('textarea#body')).toBeHidden();
  const surface = editor.locator('.f-editor__surface > .tiptap');
  await expect(surface).toHaveText('Hello');
  expect(
    await editor
      .locator('.f-editor__toolbar > button')
      .evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label'))),
  ).toEqual(['Bold', 'Italic', 'Link', 'Remove Formatting', 'Undo', 'Redo', 'Attach Files']);
  await surface.click();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.type(' there');
  await expect(editor.locator('textarea')).toHaveValue('<p>Hello there</p>');
  expect(await page.evaluate(() => window.fixture.log)).toContain('body <p>Hello there</p>');
  // Content requests from the application, as for a saved reply.
  await page.evaluate(() =>
    window.dispatchEvent(new CustomEvent('fruit-editor-set', { detail: { target: 'body', html: '<p>Thanks</p>' } })),
  );
  await expect(editor.locator('textarea')).toHaveValue('<p>Thanks</p>');
  // A chat's field without formats: no formatting button, Enter sends its form.
  const chat = form.locator('.f-editor--inline');
  await expect(chat.locator('[data-fruit-formatting]')).toHaveCount(0);
  await expect(chat.locator('textarea')).toHaveAttribute('aria-label', 'Chat message');
  await chat.locator('.tiptap').click();
  await page.keyboard.type('Hi');
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.fixture.log)).toContain('send ann@example.com,bob@example.com');
});

test('a floating disclosure opens its panel, and a suggestion draws its parts', async ({ page }) => {
  await page.evaluate(() => window.fixture.mountComposer());
  const saved = page.locator('#saved');
  await expect(saved).toHaveClass('f-floating-disclosure f-floating-disclosure--above');
  const trigger = saved.locator('summary');
  await expect(trigger).toHaveClass('f-button f-button--ghost');
  await trigger.click();
  await expect(saved.getByRole('searchbox', { name: 'Search Saved Replies' })).toBeVisible();
  await expect(saved.locator('.f-search > input')).toHaveClass('f-input');
  await page.keyboard.press('Escape');
  await expect(saved).not.toHaveAttribute('open', '');
  await trigger.click();
  await saved.getByRole('button', { name: 'Draft a Reply' }).click();
  const draft = page.getByRole('region', { name: 'AI Draft' });
  await expect(draft).toHaveClass('f-suggestion');
  expect(await draft.evaluate(element => [...element.children].map(child => child.className))).toEqual([
    'f-suggestion__header',
    'f-suggestion__status',
    'f-skeleton f-suggestion__placeholder',
    'f-suggestion__body f-prose',
    'f-suggestion__translation',
    'f-suggestion__actions draft-actions',
    'f-suggestion__details',
  ]);
  await expect(draft.locator('.f-suggestion__status')).toHaveAttribute('data-tone', 'warning');
  await expect(draft.locator('.f-suggestion__translation')).toHaveAttribute('lang', 'nl');
  await expect(draft.getByRole('group', { name: 'Actions' })).toContainText('Use Draft');
  await expect(draft.locator('.f-suggestion__body')).toHaveText('Hello, your order is on its way.');
});

test('a settings form draws its section, combobox, date and switch with the Blade markup', async ({ page }) => {
  await page.evaluate(() => window.fixture.mountSettings());
  const section = page.locator('#profile');
  await expect(section).toHaveClass('f-form-section');
  await expect(section).toHaveAttribute('aria-labelledby', 'profile-title');
  await expect(section.locator('h2#profile-title')).toHaveText('Profile');
  await expect(section.locator('.f-form-section__rows > .f-field')).toHaveCount(2);
  await expect(section.locator('.f-form-section__footer')).toHaveText('Shown to your team');
  // The combobox asks the application as the user types and keeps the choice in its select.
  const combobox = section.locator('.f-combobox');
  await expect(combobox).toHaveAttribute('data-fruit-search', 'server');
  await expect(combobox.locator('select')).toBeHidden();
  const query = combobox.getByRole('combobox');
  await query.fill('Bo');
  expect(await page.evaluate(() => window.fixture.log)).toContain('suggest Bo');
  await page.getByRole('option', { name: 'Bob Stone' }).click();
  await expect(combobox.locator('select')).toHaveValue('2');
  await expect(query).toHaveValue('Bob Stone');
  expect(await page.evaluate(() => window.fixture.log)).toContain('customer 2');
  // The date keeps its native input; the calendar opens from it.
  const date = section.locator('.f-date-picker');
  await expect(date.locator('input[type="date"]')).toHaveValue('2026-12-01');
  await date.locator('input').click();
  await expect(page.getByRole('dialog', { name: 'Pick a Date' })).toBeVisible();
  await page.keyboard.press('Escape');
  // The switch is a checkbox with its description outside the label.
  const toggle = section.getByRole('switch', { name: 'Legal Hold' });
  await expect(toggle).toHaveAttribute('aria-describedby', 'hold-choice-description');
  await expect(section.locator('#hold-choice-description')).toHaveText('Never delete them');
  await toggle.check();
  await expect(toggle).toBeChecked();
  // The accents are native radios named by their color; the host keeps the one chosen.
  const accents = page.getByRole('radiogroup', { name: 'Akzentfarbe' });
  await expect(accents).toHaveClass('f-accent-picker');
  await expect(accents.getByRole('radio')).toHaveCount(8);
  await expect(accents.getByRole('radio', { name: 'Grün' })).toBeChecked();
  await expect(accents.locator('label').nth(6)).toHaveAttribute('data-fruit-accent', 'green');
  await accents.getByRole('radio', { name: 'Purple' }).check();
  await expect(accents.getByRole('radio', { name: 'Purple' })).toBeChecked();
  expect(await page.evaluate(() => window.fixture.log)).toContain('accent purple');
});

test('notifications draw their groups and items with the Blade markup', async ({ page }) => {
  await page.evaluate(() => window.fixture.mountNotifications());
  const panel = page.locator('#notifications');
  await expect(panel.locator('h3.f-notifications__heading')).toHaveText(['Today', 'Yesterday']);
  const today = panel.getByRole('list', { name: 'Today' });
  await expect(today).toHaveClass('f-notifications');
  const item = today.locator('li.f-notifications__item');
  await expect(item.locator('> .f-avatar')).toHaveText('SC');
  const link = item.getByRole('link');
  await expect(link).toHaveAttribute('href', '#conversation-12');
  await expect(link.locator('strong')).toHaveText('Sophie');
  await expect(link.locator('small')).toHaveText('Any news? · 3h');
  // Read state is the application's, shown with the badge.
  await expect(item.getByRole('img', { name: 'Unread' })).toHaveClass('f-badge f-badge--dot f-badge--accent');
  await link.click();
  expect(await page.evaluate(() => window.fixture.log)).toContain('open 12');
  const other = panel.getByRole('list', { name: 'Yesterday' }).locator('li');
  await expect(other.locator('.f-badge, small, .f-avatar')).toHaveCount(0);
});

test('a room keeps its place in a bounded window, completes mentions and lists its files as chips', async ({
  page,
}) => {
  await page.evaluate(() => window.fixture.mountRoom());
  const history = page.getByRole('region', { name: 'Team Chat' });
  // The host reaches the history's methods: older messages come in above what is read.
  await history.evaluate(element => element.scrollTo({ top: 0 }));
  await expect(page.locator('#room-20')).toBeInViewport();
  const before = await page.locator('#room-20').evaluate(element => element.getBoundingClientRect().top);
  await page.locator('#older').click();
  await expect(page.locator('#room-10')).toHaveCount(1);
  await expect
    .poll(async () =>
      Math.abs((await page.locator('#room-20').evaluate(element => element.getBoundingClientRect().top)) - before),
    )
    .toBeLessThan(1);
  await page.evaluate(() => window.fixture.room.history.current.jumpToLatest({ smooth: false }));
  await expect(page.locator('#room-39')).toBeInViewport();

  // A mention: @ suggests teammates, a choice goes into the text the application holds.
  const field = page.locator('#room-body');
  await field.fill('Ask @B');
  const suggestions = page.getByRole('listbox', { name: 'Teammates' });
  await expect(suggestions.getByRole('option')).toHaveText([/^Bob Ray/]);
  await field.press('Enter');
  await expect(field).toHaveValue('Ask @Bob ');
  expect(await page.evaluate(() => window.fixture.room.body())).toBe('Ask @Bob ');

  // Files as chips, each with its remove button.
  const chips = page.locator('#room-composer .f-chip');
  await expect(chips).toHaveCount(3);
  await expect(chips.first().locator('> span')).toHaveText('notes.txt');
  await page.getByRole('button', { name: 'Remove notes.txt' }).click();
  await expect(chips).toHaveCount(2);
  await expect(chips.last().locator('button')).toHaveCount(0);
});

test('a report draws its card, tooltip, segmented choice, table and skeleton with the Blade markup', async ({
  page,
}) => {
  await page.evaluate(() => window.fixture.mountReport());
  await expect(page.locator('#metric')).toHaveClass('f-card');
  await expect(page.locator('#metric')).toHaveJSProperty('tagName', 'SECTION');
  // The tooltip's text describes its trigger and shows on focus.
  const help = page.getByRole('button', { name: 'Help' });
  await expect(page.locator('#metric .f-tooltip > #metric-help')).toHaveAttribute('role', 'tooltip');
  await expect(page.locator('#metric-help')).toBeHidden();
  await help.focus();
  await expect(page.locator('#metric-help')).toBeVisible();
  await expect(help).toHaveAccessibleDescription('Started in this period.');
  await page.keyboard.press('Escape');
  await expect(page.locator('#metric-help')).toBeHidden();
  // The segmented choice is a named group of radios.
  const group = page.getByRole('group', { name: 'Group By' });
  await expect(group).toHaveClass('f-fieldset');
  await expect(group.locator('legend')).toHaveClass('f-sr-only');
  await expect(group.locator('.f-segmented > label > input[type="radio"]')).toHaveCount(3);
  await expect(group.getByRole('radio', { name: 'Week' })).toBeChecked();
  await group.getByRole('radio', { name: 'Month' }).check();
  await expect(group.getByRole('radio', { name: 'Month' })).toBeChecked();
  await expect(page.locator('#group-value')).toHaveText('m');
  await expect(page.locator('#table')).toHaveClass('f-table');
  await expect(page.getByRole('cell', { name: 'Support' })).toBeVisible();
  await expect(page.locator('#loading')).toHaveClass('f-skeleton');
  await expect(page.locator('#loading')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('#loading .f-skeleton__line')).toHaveCount(2);
});

test('pagination shows the window of pages Laravel shows, as links or buttons', async ({ page }) => {
  await page.evaluate(() => window.fixture.mountLog());
  await expect(page.locator('#entry')).toHaveClass('f-description-list');
  await expect(page.locator('#entry dt')).toHaveText(['Date', 'Status']);
  const pages = page.getByRole('navigation', { name: 'Pagination' });
  await expect(pages).toHaveClass('f-pagination');
  await expect(pages.locator('> span')).toHaveText('141–150 of 300');
  await expect(pages.locator('.f-pagination__controls > *')).toHaveText([
    'Previous',
    '1',
    '2',
    '...',
    '12',
    '13',
    '14',
    '15',
    '16',
    '17',
    '18',
    '...',
    '29',
    '30',
    'Next',
  ]);
  await expect(pages.getByRole('link', { name: 'Page 15' })).toHaveAttribute('aria-current', 'page');
  await expect(pages.getByRole('link', { name: 'Next' })).toHaveAttribute('href', '?page=16');
  // A plain click is the host's to handle; the address stays.
  await pages.getByRole('link', { name: 'Next' }).click();
  await expect(pages.locator('> span')).toHaveText('151–160 of 300');
  expect(new URL(page.url()).search).toBe('');
  await pages.getByRole('link', { name: 'Page 30' }).click();
  await expect(pages.locator('.f-pagination__controls > *')).toHaveText([
    'Previous',
    '1',
    '2',
    '...',
    '21',
    '22',
    '23',
    '24',
    '25',
    '26',
    '27',
    '28',
    '29',
    '30',
    'Next',
  ]);
  await expect(pages.getByRole('button', { name: 'Next' })).toBeDisabled();
  // Buttons without links, in the host's words; one page is no pagination.
  const short = page.getByRole('navigation', { name: 'Seiten' });
  await expect(short.locator('> span')).toHaveText('1-10 von 25');
  await expect(short.getByRole('button', { name: 'Zurück' })).toBeDisabled();
  await expect(short.getByRole('button', { name: 'Seite 3' })).toHaveText('3');
  await expect(short.getByRole('link')).toHaveCount(0);
  await expect(page.locator('#one')).toHaveCount(0);
});

test('a copy button copies its value and a dialog opens and closes with its value', async ({
  page,
  context,
  browserName,
}) => {
  // Clipboard permissions are a Chromium feature: elsewhere the copy isn't read back.
  const reads = browserName === 'chromium';
  if (reads) await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() => window.fixture.mountTools());
  const copy = page.getByRole('button', { name: 'Copy Command' });
  await expect(copy).toHaveClass('f-button f-button--icon');
  await copy.click();
  await expect(page.locator('.f-copy').first()).toHaveAttribute('data-copied', '');
  await expect(page.locator('.f-copy').first().getByRole('status')).toHaveText('Copied!');
  if (reads) expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('php artisan schedule:run');
  await expect(page.getByRole('button', { name: 'Copy Line' })).toHaveClass('f-button f-button--small');
  // The dialog is modal while open; its form closes it with the button's value.
  const dialog = page.getByRole('dialog', { name: 'Fetch Emails Now' });
  await expect(dialog).toBeHidden();
  await page.locator('#open-fetch').click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveClass('f-dialog');
  expect(await page.evaluate(() => document.getElementById('fetch').matches(':modal'))).toBe(true);
  await dialog.getByRole('button', { name: 'Fetch' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('#closed')).toHaveText('fetch');
  await page.locator('#open-fetch').click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.locator('#closed')).toHaveText('dismissed');
});

test('a workspace draws its panes, splitter and drill-down with the Blade markup', async ({ page }) => {
  await page.evaluate(() => window.fixture.mountFrame());
  const frame = page.getByRole('region', { name: 'Settings' });
  await expect(frame).toHaveClass('f-workspace');
  await expect(page.locator('#window')).toHaveClass('f-workspace f-workspace--fill');
  // The splitter runs its behaviour: its value, read in the host's words, and the keyboard.
  const splitter = page.getByRole('separator', { name: 'Navigation' });
  await expect(splitter).toHaveClass('f-splitter');
  await expect(splitter).toHaveAttribute('data-ready', '');
  await expect(splitter).toHaveAttribute('aria-controls', 'window-sidebar');
  await expect(splitter).toHaveAttribute('aria-valuemin', '180');
  const before = Number(await splitter.getAttribute('aria-valuenow'));
  await splitter.focus();
  await page.keyboard.press('ArrowRight');
  await expect(splitter).toHaveAttribute('aria-valuenow', String(before + 8));
  await expect(splitter).toHaveAttribute('aria-valuetext', `${before + 8} Pixel`);
  // The levels: the sidebar, then a level opened from its row, titled for focus.
  const levels = page.locator('#levels');
  await expect(levels).toHaveClass('f-drilldown');
  const about = levels.locator('section').first();
  await expect(about).toHaveClass('f-drilldown__column f-drilldown__column--optional');
  await expect(about).toHaveAttribute('aria-labelledby', 'f-level-uber-uns-title');
  await expect(about.locator('.f-drilldown__actions button')).toHaveText('Edit');
  await levels.getByRole('link', { name: 'General' }).click();
  const general = page.getByRole('region', { name: 'General' });
  await expect(general).toHaveClass('f-drilldown__column');
  await expect(general.locator('h2')).toHaveAttribute('id', 'general-title');
  await expect(general.locator('h2')).toHaveAttribute('tabindex', '-1');
  await expect(general.locator('.f-drilldown__header a')).toHaveClass('f-button f-button--ghost f-back');
  await expect(general.locator('.f-drilldown__header a')).toHaveAttribute('href', '#frame-sidebar');
  await expect(general.locator('.f-pane__scroll')).toHaveText('Company Name');
});

test('toasts, questions and dialogs show in their outlets without Alpine', async ({ page }) => {
  await page.evaluate(() => window.fixture.mountOutlets());
  expect(await page.evaluate(() => 'Alpine' in window)).toBe(false);
  // The one the page opened with, then others in its place, with an action.
  const toaster = page.locator('#toaster');
  await expect(toaster).toHaveClass('f-toast');
  await expect(toaster).toHaveText('Welcome');
  await expect(toaster).toHaveAttribute('data-tone', 'success');
  expect(await toaster.evaluate(element => element.matches(':popover-open'))).toBe(true);
  await expect(toaster.locator('.f-toast__action')).toBeHidden();
  await page.evaluate(() =>
    window.fixture.toast('Deleted', {
      tone: 'danger',
      action: { label: 'Undo', run: () => window.fixture.log.push('undone') },
    }),
  );
  await expect(toaster.locator('> span')).toHaveText('Deleted');
  await expect(toaster).toHaveAttribute('aria-live', 'assertive');
  await toaster.getByRole('button', { name: 'Undo' }).click();
  await expect(toaster).toBeHidden();
  // Questions, one at a time, in the host's words unless they bring their own.
  await page.evaluate(() => {
    const ask = request => window.fixture.confirm(request).then(answer => window.fixture.log.push(answer));
    ask({ title: 'Delete it?', message: 'It can’t be undone.', confirm: 'Delete', tone: 'danger' });
    ask({ title: 'Send it?' });
  });
  const question = page.getByRole('alertdialog');
  await expect(question).toHaveAccessibleName('Delete it?');
  await expect(question.locator('.f-confirm__message')).toHaveText('It can’t be undone.');
  await expect(question.getByRole('button', { name: 'Delete' })).toHaveClass('f-button f-button--danger');
  await expect(question.getByRole('button', { name: 'Abbrechen' })).toBeFocused();
  await question.getByRole('button', { name: 'Delete' }).click();
  await expect(question).toHaveAccessibleName('Send it?');
  await expect(question.locator('.f-confirm__message')).toBeHidden();
  await expect(question.getByRole('button', { name: 'Ja' })).toHaveClass('f-button f-button--primary');
  await page.keyboard.press('Escape');
  await expect(question).toBeHidden();
  // A dialog's words, and a busy button that ignores more clicks.
  await page.evaluate(() => void window.fixture.dialog({ title: 'Bild', html: 'Ein Bild' }));
  await page.getByRole('dialog', { name: 'Bild' }).getByRole('button', { name: 'Schließen' }).click();
  await page.locator('#busy').click();
  await expect(page.locator('#busy')).toHaveAttribute('aria-busy', 'true');
  await page.locator('#busy').click();
  expect(await page.evaluate(() => window.fixture.log)).toEqual(['undone', true, false, 'clicked']);
});

test('a toaster says what is said as soon as it is drawn', async ({ page }) => {
  await page.evaluate(() => {
    window.fixture.mountOutlets();
    window.fixture.toast('Sent', { tone: 'success' });
  });
  await expect(page.locator('#toaster > span')).toHaveText('Sent');
});

test('a row that goes leaves an animated list in place, while the rows below close up', async ({ page }) => {
  const rows = page.getByRole('list', { name: 'Queue' }).locator('li');
  const leave = await page.evaluate(() => {
    const { fixture } = window;
    fixture.mountQueue([1, 2, 3, 4]);
    const elements = [...document.querySelectorAll('[data-id]')];
    const top = elements[2].getBoundingClientRect().top;
    fixture.mountQueue([1, 3, 4]);
    const during = [...document.querySelectorAll('[data-id]')];
    const animations = document.getAnimations().filter(animation => animation.effect.target.matches('li'));
    animations.forEach(animation => animation.pause());
    animations[0].currentTime = 110;
    const halfway = elements[2].getBoundingClientRect().top;
    return {
      same: during.length === 4 && during.every((element, index) => element === elements[index]),
      leaving: animations.map(animation => animation.effect.target.dataset.id),
      inert: during.map(element => element.inert),
      closing: halfway < top && halfway > elements[1].getBoundingClientRect().top,
      fading: Number(getComputedStyle(elements[1]).opacity) < 1,
    };
  });
  expect(leave).toEqual({
    same: true,
    leaving: ['2'],
    inert: [false, true, false, false],
    closing: true,
    fading: true,
  });
  // Back while it leaves (Undo): as it was.
  expect(
    await page.evaluate(() => {
      const element = document.querySelector('[data-id="2"]');
      window.fixture.mountQueue([1, 2, 3, 4]);
      return [
        document.querySelector('[data-id="2"]') === element,
        element.inert,
        element.style.overflow,
        getComputedStyle(element).opacity,
        element.offsetHeight === element.nextElementSibling.offsetHeight,
        document.getAnimations().length,
      ];
    }),
  ).toEqual([true, false, '', '1', true, 0]);
  // Several at once, then the last: the list says it is empty once they have left.
  await page.evaluate(() => window.fixture.mountQueue([3]));
  await expect(rows).toHaveText([/Row 3/]);
  await page.evaluate(() => window.fixture.mountQueue([]));
  await expect(rows).toHaveCount(0);
  expect(await page.evaluate(() => window.fixture.log)).toEqual(['emptied']);
});

test('an animated list shows something else, or follows reduced motion, at once', async ({ page }) => {
  const ids = () => page.evaluate(() => [...document.querySelectorAll('[data-id]')].map(element => element.dataset.id));
  await page.evaluate(() => window.fixture.mountQueue([1, 2, 3]));
  await page.evaluate(() => window.fixture.mountQueue([7, 8], 'closed'));
  expect(await ids()).toEqual(['7', '8']);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => window.fixture.mountQueue([8], 'closed'));
  expect(await ids()).toEqual(['8']);
  await page.evaluate(() => window.fixture.mountQueue([], 'closed'));
  expect(await page.evaluate(() => window.fixture.log)).toEqual(['emptied']);
});
