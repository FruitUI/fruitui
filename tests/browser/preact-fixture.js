import { render } from 'preact';
import { useState } from 'preact/hooks';
import { html } from 'htm/preact';
import {
  Badge,
  Button,
  Checkbox,
  ContextMenu,
  EmptyState,
  ItemLink,
  ItemList,
  ListHeader,
  Menu,
  MenuGroup,
  MenuItem,
  MenuLink,
  MenuRadio,
  MenuSeparator,
  SelectionBar,
} from '../../src/preact/index.js';

// A list as an application draws it with the Preact components (tests/browser/preact.spec.js).
const log = [];
const ROWS = [
  { id: 1, name: 'Ann Lee', subject: 'Invoice', time: '2m' },
  { id: 2, name: 'Bob Stone', subject: 'Login', time: '1h', unread: true },
  { id: 3, name: 'Cy Park', subject: 'Refund', time: '3h', mark: 'green' },
  { id: 4, name: 'Di Holt', subject: 'Shipping', time: '1d' },
];

function List() {
  const [selected, setSelected] = useState(new Set());
  const [sort, setSort] = useState('Newest');
  const [target, setTarget] = useState(null);
  const toggle = (id, on) =>
    setSelected(previous => {
      const next = new Set(previous);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const row = target ? ROWS.find(item => String(item.id) === target.dataset.id) : null;
  return html`<section aria-label="Conversations">
    <${ListHeader}
      selection=${html`<${SelectionBar} count=${selected.size} template=":count selected|:count selected">
        <${Button} variant="ghost" onClick=${() => setSelected(new Set())}>Clear<//>
      <//>`}
    >
      <${Menu} title="Sort By" trigger=${`Sort: ${sort}`} triggerProps=${{ class: 'f-button--ghost f-button--small' }}>
        <${MenuGroup} label="Order">
          ${['Newest', 'Oldest'].map(
            name => html`<${MenuRadio} checked=${sort === name} onClick=${() => setSort(name)}>${name}<//>`,
          )}
        <//>
        <${MenuSeparator} />
        <${MenuItem} shortcut="R" onClick=${() => log.push('refresh')}>Refresh<//>
      <//>
    <//>
    <div class="f-pane__scroll">
      <${ItemList} selection="multiple" aria-label="Conversations" id="conversations">
        ${ROWS.map(
          item =>
            html`<li key=${item.id} data-id=${item.id}>
              <${Checkbox} checked=${selected.has(item.id)} onChange=${event => toggle(item.id, event.target.checked)}
                ><span class="f-sr-only">Select ${item.name}</span><//
              >
              <${ItemLink}
                href=${`#row-${item.id}`}
                title=${item.name}
                trailing=${item.time}
                slots=${{ trailing: { title: 'Waiting since' }, meta: { class: 'row-meta' } }}
                subtitle=${item.subject}
                preview="The latest message"
                meta=${item.id === 4 ? html`<${Badge} tone="warning">Pending<//>` : null}
                unread=${!!item.unread}
                unreadLabel="Not read"
                mark=${item.mark ?? null}
                markLabel=${item.mark ? 'Sales mailbox' : null}
              />
            </li>`,
        )}
      <//>
      <${ContextMenu} title="Row Actions" targets="li" onTarget=${setTarget}>
        <${MenuLink} href=${row ? `#row-${row.id}` : '#'} target="_blank">Open ${row?.name ?? ''}<//>
        <${MenuItem} onClick=${() => log.push(`read ${row?.id}`)}>Mark ${row?.name ?? ''} as Read<//>
      <//>
    </div>
    <${EmptyState} title="Nothing Else">No more conversations<//>
  </section>`;
}

const root = document.getElementById('root');
window.fixture = {
  log,
  mount() {
    render(html`<${List} />`, root);
  },
  unmount() {
    render(null, root);
  },
  // What each component refuses, as its Blade component does.
  refusals() {
    return [
      () => html`<${Button} variant="loud">Go<//>`,
      () => html`<${Badge} tone="loud">New<//>`,
      () => html`<${ItemLink} title="No href" />`,
      () => html`<${ItemLink} href="#" mark="green" title="No mark label" />`,
      () => html`<${ItemLink} href="#" mark="teal" markLabel="Teal" title="Unknown accent" />`,
      () => html`<${ItemLink} href="#" unread="yes" title="Not a boolean" />`,
      () => html`<${Menu} placement="left">Items<//>`,
      () => html`<${MenuGroup}>Unnamed<//>`,
    ].map(element => {
      const scratch = document.createElement('div');
      try {
        render(element(), scratch);
        return null;
      } catch (error) {
        return error.message;
      } finally {
        render(null, scratch);
      }
    });
  },
};
