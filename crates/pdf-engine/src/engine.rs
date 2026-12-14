use std::{
    sync::{Arc, atomic::{AtomicUsize, Ordering}},
    time::Duration,
};

pub use pdfium_wasm::{CancelToken, Error as PdfError, PageChar, PageSize, RenderedPage};
use pdfium_wasm::{Document, Limits, Sandbox};
use wasmtime::OptLevel;

pub const MAX_INPUT_BYTES: usize = 64 * 1024 * 1024;
const LINEAR_MEMORY_BYTES: usize = 192 * 1024 * 1024;
const MAX_TEXT_CHARS: usize = 65_536;
const MAX_RENDER_EDGE: u32 = 2_048; // At most 16 MiB of RGBA per rendered page.
const OPEN_DOCUMENTS: usize = 2;

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("document exceeds the configured input limit")]
    InputLimit,
    #[error("password exceeds the configured input limit")]
    PasswordLimit,
    #[error("all PDF engine document slots are in use")]
    Busy,
    #[error("render dimensions exceed the configured output limit")]
    RenderLimit,
    #[error(transparent)]
    Pdf(#[from] PdfError),
}

pub struct Engine {
    sandbox: Sandbox,
    open_documents: Arc<AtomicUsize>,
}

impl Engine {
    pub fn new() -> Result<Self, Error> {
        let sandbox = Sandbox::builder()
            .configure(|config| {
                config.cranelift_opt_level(OptLevel::None);
            })
            .build()?;
        Ok(Self { sandbox, open_documents: Arc::new(AtomicUsize::new(0)) })
    }

    /// Receives bytes already authorized by the broker. No host path is accepted.
    pub fn open(
        &self,
        bytes: &[u8],
        password: Option<&str>,
        cancel: CancelToken,
    ) -> Result<PdfDocument, Error> {
        if bytes.len() > MAX_INPUT_BYTES {
            return Err(Error::InputLimit);
        }
        if password.is_some_and(|value| value.len() > 1_024) {
            return Err(Error::PasswordLimit);
        }
        self.open_documents
            .try_update(Ordering::Relaxed, Ordering::Relaxed, |open| {
                (open < OPEN_DOCUMENTS).then_some(open + 1)
            })
            .map_err(|_| Error::Busy)?;
        let slot = DocumentSlot(Arc::clone(&self.open_documents));
        let limits = Limits {
            memory_bytes: LINEAR_MEMORY_BYTES,
            timeout: Duration::from_secs(60),
            call_timeout: Some(Duration::from_secs(3)),
            cancel,
        };
        let document = match password {
            Some(password) => self.sandbox.open_with_password(bytes, password, limits)?,
            None => self.sandbox.open(bytes, limits)?,
        };
        Ok(PdfDocument { document, _slot: slot })
    }
}

struct DocumentSlot(Arc<AtomicUsize>);

impl Drop for DocumentSlot {
    fn drop(&mut self) {
        self.0.fetch_sub(1, Ordering::Relaxed);
    }
}

pub struct PdfDocument {
    document: Document,
    _slot: DocumentSlot,
}

impl PdfDocument {
    pub fn page_count(&mut self) -> Result<u32, Error> {
        Ok(self.document.page_count()?)
    }

    pub fn is_encrypted(&mut self) -> Result<bool, Error> {
        Ok(self.document.is_encrypted()?)
    }

    pub fn page_size(&mut self, page: u32) -> Result<PageSize, Error> {
        Ok(self.document.page_size(page)?)
    }

    pub fn page_text(&mut self, page: u32) -> Result<String, Error> {
        Ok(self.document.page_text(page, MAX_TEXT_CHARS)?)
    }

    pub fn page_characters(&mut self, page: u32) -> Result<Vec<PageChar>, Error> {
        Ok(self.document.page_chars(page, MAX_TEXT_CHARS)?)
    }

    pub fn render_page(&mut self, page: u32, dpi: u16, max_edge: u32) -> Result<RenderedPage, Error> {
        if dpi == 0 || !(1..=MAX_RENDER_EDGE).contains(&max_edge) {
            return Err(Error::RenderLimit);
        }
        Ok(self.document.render_page(page, dpi, max_edge)?)
    }
}

#[cfg(test)]
mod tests;
