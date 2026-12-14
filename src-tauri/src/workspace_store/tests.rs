use super::*;
use std::{env, process::{self, Command}};

fn draft(text: &str) -> Workspace {
    Workspace {
        active: Some("draft".into()),
        drafts: vec![Draft { id: "draft".into(), title: "Draft".into(), text: text.into(), document: None, editor_position: None }],
    }
}

fn formatted_draft(text: &str) -> Workspace {
    let mut workspace = draft(&format!("{text}\n"));
    workspace.drafts[0].document = Some(serde_json::from_value(serde_json::json!({
        "type": "doc",
        "content": [
            {"type": "paragraph", "attrs": {"align": "center", "line": "1.2", "after": "12"}, "content": [
                {"type": "text", "text": text, "marks": [
                    {"type": "bold"},
                    {"type": "font", "attrs": {"value": "Georgia"}},
                    {"type": "tracking", "attrs": {"value": "0.25"}},
                    {"type": "link", "attrs": {"value": "https://example.com/read"}}
                ]}
            ]},
            {"type": "paragraph"}
        ]
    })).unwrap());
    workspace.drafts[0].editor_position = Some(serde_json::from_value(
        serde_json::json!({"anchor": 1, "head": text.encode_utf16().count() + 1, "scrollTop": 32}),
    ).unwrap());
    workspace
}

#[test]
fn workspace_recovers_acknowledged_commit_and_rejects_stale_updates() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("workspace.sqlite");
    let result = Command::new(env::current_exe().unwrap())
        .args(["--exact", "workspace_store::tests::interrupted_writer"])
        .env("DIGVATION_WORKSPACE_TEST_FILE", &path)
        .status()
        .unwrap();
    assert_eq!(result.code(), Some(73));
    let reopened = Store::open(&path).unwrap();
    let snapshot = reopened.load().unwrap();
    assert_eq!(snapshot.revision, 1);
    assert_eq!(snapshot.workspace, formatted_draft("Acknowledged"));
    assert_eq!(reopened.save(0, &draft("Stale")), Err(Error::Conflict));
    assert_eq!(reopened.load().unwrap().workspace, formatted_draft("Acknowledged"));
    assert_eq!(reopened.save(1, &draft("Next")), Ok(2));
    assert_eq!(Store::open(&path).unwrap().load().unwrap().workspace, draft("Next"));
}

#[test]
fn interrupted_writer() {
    let Some(path) = env::var_os("DIGVATION_WORKSPACE_TEST_FILE") else {
        return;
    };
    let mut store = Store::open(Path::new(&path)).unwrap();
    assert_eq!(store.save(0, &formatted_draft("Acknowledged")), Ok(1));
    let transaction = store.0.transaction().unwrap();
    transaction.execute(
        "UPDATE workspace SET revision = 2, payload = ?1 WHERE singleton = 1",
        [serde_json::to_string(&formatted_draft("Uncommitted")).unwrap()],
    ).unwrap();
    process::exit(73);
}

#[test]
fn workspace_rejects_invalid_state() {
    let directory = tempfile::tempdir().unwrap();
    let store = Store::open(&directory.path().join("workspace.sqlite")).unwrap();
    let mut invalid = draft("Draft");
    invalid.active = Some("unknown".into());
    assert_eq!(store.save(0, &invalid), Err(Error::InvalidWorkspace));
    assert_eq!(store.load().unwrap().revision, 0);
}

#[test]
fn rich_draft_round_trip_validates_formatting_and_position() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("workspace.sqlite");
    let store = Store::open(&path).unwrap();
    let workspace = formatted_draft("Résumé");
    assert_eq!(store.save(0, &workspace), Ok(1));
    assert_eq!(Store::open(&path).unwrap().load().unwrap().workspace, workspace);
    let mut invalid = workspace.clone();
    invalid.drafts[0].editor_position = Some(serde_json::from_value(
        serde_json::json!({"anchor": 1, "head": 10_000, "scrollTop": 0}),
    ).unwrap());
    assert_eq!(store.save(1, &invalid), Err(Error::InvalidWorkspace));
    let mut invalid_font = serde_json::to_value(workspace.drafts[0].document.as_ref().unwrap()).unwrap();
    invalid_font["content"][0]["content"][0]["marks"][1]["attrs"]["value"] = "unsupported".into();
    invalid = workspace.clone();
    invalid.drafts[0].document = Some(serde_json::from_value(invalid_font).unwrap());
    assert_eq!(store.save(1, &invalid), Err(Error::InvalidWorkspace));
    let mut invalid_link = serde_json::to_value(workspace.drafts[0].document.as_ref().unwrap()).unwrap();
    invalid_link["content"][0]["content"][0]["marks"][3]["attrs"]["value"] = "http://example.com/read".into();
    invalid = workspace.clone();
    invalid.drafts[0].document = Some(serde_json::from_value(invalid_link).unwrap());
    assert_eq!(store.save(1, &invalid), Err(Error::InvalidWorkspace));
    invalid = workspace.clone();
    invalid.drafts[0].text = "different".into();
    assert_eq!(store.save(1, &invalid), Err(Error::InvalidWorkspace));
    assert_eq!(store.load().unwrap().workspace, workspace);
}

#[test]
fn workspace_store_leaves_an_unrelated_database_untouched() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("workspace.sqlite");
    let original = Connection::open(&path).unwrap();
    original.execute_batch("CREATE TABLE keep_me (value TEXT);").unwrap();
    drop(original);
    let before = std::fs::read(&path).unwrap();
    assert!(matches!(Store::open(&path), Err(Error::StorageUnavailable)));
    assert_eq!(std::fs::read(&path).unwrap(), before);
}
