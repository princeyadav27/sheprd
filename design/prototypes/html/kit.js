// Plain DOM components. All strings, including diff text and drafts, are text nodes.
function el(tag, className, ...children) {
  const node = document.createElement(tag)
  node.className = className
  node.append(...children.filter(child => child != null))
  return node
}
const row = (...children) => el('div', 'row', ...children)
const label = text => el('span', 'label', text)
function icon(name) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  const use = document.createElementNS(ns, 'use')
  use.setAttribute('href', '#i-' + name)
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('viewBox', document.getElementById('i-' + name).getAttribute('viewBox'))
  svg.append(use)
  return svg
}
function action(cls, onClick, ...children) {
  const button = el('button', cls, ...children)
  button.type = 'button'
  button.onclick = onClick
  return button
}
function surface(platform, scheme, ...children) {
  const node = el('section', 'device ' + platform + ' ' + scheme, ...children)
  node.setAttribute('aria-label', platform)
  for (const group of ['space','radius','size']) {
    for (const [name, value] of Object.entries(tokens[group])) {
      node.style.setProperty('--' + group + '-' + name, value + 'px')
    }
  }
  for (const [name, pair] of Object.entries(tokens.colors.statusInk)) {
    node.style.setProperty('--status-' + name, pair[scheme])
  }
  const {toneInk, statusInk, status, agent} = tokens.colors
  for (const [name, value] of Object.entries({
    plus: toneInk.ready[scheme], minus: toneInk.attention[scheme], done: statusInk.done[scheme],
    'done-fill': status.done[scheme], 'tile-radius': tokens.ratio.tileRadius * 100 + '%',
    codex: agent.codex, tint: tokens.opacity.tint * 100 + '%'
  })) node.style.setProperty('--' + name, value)
  return node
}
function AgentIcon() {
  return el('span', 'agent', icon('agent-codex'))
}
function Pill(text, glyph = 'check') {
  return el('span', 'pill', icon(glyph), text)
}
function DiffCounts({added, removed}) {
  return el('span', 'counts', el('span', 'plus', '+' + added),
    removed ? el('span', 'minus', '−' + removed) : null)
}
function ReviewLink(change, open) {
  return action('review', open, icon('copy'), el('span', 'label', el('b', '', 'Review changes'),
    row(change.files.length + ' files', DiffCounts(change))), icon('chevron-right'))
}
function FileRow(file, open) {
  const split = file.path.lastIndexOf('/') + 1
  return action('file', open, icon('file'), el('span', 'label', file.path.slice(split),
    el('small', '', file.path.slice(0, split))), DiffCounts(file), icon('chevron-right'))
}
function DiffLine(line, selected, select) {
  const cls = { '+': 'add', '-': 'del', ' ': '' }[line.sign]
  const button = action('line ' + cls, select, el('span', 'gutter', line.old),
    el('span', 'gutter', line.next), el('span', 'single', line.next || line.old),
    el('code', '', line.sign + ' ' + line.text))
  button.setAttribute('aria-label', line.label + ' ' + line.text)
  button.setAttribute('aria-pressed', selected)
  return button
}
function Composer(id, draft, placeholder, edit, send) {
  const field = el('textarea', '')
  field.rows = 1
  field.value = draft
  field.dataset.field = id
  field.placeholder = placeholder
  field.setAttribute('aria-label', placeholder)
  const submit = el('button', '', icon('arrow-up'))
  submit.setAttribute('aria-label', id === 'draft' ? 'Send message' : id === 'editing' ? 'Save changes' : 'Send comment now')
  submit.title = submit.getAttribute('aria-label')
  submit.disabled = !draft.trim()
  field.oninput = () => {
    edit(field.value)
    submit.disabled = !field.value.trim()
  }
  const form = el('form', 'composer', field, submit)
  if (id === 'draft') form.prepend(el('span', 'attachment', icon('plus')))
  field.onkeydown = event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault()
      if (!submit.disabled) form.requestSubmit()
    }
  }
  form.onsubmit = event => {
    event.preventDefault()
    if (field.value.trim()) send(field.value.trim())
  }
  return form
}

function iconButton(name, title, click, cls = '') {
  const button = action('icon-button ' + cls, click, icon(name))
  button.setAttribute('aria-label', title)
  button.title = title
  return button
}
function StatusGlyph(status) {
  const glyph = el('span', 'status', icon('status-mark-' + status))
  glyph.style.color = 'var(--status-' + status + ')'
  glyph.setAttribute('role', 'img')
  glyph.setAttribute('aria-label', status)
  return glyph
}
function SectionHeader(title, detail) {
  return el('div', 'section-title row', label(title), detail)
}
function Segmented(options, selected, choose) {
  return el('div', 'segments', ...options.map((item, index) => {
    const button = action('', () => choose(index), item)
    button.setAttribute('aria-pressed', selected === index)
    return button
  }))
}
function TurnSummary(turn, expanded, toggle, open) {
  const head = action('completion', toggle, icon('pass'), turn.duration,
    expanded ? null : el('span', '', '· ' + turn.time), icon(expanded ? 'chevron-down' : 'chevron-right'))
  head.setAttribute('aria-expanded', expanded)
  return el('div', 'turn', head, expanded ? el('div', 'details',
    el('small', '', turn.started + ' → ' + turn.time),
    action('steps', open, icon('note'), 'View ' + turn.steps.length + ' steps', icon('chevron-right'))) : null)
}
function StepRow([type, text]) {
  return el('div', 'step row', icon(type === 'Run' ? 'terminal' : 'file'), el('b', '', type),
    label(text), icon('check'))
}
function NextStepPill(text, choose, dismiss) {
  return el('div', 'next row', action('label', choose, el('small', '', 'Next'), text),
    iconButton('close', 'Dismiss suggestion', dismiss), iconButton('arrow-up', 'Send suggestion', choose))
}
function CommentCard(note, edit, remove) {
  return el('div', 'comment', el('b', '', note.path), el('small', '', note.range + ' · ' + note.source),
    el('pre', '', note.code), el('div', '', note.text),
    edit ? row(action('edit', edit, 'Edit'), action('remove', remove, 'Remove')) : null)
}
function PrimaryButton(text, click) {
  return action('primary', click, text)
}
function SheetHeader(title, platform, back, close) {
  const button = iconButton(platform === 'ios' ? 'chevron-left' : 'arrow-left', close ? 'Close' : 'Back', back, 'back')
  if (close && platform === 'ios') button.replaceChildren('Close')
  return el('div', 'heading', button, label(title))
}
