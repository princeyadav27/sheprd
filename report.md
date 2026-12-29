# PR #2840: `sheprd simulator` on a real Mac

- Head: `fa1e69eaa29ee981b7d17a3059ee3e96abb58ccb` (debug build of the CLI, talking to the installed app, 20261228.526)
- macOS 27.0.1 (26A434), Xcode 27.3 (27C47), Node v26.13.1, serve-sim 0.1.50
- A: `sheprd-shot-a`, iPhone 17. B: `sheprd-shot-b`, iPad Air 11-inch (M4). Both new, iOS 27.2

| Step | Result |
| --- | --- |
| 1. `simulator list` | Passed |
| 1. `simulator open A B --json`, both shut down | First try failed, second passed (finding 1) |
| 1. Token in the output of `simulator` commands or in process arguments | None found |
| 2. Live picture in both tabs, signed in | Passed, once the Sheprd window was active (finding 3) |
| 2. No token left in the tab's address | A passed. **B failed** (finding 2) |
| 2. Different apps | Passed: Settings in A, Calendar in B |
| 3. Tap in A changes A and not B | Passed, but not as a click in the page (see below) |
| 4. Request without a token | Passed: 401 on both ports |
| 4. Open A again | Passed: same port, `"started": false` |
| 5. `simulator stop A B` | Passed: no serve-sim process of either left, both simulators still booted |

## Findings

1. **First open failed.** Exit 5 after 24.9 s, which included the first serve-sim download and booting A:
   `{"error":{"code":"not_found","message":"No Sheprd window shows a workspace"}}`
   A was left booted and B was never started. The same command worked a few minutes later from the same chat. Cause not established.
2. **The token stays in the second tab's address.** `sheprd browser list` printed `http://localhost:PORT/#token=...` for both tabs until their pages loaded. After loading, A's address was clean, but B's still had the token while B was live and signed in.
   Likely cause, not proven: serve-sim removes the fragment only in the sign-in page it serves with a 401. A's cookie is for `localhost` on any port, so B was already signed in and never got that page.
3. **Background tabs do not load while the Sheprd window is inactive.** `browser screenshot` answered `The page has not loaded yet and its window is inactive` until the window was next active. This is existing app behaviour on macOS.
4. **iPad frame.** The iPad picture is drawn inside a tall phone-shaped frame with black bars above and below. `ipad.png` shows it as it appeared.
5. A later capture of A briefly showed a "Connecting..." overlay on the picture; the capture after the tap was live again.

## Time to first picture

Not measured in one go, because of finding 3.

- Successful `open` of both, from shut down, serve-sim already installed: 31.8 s until the command returned
- After the window became active: picture seen within 1.8 s (B) and 4.1 s (A)

## How it was captured

- `sheprd browser screenshot TAB PATH`, unedited. It does capture the live video.
- `sheprd browser` has no tap or click command. The tap on General went through the live view's own server with `serve-sim tap`, so a mouse click in the page is **not tested**. B's page and its simulator screenshot were byte-identical before and after.
- Calendar's requests for contacts, location and notifications in B were declined. No macOS permission prompt was reported by any command.
