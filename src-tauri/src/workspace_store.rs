use rusqlite::{Connection, OpenFlags, TransactionBehavior, params};
use serde::{Deserialize, Serialize};
use std::{collections::HashSet, path::Path, time::Duration};

mod authored;
use authored::{DraftDocument, EditorPosition};

const MAX_DRAFTS: usize = 32;
const MAX_SNAPSHOT_BYTES: usize = 7 * 1024 * 1024;
const WORKSPACE_APPLICATION_ID: i32 = 0x44504453;

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Draft {
    id: String,
    title: String,
    text: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    document: Option<DraftDocument>,
    #[serde(default, rename = "editorPosition", skip_serializing_if = "Option::is_none")]
    editor_position: Option<EditorPosition>,
}

#[derive(Clone, Debug, Default, Deserialize, Serialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Workspace {
    drafts: Vec<Draft>,
    active: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct Snapshot {
    revision: u32,
    workspace: Workspace,
}

#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum Error {
    Unauthorized,
    InvalidWorkspace,
    StorageUnavailable,
    Conflict,
}

pub struct Store(Connection);

impl Store {
    pub fn open(path: &Path) -> Result<Self, Error> {
        let mut connection = Connection::open_with_flags(
            path,
            OpenFlags::default() | OpenFlags::SQLITE_OPEN_NOFOLLOW,
        ).map_err(storage)?;
        connection.busy_timeout(Duration::from_secs(3)).map_err(storage)?;
        connection.execute_batch("PRAGMA trusted_schema=OFF;").map_err(storage)?;
        let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate).map_err(storage)?;
        let signature: i32 = transaction.query_row("PRAGMA application_id", [], |row| row.get(0)).map_err(storage)?;
        if signature == 0 {
            let empty: bool = transaction.query_row(
                "SELECT NOT EXISTS (SELECT 1 FROM sqlite_schema)", [], |row| row.get(0),
            ).map_err(storage)?;
            if !empty {
                return Err(Error::StorageUnavailable);
            }
            transaction.execute_batch(
                "CREATE TABLE workspace (
                     singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
                     revision INTEGER NOT NULL CHECK (revision BETWEEN 0 AND 4294967295),
                     payload TEXT NOT NULL
                 ) STRICT;
                 INSERT INTO workspace(singleton, revision, payload)
                 VALUES (1, 0, '{\"drafts\":[],\"active\":null}');",
            ).map_err(storage)?;
            transaction.pragma_update(None, "application_id", WORKSPACE_APPLICATION_ID).map_err(storage)?;
        } else if signature != WORKSPACE_APPLICATION_ID {
            return Err(Error::StorageUnavailable);
        }
        transaction.commit().map_err(storage)?;
        let journal: String = connection.query_row("PRAGMA journal_mode=WAL", [], |row| row.get(0)).map_err(storage)?;
        if journal != "wal" {
            return Err(Error::StorageUnavailable);
        }
        connection.execute_batch("PRAGMA synchronous=FULL;").map_err(storage)?;
        Ok(Self(connection))
    }

    pub fn load(&self) -> Result<Snapshot, Error> {
        let (revision, payload): (u32, String) = self.0.query_row(
            "SELECT revision, payload FROM workspace
             WHERE singleton = 1 AND length(CAST(payload AS BLOB)) <= ?1",
            [MAX_SNAPSHOT_BYTES as i64],
            |row| Ok((row.get(0)?, row.get(1)?)),
        ).map_err(storage)?;
        let workspace = serde_json::from_str(&payload).map_err(|_| Error::StorageUnavailable)?;
        validate(&workspace).map_err(|_| Error::StorageUnavailable)?;
        Ok(Snapshot { revision, workspace })
    }

    pub fn save(&self, expected: u32, workspace: &Workspace) -> Result<u32, Error> {
        validate(workspace)?;
        let payload = serde_json::to_string(workspace).map_err(|_| Error::InvalidWorkspace)?;
        if payload.len() > MAX_SNAPSHOT_BYTES {
            return Err(Error::InvalidWorkspace);
        }
        let next = expected.checked_add(1).ok_or(Error::StorageUnavailable)?;
        let touched = self.0.execute(
            "UPDATE workspace SET revision = ?1, payload = ?2
             WHERE singleton = 1 AND revision = ?3",
            params![next, payload, expected],
        ).map_err(storage)?;
        if touched == 1 { Ok(next) } else { Err(Error::Conflict) }
    }
}

fn validate(workspace: &Workspace) -> Result<(), Error> {
    if workspace.drafts.len() > MAX_DRAFTS {
        return Err(Error::InvalidWorkspace);
    }
    let mut ids = HashSet::new();
    for draft in &workspace.drafts {
        if draft.id.is_empty() || draft.id.len() > 64
            || !draft.id.bytes().all(|byte| byte.is_ascii_alphanumeric() || byte == b'-')
            || !ids.insert(draft.id.as_str())
            || draft.title.encode_utf16().count() > 120
            || draft.text.encode_utf16().count() > 32_768
            || draft.document.as_ref().is_some_and(|document| !document.valid_for(&draft.text))
            || draft.editor_position.as_ref().is_some_and(|position| !position.valid_for(&draft.text))
        {
            return Err(Error::InvalidWorkspace);
        }
    }
    match workspace.active.as_deref() {
        Some(active) if ids.contains(active) => Ok(()),
        None if ids.is_empty() => Ok(()),
        _ => Err(Error::InvalidWorkspace),
    }
}

fn storage(_: rusqlite::Error) -> Error {
    Error::StorageUnavailable
}

#[cfg(test)]
mod tests;
