import { test, expect } from '@playwright/test';
import { collectPageErrors } from './helpers.js';

// The prebuilt preact.global.js: Preact, htm and the components in one script, for a page without an
// import map, under a policy that runs no text as code.
test('one script draws the components, without an import map or unsafe-eval', async ({ page }) => {
  const errors = [];
  collectPageErrors(page, errors);
  await page.route('**/chat.js', route =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `const { html, render, useState, listen, Menu, MenuItem, History, Button } = window.FruitUI;
        listen();
        function Chat() {
          const [messages, setMessages] = useState(['Hello']);
          return html\`<main class="f-pane f-pane--column" style=\${{ height: '300px' }}>
            <\${Menu} title="More"><\${MenuItem} onClick=\${() => setMessages([])}>Clear</\${MenuItem}></\${Menu}>
            <\${History}>\${messages.map(message => html\`<p key=\${message} style=\${{ height: '200px' }}>\${message}</p>\`)}</\${History}>
            <\${Button} onClick=\${() => setMessages([...messages, 'Message ' + messages.length])}>Add</\${Button}>
          </main>\`;
        }
        render(html\`<\${Chat} />\`, document.getElementById('root'));`,
    }),
  );
  await page.route('**/chat-fixture', route =>
    route.fulfill({
      contentType: 'text/html',
      headers: { 'Content-Security-Policy': "default-src 'self'" },
      body: `<!doctype html><html lang="en" class="fruit-ui"><head><title>Chat</title><link rel="stylesheet" href="/build/fruitui.css"></head>
        <body><div id="root"></div><script src="/build/preact.global.js"></script><script src="/chat.js"></script></body></html>`,
    }),
  );
  await page.goto('/chat-fixture');

  const add = page.getByRole('button', { name: 'Add' });
  await add.click();
  await add.click();
  // The behaviours run: the history follows the newest message, the menu opens and closes.
  const history = page.getByRole('region', { name: 'Message History' });
  await expect(history.getByText('Message 2')).toBeInViewport();
  await page.locator('summary').click();
  await page.getByRole('menuitem', { name: 'Clear' }).click();
  await expect(page.getByRole('menuitem', { name: 'Clear' })).toBeHidden();
  await expect(history.locator('p')).toHaveCount(0);
  expect(await page.evaluate(() => [typeof window.preact, typeof window.Alpine])).toEqual(['undefined', 'undefined']);
  expect(errors).toEqual([]);
});
