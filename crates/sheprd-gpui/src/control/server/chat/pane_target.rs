//! The pane a request names with `--pane`. One that does not exist is refused
//! with the IDs that would work, never swapped for the pane in front: a
//! terminal's bare ID, as `tab list` shows it, is not a pane ID.
use super::{not_found, start_code};
use crate::{
    SheprdWindow,
    chat::{StartError, core_pane::is_key},
    control::protocol::Response,
};
use gpui::App;

/// The most IDs a refusal suggests.
const MAX_SUGGESTED: usize = 4;

/// Whether `pane` can be started beside as it is written. A herdr-core key is
/// looked up by the start itself.
pub(super) fn known(view: &SheprdWindow, pane: &str) -> bool {
    is_key(pane) || view.lists_pane(pane)
}

/// The refusal of a `pane` nothing has. `None` for one that may exist, which
/// includes any Herdr pane ID while the window has no list of panes.
pub(super) fn refuse_unknown(view: &SheprdWindow, pane: &str, cx: &App) -> Option<Response> {
    if known(view, pane) {
        return None;
    }
    let listed = view.live.snapshot.is_some() && view.live.status.is_connected();
    if !listed && view.core_keys_named(pane, cx).is_empty() {
        return None;
    }
    Some(missing(view, pane, cx))
}

/// The answer to a start that failed with `error` beside the pane `named`.
pub(super) fn refusal(
    view: &SheprdWindow,
    error: &StartError,
    named: Option<&str>,
    cx: &App,
) -> Response {
    match (error, named) {
        (StartError::PaneMissing, Some(pane)) => missing(view, pane, cx),
        _ => Response::error(start_code(error), error.to_string()),
    }
}

fn missing(view: &SheprdWindow, pane: &str, cx: &App) -> Response {
    let keys = view.core_keys_named(pane, cx);
    let hint = if keys.is_empty() {
        "Use a pane_id from `sheprd chat --json`, core:ID for a Herdr 2 or tmux terminal, \
         or a Herdr 1 pane ID of the host the window shows"
            .to_owned()
    } else {
        let keys: Vec<_> = keys
            .iter()
            .take(MAX_SUGGESTED)
            .map(|key| format!("--pane {key}"))
            .collect();
        format!("That is a terminal's bare ID; use {}", keys.join(" or "))
    };
    not_found(format!(
        "No pane {pane:?} was found, so no chat was started. {hint}"
    ))
}
