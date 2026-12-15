import { render } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { html } from 'htm/preact';
import {
  Alert,
  Card,
  CopyButton,
  Dialog,
  Segment,
  Segmented,
  Skeleton,
  Pagination,
  DescriptionList,
  AccentPicker,
  Table,
  Tooltip,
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
  Composer as ComposerForm,
  Field,
  FloatingDisclosure,
  Search,
  Select,
  Suggestion,
  TokenField,
  Combobox,
  DateField,
  FormSection,
  Switch,
  Notification,
  NotificationGroup,
  Autocomplete,
  Chip,
  BackLink,
  Drilldown,
  DrilldownColumn,
  Splitter,
  Workspace,
  Confirmer,
  RemoteDialog,
  Toaster,
  confirm,
  dialog,
  listen,
  toast,
} from '../../src/preact/index.js';
import { Editor } from '../../src/preact/editor.js';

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

// A reply form as an application draws it: recipients, a status, the editor, a picker and a draft.
function Composer() {
  const [drafted, setDrafted] = useState(false);
  return html`<${ComposerForm}
    placement="top"
    id="composer"
    onSubmit=${event => {
      event.preventDefault();
      log.push(`send ${new FormData(event.target).get('to').replaceAll('\n', ',')}`);
    }}
  >
    <${Field} label="To" for="to" layout="inline" description="The customer's addresses">
      <${TokenField}
        id="to"
        name="to"
        value="ann@example.com"
        options=${html`<option value="bob@example.com">Bob Stone</option>`}
        messages=${{ placeholder: 'Add a recipient' }}
        onInput=${event => log.push(`to ${event.target.value.replaceAll('\n', ',')}`)}
      />
    <//>
    <${Field} label="Status" for="status" layout="inline" error="Pick a status">
      <${Select} id="status" name="status" controlSize="small"
        ><option>Active</option>
        <option>Closed</option><//
      >
    <//>
    <${Editor}
      id="body"
      name="body"
      value="<p>Hello</p>"
      formats=${['bold', 'italic', 'link']}
      placeholder="Write a reply"
      extras=${html`<${Button} variant="ghost" class="f-button--icon" aria-label="Attach Files">+<//>`}
      onInput=${event => log.push(`body ${event.target.value}`)}
    />
    <${Editor} id="chat" layout="inline" enter="submit" formats=${[]} aria-label="Chat message" />
    <${FloatingDisclosure}
      trigger="Saved Replies"
      triggerProps=${{ class: 'f-button f-button--ghost' }}
      placement="above"
      id="saved"
    >
      <${Search} label="Search Saved Replies" id="saved-search" />
      <button type="button" class="f-button" onClick=${() => setDrafted(true)}>Draft a Reply</button>
    <//>
    ${
      drafted &&
      html`<${Suggestion}
        title="AI Draft"
        meta="English"
        dismiss=${html`<${Button} variant="ghost" aria-label="Dismiss">×<//>`}
        status="Checked against the knowledge base"
        statusTone="warning"
        translation="Hallo, je bestelling is onderweg."
        translationLang="nl"
        translationLabel="Translation to Dutch"
        actions=${html`<${Button}>Use Draft<//>`}
        details=${html`<p>Sources: Shipping times</p>`}
        slots=${{ actions: { class: 'draft-actions' } }}
        id="draft"
        ><p>Hello, your order is on its way.</p><//
      >`
    }
  <//>`;
}

// A settings form as an application draws it: a section, a customer to search, a date and a switch.
function Settings() {
  return html`<form id="settings">
    <${FormSection} title="Profile" footer="Shown to your team" id="profile">
      <${Field} label="Customer" for="customer">
        <${Combobox}
          id="customer"
          name="customer"
          search="server"
          noMatches="Nobody found"
          onfruit-suggest=${event => log.push(`suggest ${event.detail.query}`)}
          onChange=${event => log.push(`customer ${event.target.value}`)}
          ><option value=""></option>
          <option value="1">Ann Lee</option>
          <option value="2">Bob Stone</option><//
        >
      <//>
      <${Field} label="After" for="after">
        <${DateField} id="after" name="after" value="2026-12-01" labels=${{ choose: 'Pick a Date' }} />
      <//>
      <${Switch} id="hold" name="hold" description="Never delete them">Legal Hold<//>
    <//>
    <${AccentChoice} />
  </form>`;
}

/** An accent as an application keeps it: chosen, then shown. */
function AccentChoice() {
  const [accent, setAccent] = useState('green');
  return html`<${AccentPicker}
    id="accent"
    value=${accent}
    onChange=${chosen => {
      log.push(`accent ${chosen}`);
      setAccent(chosen);
    }}
    messages=${{ label: 'Akzentfarbe', green: 'Grün' }}
  />`;
}

// Notifications as an application lists them: by day, the unread one with a badge.
function Notifications() {
  return html`<div id="notifications">
    <${NotificationGroup} heading="Today">
      <${Notification}
        href="#conversation-12"
        avatar=${html`<${Avatar}>SC<//>`}
        meta="Any news? · 3h"
        badge=""
        slots=${{ badge: { class: 'f-badge--dot f-badge--accent', role: 'img', 'aria-label': 'Unread' } }}
        onClick=${event => {
          event.preventDefault();
          log.push('open 12');
        }}
        ><strong>Sophie</strong> replied to #12<//
      >
    <//>
    <${NotificationGroup} heading="Yesterday">
      <${Notification} href="#export">Your export is ready<//>
    <//>
  </div>`;
}

// A team's chat as an application draws it: a bounded window of messages, a mention, files to send.
function Room() {
  const history = useRef(null);
  const [first, setFirst] = useState(20);
  const [body, setBody] = useState('');
  const [files, setFiles] = useState(['notes.txt', 'plan.pdf']);
  window.fixture.room = { history, body: () => body };
  return html`<div style="height: 360px; display: flex; flex-direction: column" class="f-pane f-pane--column">
    <${History} label="Team Chat" handle=${history} id="room">
      <button type="button" id="older" onClick=${() => history.current.preservePosition(() => setFirst(first - 10))}>
        Older
      </button>
      <${Thread} density="compact" aria-label="Today">
        ${Array.from({ length: 40 - first }, (_, i) => first + i).map(
          number =>
            html`<li key=${number} data-fruit-history-anchor=${number}>
              <${Message} author="Ann" time="09:00" id=${`room-${number}`} tabindex="-1">Message ${number}<//>
            </li>`,
        )}
      <//>
    <//>
    <${ComposerForm} id="room-composer" onSubmit=${event => event.preventDefault()}>
      <ul>
        ${files.map(
          name =>
            html`<li key=${name}>
              <${Chip}
                remove=${`Remove ${name}`}
                slots=${{ remove: { onClick: () => setFiles(files.filter(file => file !== name)) } }}
                >${name}<//
              >
            </li>`,
        )}
      </ul>
      <${Chip}>Read only<//>
      <${Autocomplete}
        trigger="@"
        options=${html`<option value="@Bob">Bob Ray</option>
          <option value="@Cat">Cat Lim</option>`}
        messages=${{ label: 'Teammates' }}
      >
        <textarea
          id="room-body"
          class="f-input"
          aria-label="Message the team"
          value=${body}
          onInput=${event => setBody(event.target.value)}
        ></textarea>
      <//>
    <//>
  </div>`;
}

/** A report: a figure in a card with its help, a segmented choice, a table and loading lines. */
function Report() {
  const [group, setGroup] = useState('w');
  return html`<div id="report">
    <${Card} id="metric">
      New Conversations
      <${Tooltip} text="Started in this period." textId="metric-help">
        <button type="button" class="f-button f-button--ghost" aria-describedby="metric-help">Help</button>
      <//>
    <//>
    <${Segmented} legend="Group By" legendHidden=${true} id="group">
      ${['d', 'w', 'm'].map(
        value =>
          html`<${Segment}
            key=${value}
            name="group"
            value=${value}
            checked=${group === value}
            onChange=${() => setGroup(value)}
            >${{ d: 'Day', w: 'Week', m: 'Month' }[value]}<//
          >`,
      )}
    <//>
    <output id="group-value">${group}</output>
    <${Table} id="table">
      <thead>
        <tr>
          <th>Mailbox</th>
          <th>New</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Support</td>
          <td>3</td>
        </tr>
      </tbody>
    <//>
    <${Skeleton} lines=${2} id="loading" />
  </div>`;
}

/** Maintenance: a command to copy, and a dialog with a form that closes with its value. */
function Tools() {
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState('');
  return html`<div id="tools">
    <code>php artisan schedule:run</code>
    <${CopyButton}
      value="php artisan schedule:run"
      id="copy-command"
      messages=${{ copy: 'Copy Command', copied: 'Copied!' }}
    />
    <${CopyButton} value="SESSION_SECURE_COOKIE=true" size="small">Copy Line<//>
    <button type="button" id="open-fetch" onClick=${() => setOpen(true)}>Fetch Now</button>
    <output id="closed">${closed}</output>
    <${Dialog}
      open=${open}
      onClose=${value => {
        setOpen(false);
        setClosed(value || 'dismissed');
      }}
      aria-labelledby="fetch-title"
      id="fetch"
    >
      <form method="dialog">
        <header class="f-dialog__header"><h2 id="fetch-title">Fetch Emails Now</h2></header>
        <div class="f-dialog__body">Fetch the last 3 days.</div>
        <footer class="f-dialog__footer"><button value="fetch">Fetch</button></footer>
      </form>
    <//>
  </div>`;
}

/** A log: its entries' pages, as links or buttons, and an entry's details. */
function Log() {
  const [page, setPage] = useState(15);
  return html`<div id="log">
    <${DescriptionList} id="entry">
      <div>
        <dt>Date</dt>
        <dd>Dec 13, 14:32:11</dd>
      </div>
      <div>
        <dt>Status</dt>
        <dd>Sent</dd>
      </div>
    <//>
    <${Pagination}
      id="pages"
      page=${page}
      total=${300}
      perPage=${10}
      href=${target => `?page=${target}`}
      onPage=${setPage}
    />
    <${Pagination}
      id="short"
      page=${1}
      total=${25}
      perPage=${10}
      onPage=${() => {}}
      messages=${{ label: 'Seiten', range: ':first-:last von :total', previous: 'Zurück', next: 'Weiter', page: 'Seite :page' }}
    />
    <${Pagination} id="one" page=${1} total=${8} perPage=${10} onPage=${() => {}} />
  </div>`;
}

// An app's window as a script draws it: a sidebar with its splitter, then settings drilling down.
function Frame() {
  const [open, setOpen] = useState(false);
  const choose = event => {
    event.preventDefault();
    setOpen(true);
  };
  return html`<${Workspace} frame="card" id="frame" aria-label="Settings" style="--f-workspace-height: 30rem">
      <${Drilldown} id="levels">
        <nav class="f-sidebar f-drilldown__column" id="frame-sidebar" aria-label="Navigation">
          <a href="#general" class="f-sidebar__item" aria-current=${open ? 'page' : undefined} onClick=${choose}
            ><span class="f-sidebar__identity">General</span></a
          >
        </nav>
        ${
          open &&
          html`<${DrilldownColumn}
            title="General"
            id="general"
            back=${html`<${BackLink} href="#frame-sidebar">Settings<//>`}
          >
            <p>Company Name</p>
          <//>`
        }
        <${DrilldownColumn} title="Über uns" optional actions=${html`<${Button} size="small">Edit<//>`}>About<//>
      <//>
    <//>
    <${Workspace}
      frame="fill"
      id="window"
      aria-label="Mail"
      style="--f-workspace-height: 20rem; --f-workspace-columns: var(--f-sidebar-width, 220px) minmax(0, 1fr)"
    >
      <nav class="f-pane" id="window-sidebar" aria-label="Mailboxes">Inbox</nav>
      <main class="f-pane" id="window-content">Messages</main>
      <${Splitter}
        pane="window-sidebar"
        flexible="window-content"
        variable="--f-sidebar-width"
        min=${180}
        max=${300}
        reserve=${200}
        valueText="{count} Pixel"
        aria-label="Navigation"
      />
    <//>`;
}

// A window's outlets, without Alpine: toasts, questions and dialogs, in the host's words.
function Outlets() {
  const [busy, setBusy] = useState(false);
  return html`<${Button}
      id="busy"
      aria-busy=${busy ? 'true' : undefined}
      onClick=${() => {
        log.push('clicked');
        setBusy(true);
      }}
      >Save<//
    >
    <${Toaster} id="toaster" message="Welcome" tone="success" />
    <${Confirmer} confirmLabel="Ja" cancelLabel="Abbrechen" />
    <${RemoteDialog} closeLabel="Schließen" />`;
}

const root = document.getElementById('root');
/** A queue whose rows leave as they are handled; `shown`: what it lists (a key of its own for each). */
function Queue({ ids, shown }) {
  return html`<${ItemList} key=${shown} animated=${true} onEmptied=${() => log.push('emptied')} aria-label="Queue">
    ${ids.map(id => html`<li key=${id} data-id=${id}><${ItemLink} href=${`#row-${id}`} title=${`Row ${id}`} subtitle="Subject" /></li>`)}
  <//>`;
}

window.fixture = {
  log,
  mountQueue(ids, shown = 'open') {
    render(html`<${Queue} ids=${ids} shown=${shown} />`, root);
  },
  mount() {
    render(html`<${List} />`, root);
  },
  mountConversation() {
    render(html`<${Conversation} />`, root);
  },
  mountComposer() {
    render(html`<${Composer} />`, root);
  },
  mountSettings() {
    render(html`<${Settings} />`, root);
  },
  mountNotifications() {
    render(html`<${Notifications} />`, root);
  },
  mountRoom() {
    render(html`<${Room} />`, root);
  },
  mountReport() {
    render(html`<${Report} />`, root);
  },
  mountTools() {
    render(html`<${Tools} />`, root);
  },
  mountLog() {
    render(html`<${Log} />`, root);
  },
  mountOutlets() {
    listen();
    listen();
    render(html`<${Outlets} />`, root);
  },
  toast,
  confirm,
  dialog,
  mountFrame() {
    render(html`<${Frame} />`, root);
  },
  unmount() {
    render(null, root);
  },
  // What each component refuses, as its Blade component does.
  refusals() {
    return [
      () => html`<${Button} variant="loud">Go<//>`,
      () => html`<${AccentPicker} value="teal" />`,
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
      () => html`<${ComposerForm} placement="side" />`,
      () => html`<${Field} label="To" layout="grid" />`,
      () => html`<${Select} controlSize="large" />`,
      () => html`<${TokenField} search="remote" />`,
      () => html`<${FloatingDisclosure} trigger="Open" placement="left" />`,
      () => html`<${Suggestion} title="Draft" statusTone="success" />`,
      () => html`<${Editor} mode="html" />`,
      () => html`<${Editor} formats="bold" />`,
      () => html`<${Combobox} search="remote" />`,
      () => html`<${DateField} type="month" />`,
      () => html`<${FormSection} title="Profile" level=${5} />`,
      () => html`<${Notification}>Nowhere<//>`,
      () => html`<${Autocomplete} trigger="at"><input /><//>`,
      () => html`<${Workspace} frame="window" />`,
      () => html`<${Splitter} pane="a" flexible="b" variable="--f-a-width" />`,
      () => html`<${Splitter} pane="a" flexible="a" variable="--f-a-width" aria-label="Same" />`,
      () => html`<${DrilldownColumn} title=" " />`,
      () => html`<${BackLink}>Back<//>`,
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
