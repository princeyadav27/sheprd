// Platform chrome is separate from the transcript and the review state.
function MobileHeader(platform, turn, starred, toggle, history, toggleHistory) {
  const favorite = iconButton(starred ? 'star-full' : 'star', 'Favorite chat', toggle, 'favorite')
  favorite.setAttribute('aria-pressed', starred)
  const expand = iconButton('note', 'Earlier messages', toggleHistory)
  expand.setAttribute('aria-pressed', history)
  const model = 'Codex · ' + turn.model + ' · ' + turn.effort
  if (platform === 'android') {
    return el('div', 'mobile-head',
      row(icon('arrow-left'), el('div', 'label', el('b', '', turn.title), el('small', '', turn.project)), expand,
        el('span', 'meter', '22')),
      row(label(model), favorite))
  }
  return el('div', 'mobile-head',
    row(el('span', 'glass', icon('chevron-left')), el('span', 'glass', icon('tabs'), turn.project),
      label(''), el('span', 'glass', expand, el('span', 'meter', ''))),
    el('div', 'ribbon row', el('div', 'label', el('b', '', turn.title), el('small', '', model)), favorite))
}
function WorkspaceSidebar(turn, openChat) {
  return el('aside', '',
    row(icon('panel-left'), label(''), icon('chevron-left'), icon('chevron-right')),
    SectionHeader('spaces', icon('search')),
    el('div', 'active', row(StatusGlyph('done'), el('b', '', turn.project)),
      row(icon('git-branch'), turn.branch)),
    el('div', 'agent-list', SectionHeader('agents', 'grouped'),
      action('active', openChat, StatusGlyph('done'), el('div', 'label',
        row(el('b', '', turn.project), '·', label(turn.title)), row(icon('agent-codex'), 'Codex')))),
    row(icon('computer'), label('All Devices'), icon('settings')))
}
function DesktopHeader(turn, sidebar, layout, toggleSidebar, toggleLayout) {
  const button = iconButton('panel-left', 'Toggle workspace sidebar', toggleSidebar, 'toggle-sidebar')
  button.setAttribute('aria-pressed', sidebar)
  return el('div', 'desktop-head',
    el('div', 'tabs row', button, el('span', 'tab row', StatusGlyph('done'), turn.title),
      label(''), icon('panel-right'), icon('more'), icon('github')),
    el('div', 'chat-bar row', icon('agent-codex'), el('b', '', 'Codex'), label(turn.title),
      StatusGlyph('done'), 'Done', action('layout', toggleLayout, layout), icon('terminal')))
}
function ComposerFooter(turn) {
  return el('div', 'footer row', icon('plus'), icon('note'),
    ...['Codex', turn.model, turn.effort, 'Ask first'].map((text, i) =>
      el('span', 'chip', icon(['agent-codex', 'sparkles', 'pulse', 'shield'][i]), text, icon('chevron-down'))),
    label(''), el('small', '', '22%'))
}
function Message(from, text, timeline) {
  if (!timeline) return el('p', from === 'You' ? 'bubble' : '', text)
  return el('div', 'message', el('span', 'avatar', icon(from === 'You' ? 'user' : 'agent-codex')),
    el('b', '', from), el('p', '', text))
}
function StatusBar() {
  return el('div', 'system-bar row', label('09:41'), el('span', 'signal'), el('span', 'battery'))
}
