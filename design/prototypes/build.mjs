// Build both previews from the same synthetic data. No server or node_modules.
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve, join } from 'node:path'

const root = fileURLToPath(new URL('.', import.meta.url))
const read = path => readFileSync(join(root, path), 'utf8')
const out = resolve(process.argv[2] || join(root, '../../target/prototypes'))
const tokens = JSON.parse(read('../mobile-tokens.json'))
const review = JSON.parse(read('review.json'))
for (const file of review.files) {
  file.added = file.lines.filter(line => line.startsWith('+')).length
  file.removed = file.lines.filter(line => line.startsWith('-')).length
  let old = file.start, next = file.start
  file.rows = file.lines.map(line => {
    const sign = line[0]
    if (!['+', '-', ' '].includes(sign)) throw Error('Missing diff marker in ' + file.path)
    const label = sign === '-' ? 'Old line ' + old : 'Line ' + next
    if (sign !== '+') old++
    if (sign !== '-') next++
    return { sign, label, old: sign === '+' ? '' : String(old - 1), next: sign === '-' ? '' : String(next - 1), text: line.slice(1) }
  })
  delete file.lines
}
for (const scope of review.scopes) {
  scope.files = scope.paths.map(path => {
    const file = review.files.find(item => item.path === path)
    if (!file) throw Error('Unknown file ' + path)
    return file
  })
  delete scope.paths
  for (const key of ['added', 'removed']) {
    scope[key] = scope.files.reduce((sum, file) => sum + file[key], 0)
  }
}
delete review.files

const icons = [
  'arrow-up', 'arrow-left', 'agent-codex', 'check', 'chevron-left', 'chevron-right', 'chevron-down',
  'git-branch', 'file', 'code', 'computer', 'copy', 'pin', 'plus', 'lock', 'pass', 'close', 'terminal',
  'star-full', 'star', 'user', 'panel-left', 'panel-right', 'note', 'chat', 'shield', 'settings',
  'search', 'sparkles', 'github', 'tabs', 'library', 'pulse', 'keyboard', 'mic', 'more', 'theme',
  'status-mark-blocked', 'status-mark-working', 'status-mark-done', 'status-mark-idle', 'status-mark-unknown'
]
const symbols = icons.map(name => read('../../assets/icons/' + name + '.svg')
  .replace('<svg ', '<symbol id="i-' + name + '" ').replace('</svg>', '</symbol>')).join('')
const json = data => JSON.stringify(data).replaceAll('<', '\\u003c')
const html = read('html/preview.html')
  .replace('<!-- icons -->', () => symbols)
  .replace('/* styles */', () => [read('html/kit.css'), read('html/mobile.css'), read('html/desktop.css')].join('\n'))
  .replace('/* scripts */', () => [
    'const tokens = ' + json(tokens), 'const review = ' + json(review),
    read('html/kit.js'), read('html/chat.js'), read('html/review.js')
  ].join('\n'))

// Only encode the fixture's JSON values. Keep user-entered drafts in memory.
function luau(value) {
  if (Array.isArray(value)) return '{' + value.map(luau).join(', ') + '}'
  if (value && typeof value === 'object') {
    return '{' + Object.entries(value).map(([k,v]) => '["' + k + '"] = ' + luau(v)).join(', ') + '}'
  }
  return JSON.stringify(value)
}
mkdirSync(out, { recursive: true })
writeFileSync(join(out, 'Sheprd.html'), html)
console.log(join(out, 'Sheprd.html'))

const stock = process.env.MOONFRAME_COMPONENTS || '/Applications/Moonframe.app/Contents/Resources/app/components'
if (!existsSync(stock) && !process.env.MOONFRAME_COMPONENTS) {
  console.warn('HTML only. Set MOONFRAME_COMPONENTS to the installed app/components for Luau.')
  process.exit(0)
}
const app = join(out, 'moonframe')
mkdirSync(join(app, 'components'), { recursive: true })
for (const name of ['chat-message.luau', 'composer.luau', 'diff-counts.luau', 'segmented.luau', 'pill.luau']) {
  copyFileSync(join(stock, name), join(app, 'components', name))
}
for (const name of readdirSync(join(root, 'moonframe/components'))) {
  copyFileSync(join(root, 'moonframe/components', name), join(app, 'components', name))
}
const status = 'sheprd-status-dot.luau'
copyFileSync(join(root, '../../crates/sheprd-gpui/moonframe/app/components', status), join(app, 'components', status))
writeFileSync(join(app, 'main.luau'), 'local review = ' + luau(review) + '\n' + read('moonframe/main.luau'))
console.log(app)
