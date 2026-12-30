//! `--pane` names one pane: a miss is refused, and its brief deleted, rather
//! than started in whichever project the window has in front.
use super::*;
use crate::{
    SheprdWindow,
    browser::{Location, Scope, Store},
    chat::{core_pane::key_on, resume::Resumable},
    core_terminals::{Host, Purpose, panes::Panes},
    window::MockPeer,
    worktree_scripts::tests::connect,
};
use gpui::{Entity, TestAppContext, VisualTestContext};
use sheprd_backend::TerminalId;
use std::{path::Path, sync::Arc};

/// Herdr 1 focused on project `w1`, with `w2` behind it, and terminal `t160`
/// in a Herdr 2 space of a third project. Returns that space.
fn projects<'a>(
    peer: &MockPeer,
    cx: &'a mut TestAppContext,
) -> (Entity<SheprdWindow>, String, &'a mut VisualTestContext) {
    let (view, cx) = cx.add_window_view(fixture_window);
    let space = cx.update(|_, cx| {
        view.update(cx, |view, cx| {
            connect(view, peer, cx);
            view.config.features.acp_chats = true;
            view.endpoints[0].connection.target = sheprd_client::ConnectTarget::Local;
            view.live.local_daemon_peer = true;
            let snapshot = Arc::make_mut(view.live.snapshot.as_mut().unwrap());
            let mut other = snapshot.panes[0].clone();
            other.pane_id = "w2:p1".into();
            other.workspace_id = "w2".into();
            other.foreground_cwd = Some("/second".into());
            other.focused = false;
            snapshot.panes.push(other);
            view.endpoints[0].live = view.live.clone();
            view.chats.program = crate::chat::Program::Found("/opt/sheprd-acp".into());
            view.chats.program_briefs = true;
            view.core_terminals.pause_spawns_for_test();
            view.open_kept_workspace_behind("hub", Path::new("/hub"), terminal_tab("t160"), cx)
                .unwrap()
        })
    });
    (view, space, cx)
}

fn terminal_tab(id: &str) -> Location {
    Location::core_terminal(Panes::single(TerminalId::new(id).unwrap()), false)
}

fn start(
    caller: &Caller,
    pane: Option<&str>,
    brief: Option<Brief>,
    cx: &mut VisualTestContext,
) -> Response {
    let asked = Asked {
        agent: Some("codex".into()),
        model: None,
    };
    let to = Destination::Tab(pane.map(str::to_owned));
    let response = cx
        .cx
        .update(|cx| start_new(caller, asked, to, brief, cx).answer(cx));
    cx.run_until_parked();
    response
}

fn assert_nothing_started(view: &Entity<SheprdWindow>, cx: &mut VisualTestContext) {
    view.read_with(cx, |view, _| {
        assert!(!view.chat_starting());
        assert!(view.core_terminals.last_wanted_for_test().is_none());
        assert!(view.chats.brief.is_none());
        assert!(view.chats.creator.is_none());
    });
}

fn refused(response: Response) -> String {
    let Response::Error { code, message } = response else {
        panic!("expected a refusal, got {response:?}");
    };
    assert_eq!(code, ErrorCode::NotFound, "{message}");
    message
}

#[gpui::test]
fn a_missing_pane_starts_nothing_and_deletes_its_brief(cx: &mut TestAppContext) {
    let peer = MockPeer::advertising(&["tab.create"]);
    let (view, _, cx) = projects(&peer, cx);
    for pane in [
        "t160",
        "t999",
        "w9:p9",
        "nonsense",
        "t160,t161",
        "core:t999",
        "core:",
        "core@7:ssh:box:t160",
    ] {
        let message = refused(start(&Caller::default(), Some(pane), None, cx));
        assert!(message.contains(pane), "{message}");
        assert_nothing_started(&view, cx);

        let brief = Brief::write("Fix the hub", None).unwrap();
        let file = brief.file.clone();
        refused(start(&Caller::default(), Some(pane), Some(brief), cx));
        assert_nothing_started(&view, cx);
        assert!(!file.exists(), "{pane} left its brief");
    }
}

/// The whole request, as an agent in another Herdr 2 terminal sends it.
#[gpui::test]
fn a_bare_terminal_id_is_answered_with_its_key(cx: &mut TestAppContext) {
    let peer = MockPeer::advertising(&["tab.create"]);
    let (view, _, cx) = projects(&peer, cx);
    let request = call(ChatOp::New {
        agent: Some("codex".into()),
        pane: Some("t160".into()),
        model: None,
        prompt: Some("Fix the hub".into()),
        no_push: false,
    });
    let (incoming, answer) =
        socket::Incoming::relayed(crate::control::protocol::Request::Chat(request.clone()));
    let mut watches = Watches::default();
    cx.cx
        .update(|cx| serve_parked(request, incoming, &mut watches, cx));
    cx.run_until_parked();
    cx.cx.update(|cx| watches.serve(cx));
    let message = refused(answer.poll().unwrap());
    assert!(message.contains("--pane core:t160"), "{message}");
    assert_nothing_started(&view, cx);
}

#[gpui::test]
fn a_terminals_key_starts_in_its_own_space(cx: &mut TestAppContext) {
    let peer = MockPeer::advertising(&["tab.create"]);
    let (view, space, cx) = projects(&peer, cx);
    let brief = Brief::write("Fix the hub", None).unwrap();
    let file = brief.program_file();
    for brief in [None, Some(brief)] {
        let briefed = brief.is_some();
        let response = start(&Caller::default(), Some("core:t160"), brief, cx);
        assert!(matches!(response, Response::Chat { .. }), "{response:?}");
        view.update(cx, |view, _| {
            assert!(!view.chat_starting(), "Herdr 1 was asked for a tab");
            let (purpose, spawn) = view.core_terminals.last_wanted_for_test().unwrap();
            assert!(
                matches!(purpose, Purpose::Tab { workspace, focus: false, .. } if *workspace == space)
            );
            assert_eq!(spawn.argv.contains(&file), briefed);
            view.pop_wanted_tab_for_test().unwrap();
        });
    }
}

#[gpui::test]
fn a_herdr_pane_starts_in_its_own_workspace(cx: &mut TestAppContext) {
    let mut peer = MockPeer::advertising(&["tab.create"]);
    let (view, _, cx) = projects(&peer, cx);
    let brief = Brief::write("Fix the second", None).unwrap();
    let response = start(&Caller::default(), Some("w2:p1"), Some(brief.clone()), cx);
    assert!(matches!(response, Response::Chat { .. }), "{response:?}");
    let tab = peer.request();
    assert_eq!(tab["method"], "tab.create");
    assert_eq!(tab["params"]["workspace_id"], "w2");
    assert_eq!(tab["params"]["cwd"], "/second");
    assert_eq!(tab["params"]["focus"], false);
    view.read_with(cx, |view, _| {
        assert!(view.core_terminals.last_wanted_for_test().is_none());
    });
    brief.discard();
}

/// Only a request that names no pane uses the focused one, also when the
/// caller's own pane has moved since its shell started.
#[gpui::test]
fn without_a_pane_the_focused_workspace_is_used(cx: &mut TestAppContext) {
    for own in [None, Some("w1:p1"), Some("w1:p-moved")] {
        let mut peer = MockPeer::advertising(&["tab.create"]);
        let (_view, _, cx) = projects(&peer, cx);
        let window = cx.update(|window, _| window.window_handle().window_id().as_u64());
        let caller = Caller {
            window: Some(window),
            pane_id: own.map(str::to_owned),
            ..Caller::default()
        };
        let response = start(&caller, None, None, cx);
        assert!(matches!(response, Response::Chat { .. }), "{response:?}");
        assert_eq!(peer.request()["params"]["workspace_id"], "w1");
    }
}

#[gpui::test]
fn a_bare_id_on_several_hosts_names_every_key(cx: &mut TestAppContext) {
    let mut peer = MockPeer::advertising(&["tab.create"]);
    let (view, _, cx) = projects(&peer, cx);
    let box_scope = Scope::endpoint("ssh:box");
    cx.update(|_, cx| {
        Store::update(cx, |store| {
            store.open(
                box_scope.clone(),
                "remote",
                Some(terminal_tab("t160")),
                None,
            )
        })
        .unwrap()
    });
    let remote = key_on(&Host::Remote(box_scope), &TerminalId::new("t160").unwrap());
    let message = refused(start(&Caller::default(), Some("t160"), None, cx));
    assert!(message.contains("--pane core:t160"), "{message}");
    assert!(message.contains(&format!("--pane {remote}")), "{message}");
    assert_nothing_started(&view, cx);

    // A Herdr 1 pane that has exactly that ID is the pane that was named.
    view.update(cx, |view, _| {
        let snapshot = Arc::make_mut(view.live.snapshot.as_mut().unwrap());
        snapshot.panes[1].pane_id = "t160".into();
    });
    let response = start(&Caller::default(), Some("t160"), None, cx);
    assert!(matches!(response, Response::Chat { .. }), "{response:?}");
    assert_eq!(peer.request()["params"]["workspace_id"], "w2");
}

/// The hint needs no Herdr 1, which a Herdr 2 user may not run.
#[gpui::test]
fn without_herdr_one_a_bare_id_still_gets_its_key(cx: &mut TestAppContext) {
    let peer = MockPeer::advertising(&["tab.create"]);
    let (view, _, cx) = projects(&peer, cx);
    view.update(cx, |view, _| view.live.snapshot = None);
    let message = refused(start(&Caller::default(), Some("t160"), None, cx));
    assert!(message.contains("--pane core:t160"), "{message}");
    // Whether a Herdr 1 pane exists is not known: the connection is.
    let unknown = start(&Caller::default(), Some("w2:p1"), None, cx);
    assert_eq!(code(&unknown), Some(ErrorCode::Failed), "{unknown:?}");
    assert_nothing_started(&view, cx);
}

#[gpui::test]
fn a_session_resumes_beside_the_named_pane_or_not_at_all(cx: &mut TestAppContext) {
    let mut peer = MockPeer::advertising(&["tab.create"]);
    let (view, _, cx) = projects(&peer, cx);
    // A Herdr 2 space in front, which used to win over the named pane.
    cx.update(|window, cx| {
        view.update(cx, |view, cx| {
            view.open_kept_workspace(
                Some("front"),
                Path::new("/front"),
                terminal_tab("t1"),
                window,
                cx,
            )
            .unwrap();
        });
    });
    let resume = |pane: &str| {
        let row = Resumable {
            agent: sheprd_chat_protocol::Agent::Claude,
            session: format!("session-{pane}"),
            cwd: "/second".into(),
            branch: None,
            title: None,
            messages: 1,
            updated_at: None,
        };
        let session = row.session.clone();
        let pane = Some(pane.to_owned());
        cx.cx.update(|cx| {
            resume::continue_session(&Caller::default(), &session, vec![row], pane, cx)
        })
    };
    for pane in ["t160", "w9:p9", "core:t999"] {
        refused(resume(pane));
    }
    let response = resume("w2:p1");
    assert!(matches!(response, Response::Chat { .. }), "{response:?}");
    assert_eq!(peer.request()["params"]["workspace_id"], "w2");
    view.read_with(cx, |view, _| {
        assert!(view.core_terminals.last_wanted_for_test().is_none());
    });
}
