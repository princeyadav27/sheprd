# Sheprd design previews

Try a change as a working interaction before implementing it in the apps.
The first example takes a chat through review, file selection, a line comment
and a simulated send. It uses a sample project, no account, daemon or network.

## Try it

Run `just prototype` at the repository root with Node installed. Open
`target/prototypes/Sheprd.html` in a browser. The one file works offline.
Choose **Components** for live examples, **Compare** for synchronized iOS
and Android views, or **Desktop** for the workspace. Try dark mode, too.
Open directly with `#compare`, `#desktop`, `#ios`, `#android` or `#components`
appended to the file URL. These presets contain no drafts or comments.

1. Replace the chat draft. Open **Review changes** and choose **retry.ts**.
2. Type on the removed line 39, then on the added line 39. Switch platforms.
3. Select the removed line again. Send its comment and check that the
   original chat draft is still there. **Reset** restarts the example.
4. For a batch, select the first and last lines of a range on the same
   side of the diff. Type a note and choose **Add comment** instead of
   the send arrow. Add one on another file, then use **Review 2 comments**.
   Edit or remove a note and choose **Send to this chat**. Each excerpt
   retains its source even if you switch scopes between comments.
5. Expand **Finished in 46s** to inspect the steps. On the HTML desktop,
   click **Bubbles** to toggle the timeline. On a phone use the note icon
   for earlier messages and the star to toggle the favorite state.
   In HTML, Shift+Enter starts another line and Enter submits.

For a second implementation, install Moonframe. The build finds the macOS app
in `/Applications`. Elsewhere, set `MOONFRAME_COMPONENTS` to its installed
`app/components` directory before building. Run the following on macOS or
substitute the installed `moonframe` executable.

```sh
/Applications/Moonframe.app/Contents/MacOS/moonframe --no-user --dev target/prototypes/moonframe
```

Repeat the steps in the standalone window. The two runtimes start with the
same fixture and keep independent state. Use **View → Components** for the
Luau examples. The window models the chat pane. The workspace sidebar and
platform switches are HTML only. Sends show the latest message locally.
The three scopes show fixed sample patches. Changing scope selects a file
list and labels the source. There is no live Git lookup or agent reply.
The sidebar, status bar, model labels and attachment glyph illustrate layout.
The examples omit OS keyboards, uploads and turn history beyond the sample.
Moonframe uses its own theme, single-line composer and inline steps.

## Build a prototype

- Edit [review.json](review.json) to change the conversation and diff. Prefix
  each code line with a space, `+` or `-`. [build.mjs](build.mjs) computes the
  totals and old/new line labels once for both renderers. List the paths in
  each scope, with the current turn first. Use synthetic data.
- Compose HTML with [kit.js](html/kit.js) and [kit.css](html/kit.css).
  [review.js](html/review.js) owns navigation, draft state and the component
  gallery. Pass callbacks to controls and keep text as text nodes. The HTML
  shell embeds repository icons and [mobile tokens](../mobile-tokens.json).
  [Chat components](html/chat.js) keep platform headers, transcript rows and
  composer controls separate. [Mobile styles](html/mobile.css) model iOS
  grouped sheets and the [Android brand scheme](../../android/app/src/main/kotlin/org/sheprd/remote/ui/theme/SheprdTheme.kt).
  [Desktop styles](html/desktop.css) follow the [GPUI chat captures](../../docs/screenshots/chat-composer-one-line-footer).
  System typography, glass materials and platform icons are approximate.
- For Moonframe, compose `use` components in [main.luau](moonframe/main.luau).
  Keep effects in the shell. The build copies five stock controls and
  Sheprd's status mark alongside the [preview components](moonframe/components/).
  Rebuild after editing source. Generated files live under `target/`.
- Compare the same state at the same width. Check content, order, target size,
  focus and draft survival before comparing pixels. Verify final behavior in
  the [native catalogs](../../docs/mobile-design-system.md) and the
  [desktop app](../../docs/moonframe.md). Prototypes do not register new
  native components. Keep the sandboxed [chat kit](../components/kit.luau)
  separate from application screens.

| HTML | Moonframe | What to compare |
| --- | --- | --- |
| `StatusGlyph`, `TurnSummary`, `StepRow` | `sheprd-status-dot`, `turn-summary` | Completion mark, duration and tool order |
| `Segmented` | `segmented` | Latest turn, working tree and branch |
| `CommentCard` | `review-comment` | Excerpts, scope, edit and remove |
| `ComposerFooter`, `Pill` | `composer-footer`, `pill` | Model, effort and permission |
| Chat bubbles | `chat-message` | Author, order and wrapping |
| `ReviewLink`, `FileRow`, `DiffCounts` | `review-row`, `diff-counts` | Path, totals and navigation |
| `DiffLine` | `review-line` | Old vs new line identity, selection |
| `Composer` | `composer` | Draft, comment and send |

For example, here is a file picker for the current review in each renderer.

```js
const rows = scope().files.map((file, i) => FileRow(file, () => show('diff', i)))
const picker = el('div', 'group', ...rows)
```

```luau
local reviewRow = use "review-row"
local rows = {}
for i, file in review.scopes[state.scope].files do
    table.insert(rows, reviewRow { change = file, msg = { file = i } })
end
local picker = ui.column { table.unpack(rows) }
```

## Checks

Both tests build in a temporary directory. The first needs `playwright-core`
on Node's module path and Chromium installed for it, or `CHROMIUM` set to a
Chromium executable. The second uses Moonframe's headless validator and
drives the shell's update and view functions. It does not test OS input.

```sh
node design/prototypes/test.cjs
MOONFRAME_BIN=/Applications/Moonframe.app/Contents/MacOS/moonframe node design/prototypes/test.cjs --moonframe
```

## Plan for a working demo

[Quiet's demo](https://quiet.md/demo/?lib=han-meimei) starts with a populated
notebook. Give Sheprd visitors a similarly useful first action. Start in a
workspace where an agent has finished a change and the visitor can review it.

1. **Review flow implemented.** The tests cover scope changes, range
   selection, editing and removing comments, simulated delivery and draft
   survival in both renderers. Check system input separately on devices.
2. **Make the workspace navigable.** Add a second sample project, a working
   agent and one waiting for an answer. Build Home and Workspaces from the
   mobile catalog, and sidebar, tabs and splits from the desktop layouts.
   Switching away and back must restore the draft and selected line per chat.
3. **Make variants cheap.** Extend the platform links with scenario, theme and step.
   Keep typed text out of URLs. Show the matching HTML and Luau snippets
   beside each specimen. Capture light, dark, narrow and large-text states
   with matching fixture IDs so reviewers can spot drift against native.
4. **Pilot a website embed.** Export one isolated, resettable example. Load
   it on demand with a still fallback. Check keyboard entry and exit, touch
   scrolling, initial download size, offline use and zero outgoing actions.
   Keep real providers, file access and credentials out of the demo.
5. **Decide how much native behavior to share.** If maintaining two sets of
   interactions causes drift, try one pure state transition in WebAssembly.
   Compare startup cost and behavior with the fixture version before
   committing to a larger port. Publishing is a separate decision.
