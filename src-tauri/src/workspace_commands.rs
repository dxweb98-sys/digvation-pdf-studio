use crate::workspace_store::{Error, Snapshot, Store, Workspace};
use std::{fs, path::PathBuf, sync::Mutex};
use tauri::{Manager, Url, WebviewWindow};

pub struct Storage {
    path: PathBuf,
    store: Mutex<Option<Store>>,
}

impl Storage {
    pub fn new(path: PathBuf) -> Self {
        Self { path, store: Mutex::new(None) }
    }

    fn access<T>(&self, operation: impl FnOnce(&Store) -> Result<T, Error>) -> Result<T, Error> {
        let mut slot = self.store.lock().map_err(|_| Error::StorageUnavailable)?;
        if slot.is_none() {
            let directory = self.path.parent().ok_or(Error::StorageUnavailable)?;
            fs::create_dir_all(directory).map_err(|_| Error::StorageUnavailable)?;
            *slot = Some(Store::open(&self.path)?);
        }
        operation(slot.as_ref().ok_or(Error::StorageUnavailable)?)
    }
}

fn authorize(label: &str, url: &Url) -> Result<(), Error> {
    let valid_origin = url.host_str() == Some("tauri.localhost")
        && matches!(url.scheme(), "http" | "https");
    if label == "main" && valid_origin && url.port().is_none()
        && url.username().is_empty() && url.password().is_none()
    {
        Ok(())
    } else {
        Err(Error::Unauthorized)
    }
}

async fn access<T: Send + 'static>(
    window: WebviewWindow,
    operation: impl FnOnce(&Store) -> Result<T, Error> + Send + 'static,
) -> Result<T, Error> {
    authorize(window.label(), &window.url().map_err(|_| Error::Unauthorized)?)?;
    let app = window.app_handle().clone();
    tauri::async_runtime::spawn_blocking(move || app.state::<Storage>().access(operation))
        .await
        .map_err(|_| Error::StorageUnavailable)?
}

#[tauri::command]
pub async fn load_workspace(window: WebviewWindow) -> Result<Snapshot, Error> {
    access(window, Store::load).await
}

#[tauri::command]
pub async fn save_workspace(
    window: WebviewWindow,
    revision: u32,
    workspace: Workspace,
) -> Result<u32, Error> {
    access(window, move |store| store.save(revision, &workspace)).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn workspace_access_requires_the_local_main_window() {
        let local = Url::parse("http://tauri.localhost/").unwrap();
        assert_eq!(authorize("main", &local), Ok(()));
        assert_eq!(authorize("secondary", &local), Err(Error::Unauthorized));
        for address in [
            "http://tauri.localhost:9001/",
            "https://tauri.localhost.example/",
            "http://example.test/",
            "http://user@tauri.localhost/",
        ] {
            assert_eq!(authorize("main", &Url::parse(address).unwrap()), Err(Error::Unauthorized));
        }
    }
}
