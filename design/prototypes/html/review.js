const main = document.querySelector('main')
const latest = review.scopes[0]
const fresh = () => ({
  page: 'chat', scope: 0, file: null, anchor: null, line: null, draft: review.draft,
  notes: {}, comments: [], editing: null, sent: '', expanded: false, starred: true,
  history: false, timeline: false, sidebar: true, suggestion: true, hideTests: false
})
let state = fresh()
const presets = { '#compare': 'both', '#ios': 'ios', '#android': 'android', '#desktop': 'desktop' }
let mode = presets[location.hash] || (innerWidth < 760 ? 'ios' : 'desktop')
let scheme = 'light'
let catalog = location.hash === '#components'

function show(page, file = null, line = null) {
  Object.assign(state, { page, file, line, anchor: line, editing: null })
  catalog = false
  render()
}
function toggle(name) {
  state[name] = !state[name]
  render()
}
function edit(key, value) {
  if (key === 'draft') state.draft = value
  else state.notes[key] = value
  for (const input of main.querySelectorAll('[data-field]')) {
    if (input.dataset.field === key && input.value !== value) {
      input.value = value
      input.form.querySelector('button').disabled = !value.trim()
    }
  }
  for (const save of main.querySelectorAll('.save')) save.disabled = !value.trim()
}
function send(message) {
  state.sent = message
  state.suggestion = false
  show('chat')
}
function draftField() {
  return Composer('draft', state.draft, 'Message Codex', value => edit('draft', value),
    text => { state.draft = ''; send(text) })
}
function completion() {
  return TurnSummary(review, state.expanded, () => toggle('expanded'), () => show('steps'))
}
function suggestion() {
  return NextStepPill(review.next, () => send(review.next), () => toggle('suggestion'))
}
function chat(platform) {
  const desktop = platform === 'desktop'
  const timeline = desktop && state.timeline
  const message = (from, text) => Message(from, text, timeline)
  const head = desktop
    ? DesktopHeader(review, state.sidebar, timeline ? 'Timeline' : 'Bubbles',
        () => toggle('sidebar'), () => toggle('timeline'))
    : MobileHeader(platform, review, state.starred, () => toggle('starred'), state.history, () => toggle('history'))
  return [head,
    el('div', 'body transcript',
      ...(desktop || state.history ? [message('You', review.question), message('Codex', review.answer)] : []),
      message('You', review.prompt), message('Codex', review.result),
      el('div', timeline ? 'continuation' : '', el('b', '', 'The test'), el('p', '', review.test),
        el('b', '', 'Checked'), el('ul', '', ...review.checked.map(item => el('li', '', item)))),
      ReviewLink(latest, () => show('changes')), completion(),
      state.sent ? message('You', state.sent) : null,
      state.sent ? el('small', 'receipt', 'Simulated send · Nothing left this preview') : null),
    !desktop && state.suggestion ? suggestion() : null, draftField(),
    desktop ? ComposerFooter(review) : null]
}

const scope = () => review.scopes[state.scope]
const currentFile = () => scope().files[state.file]
const plural = (n, name) => n + ' ' + name + (n === 1 ? '' : 's')
function scopes() {
  return Segmented(review.scopes.map(item => item.label), state.scope, index => {
    state.scope = index
    show('changes')
  })
}
function changes() {
  const change = scope()
  const count = state.comments.length
  const info = [review.prompt, 'Working tree compared with HEAD', review.branch + ' compared with main']
  return [el('div', 'body changes', scopes(),
    el('div', 'group summary', el('small', '', change.source), info[state.scope],
      state.scope === 0 ? SectionHeader('Finished', review.started + ' → ' + review.time) : null),
    SectionHeader(plural(change.files.length, 'changed file'), DiffCounts(change)),
    el('div', 'group', ...change.files.map((file, i) => {
      if (state.hideTests && file.path.startsWith('tests/')) return null
      const item = FileRow(file, () => show('diff', i))
      const notes = state.comments.filter(note => note.path === file.path && note.source === change.source)
      if (notes.length) item.prepend(Pill(String(notes.length), 'chat'))
      return item
    })),
    change.files.some(file => file.path.startsWith('tests/'))
      ? action('filter', () => toggle('hideTests'), state.hideTests ? 'Show all files' : 'Hide test files') : null),
    count ? PrimaryButton('Review ' + plural(count, 'comment'), () => show('preview')) : null]
}
function chooseLine(platform, i) {
  const rows = currentFile().rows
  // A removed row and its replacement can share a number. Never merge old and new coordinates.
  const first = state.anchor
  if (first == null || first !== state.line ||
      rows.slice(Math.min(first,i), Math.max(first,i)+1).some(item => (item.sign === '-') !== (rows[i].sign === '-'))) {
    state.anchor = i
  }
  state.line = i
  render()
  main.querySelectorAll('.body').forEach(body => {
    const selected = body.querySelectorAll('.line')[i]
    const offset = selected.getBoundingClientRect().top - body.getBoundingClientRect().top
    if (offset < 0 || offset + selected.offsetHeight > body.clientHeight) {
      body.scrollTop += offset - body.clientHeight / 2
    }
  })
  main.querySelector('.' + platform + ' textarea').focus()
}
function selection() {
  const file = currentFile()
  const start = Math.min(state.anchor, state.line), end = Math.max(state.anchor, state.line)
  const rows = file.rows.slice(start, end + 1)
  const first = rows[0], last = rows.at(-1)
  const range = start === end ? first.label : (first.sign === '-' ? 'Old lines ' : 'Lines ') +
    (first.next || first.old) + '–' + (last.next || last.old)
  const key = [state.scope, state.file, start, end].join('-')
  return { key, range, path: file.path, source: scope().source,
    code: rows.map(r => (r.next || r.old) + ' ' + r.sign + ' ' + r.text).join('\n') }
}
function commentText(note) {
  return note.path + ' · ' + note.range + ' · ' + note.source + '\n' + note.code + '\n' + note.text
}
function diff(platform) {
  const file = currentFile()
  const selected = state.line != null
  const start = Math.min(state.anchor, state.line), end = Math.max(state.anchor, state.line)
  const list = el('div', 'diff', ...file.rows.map((item, i) =>
    DiffLine(item, selected && i >= start && i <= end, () => chooseLine(platform, i))))
  const body = el('div', 'body patch', row(label(file.path), scope().source), list)
  if (!selected) return [body, el('small', 'hint', 'Select a line, then another to extend the range.')]
  const note = selection()
  const value = state.notes[note.key] || ''
  const save = action('save', () => {
    state.comments.push({ ...note, text: state.notes[note.key].trim() })
    delete state.notes[note.key]
    show('changes')
  }, 'Add comment')
  save.disabled = !value.trim()
  return [body, el('div', 'range row', action('', () => show('diff', state.file), 'Clear'), note.range, save),
    Composer(note.key, value, 'Comment on ' + note.range.toLowerCase(), text => edit(note.key, text), text => {
      delete state.notes[note.key]
      send(note.path + ' · ' + note.range + '\n' + text)
    })]
}
function preview() {
  const notes = state.comments
  const files = new Set(notes.map(note => note.path)).size
  return [el('div', 'body preview',
    row(AgentIcon(), el('div', 'label', el('b', '', review.title), el('small', '', 'Codex · ' + review.branch)),
      icon('lock'), el('small', '', 'Chat only')),
    SectionHeader(plural(notes.length, 'comment') + ' · ' + plural(files, 'file')),
    ...notes.map((note, index) => {
      if (state.editing != null && state.editing !== index) return null
      if (state.editing === index) {
        return el('div', 'comment', el('b', '', note.path), el('pre', '', note.code),
          Composer('editing', state.notes.editing, 'Edit comment', text => edit('editing', text), text => {
            note.text = text
            show('preview')
          }), action('', () => show('preview'), 'Cancel'))
      }
      return CommentCard(note, () => {
        state.editing = index
        state.notes.editing = note.text
        render()
      }, () => {
        notes.splice(index, 1)
        show(notes.length ? 'preview' : 'changes')
      })
    })),
    state.editing == null ? el('div', 'delivery', state.draft ? el('small', '', 'Your draft stays unsent', el('small', '', state.draft)) : null,
      PrimaryButton('Send to this chat', () => {
        state.comments = []
        send(notes.map(commentText).join('\n\n'))
      }), el('small', '', 'One simulated prompt. Nothing posts to GitHub.')) : null]
}
function examples(platform) {
  const sample = (name, ...nodes) => el('div', 'sample', el('small', '', name), ...nodes)
  const file = latest.files[0]
  return [el('div', 'body catalog',
    sample('AgentIcon  /  Pill  /  StatusGlyph', row(AgentIcon(), Pill(review.duration)),
      ...['working', 'blocked', 'done', 'idle', 'unknown'].map(status => row(StatusGlyph(status), status))),
    sample('TurnSummary  /  StepRow', completion(), StepRow(review.steps[0])),
    sample('ReviewLink  /  DiffCounts', ReviewLink(latest, () => show('changes'))),
    sample('Segmented  /  SectionHeader', scopes(), SectionHeader('Changed files', DiffCounts(scope()))),
    sample('FileRow', FileRow(file, () => { state.scope = 0; show('diff', 0) })),
    sample('DiffLine', ...file.rows.slice(0, 3).map((line, i) =>
      DiffLine(line, false, () => { state.scope = 0; show('diff', 0, i) }))),
    sample('CommentCard', CommentCard({path: file.path, source: latest.source,
      range: file.rows[2].label, code: file.rows[2].text, text: 'Only retry network errors.'})),
    sample('NextStepPill', state.suggestion ? suggestion() : action('', () => toggle('suggestion'), 'Restore suggestion')),
    sample('Composer', draftField(), platform === 'desktop' ? ComposerFooter(review) : null))]
}
function screen(platform) {
  const desktop = platform === 'desktop'
  const page = catalog ? 'catalog' : state.page
  const title = { catalog: 'Components', steps: 'Turn steps', changes: 'Changes', preview: 'Review comments' }[page]
  const back = () => {
    if (catalog) { catalog = false; render() }
    else show(page === 'diff' || page === 'preview' ? 'changes' : 'chat')
  }
  const content = {
    catalog: () => examples(platform), chat: () => chat(platform), changes, preview, diff: () => diff(platform),
    steps: () => [el('div', 'body', el('div', 'group', ...review.steps.map(StepRow)))]
  }[page]()
  const heading = page === 'chat' ? null : SheetHeader(title || currentFile().path.split('/').at(-1),
    platform, back, ['catalog','changes','steps'].includes(page))
  const pane = el('div', 'pane ' + (page === 'chat' ? 'chat' : 'sheet'), heading, ...content)
  const view = surface(platform, scheme, pane)
  if (desktop) {
    if (state.sidebar) view.prepend(WorkspaceSidebar(review, () => show('chat')))
    view.append(el('div', 'status-bar row', icon('computer'), label('Local'), icon('theme'), 'Theme',
      icon('keyboard'), 'Shortcuts', icon('github'), 'Report issue'))
  } else view.prepend(StatusBar())
  return el('article', desktop ? 'wide' : '', el('div', 'caption',
    { ios: 'iOS', android: 'Android', desktop: 'Desktop' }[platform], '  /  Simulated'), view)
}
function render() {
  for (const button of document.querySelectorAll('[data-mode]')) {
    button.setAttribute('aria-pressed', button.dataset.mode === mode)
  }
  document.querySelector('#catalog').setAttribute('aria-pressed', catalog)
  document.querySelector('#theme').textContent = scheme === 'light' ? 'Dark' : 'Light'
  const positions = new Map()
  for (const body of main.querySelectorAll('.body')) {
    const key = body.closest('.device').getAttribute('aria-label') + body.className
    positions.set(key, body.scrollTop)
  }
  main.replaceChildren(...(mode === 'both' ? ['ios','android'] : [mode]).map(screen))
  for (const body of main.querySelectorAll('.body')) {
    const key = body.closest('.device').getAttribute('aria-label') + body.className
    const latest = body.classList.contains('transcript') && !state.history
    body.scrollTop = latest ? body.scrollHeight : positions.get(key) || 0
  }
}
for (const button of document.querySelectorAll('[data-mode]')) {
  button.onclick = () => { mode = button.dataset.mode; render() }
}
document.querySelector('#theme').onclick = () => { scheme = scheme === 'light' ? 'dark' : 'light'; render() }
document.querySelector('#catalog').onclick = () => { catalog = !catalog; render() }
document.querySelector('#reset').onclick = () => { state = fresh(); catalog = false; render() }
render()
