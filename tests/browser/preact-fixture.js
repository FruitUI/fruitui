import { render } from 'preact';
import { useState } from 'preact/hooks';
import { html } from 'htm/preact';
import {
  Alert,
  Attachment,
  Avatar,
  Badge,
  Button,
  Disclosure,
  Divider,
  History,
  Message,
  MessageEvent,
  More,
  Spinner,
  Thread,
  Typing,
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

// A conversation's history as an application draws it.
const LONG = Array.from({ length: 30 }, (_, i) => `<p>Line ${i + 1} of a long message.</p>`).join('');

function Conversation() {
  return html`<div style="height: 360px; display: flex; flex-direction: column">
    <${History} label="Conversation History" latestLabel="Newest" id="history">
      <${Divider}>Today<//>
      <${Thread} density="compact" aria-label="Today">
        <li>
          <${Message}
            layout="stacked"
            avatar=${html`<${Avatar}>CC<//>`}
            author="Casey Customer"
            meta=${html`<${Badge} tone="warning">Note<//>`}
            headers=${html`<span>To: support@example.com</span>`}
            slots=${{ headers: { class: 'recipients' }, status: { tone: 'danger' }, original: { label: 'Translated from Danish', lang: 'da' } }}
            time="2m"
            datetime="2026-12-12T10:00:00Z"
            status="Message not sent to customer"
            original="Hvor er min ordre?"
            attachments=${html`<${Attachment}
              href="/files/1"
              detail="12 KB"
              leading="📎"
              actions=${html`<${Button}>Delete<//>`}
              >invoice.pdf<//
            >`}
            footer=${html`<span>Customer viewed 1m ago</span>`}
            actions=${html`<${Button} variant="ghost">More<//>`}
            id="first"
          >
            <${More} showLabel="Show All" hideLabel="Show Fewer" id="more"
              ><div dangerouslySetInnerHTML=${{ __html: LONG }}
            /><//>
          <//>
        </li>
        <li><${MessageEvent} time="1m" datetime="2026-12-12T10:01:00Z" id="event">Alex assigned to Sam<//></li>
        <li>
          <${Message} direction="outgoing" mine continued author="Alex" time="now" id="mine">
            <${Disclosure} variant="quiet" title="Signature">Alex, Support<//>
          <//>
        </li>
      <//>
      <${Alert} tone="warning" actions=${html`<${Button} size="small">Show Images<//>`}>Images are not shown.<//>
      <${Typing}>Sam is writing a reply<//>
      <${Spinner} />
      <div style="height: 600px"></div>
    <//>
  </div>`;
}

const root = document.getElementById('root');
window.fixture = {
  log,
  mount() {
    render(html`<${List} />`, root);
  },
  mountConversation() {
    render(html`<${Conversation} />`, root);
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
      () => html`<${Message} variant="note" continued>A note<//>`,
      () => html`<${Message} mine>Received<//>`,
      () => html`<${Message} original="Hallo">No label<//>`,
      () => html`<${Message} status="Sent" slots=${{ status: { tone: 'success' } }}>Tone<//>`,
      () => html`<${Attachment} href="#" thumbnail="img" leading="icon">Both<//>`,
      () => html`<${Alert} tone="loud">Loud<//>`,
      () => html`<${Thread} density="tight" />`,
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
