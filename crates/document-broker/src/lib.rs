//! Scoped, read-only PDF input and the broker-to-worker open frame.
//! Native worker launch and operating-system restrictions are separate prerequisites.

use sha2::{Digest, Sha256};
use std::{
    fs::File,
    io::{self, Read, Write},
    sync::Arc,
};

const MAX_PDF_BYTES: usize = 64 * 1024 * 1024;
const OPEN_FRAME: &[u8; 4] = b"DPDF";
const DIGEST_BYTES: usize = 32;

#[derive(Debug)]
pub enum Error {
    Unauthorized,
    InvalidSource,
    ChangedSource,
    SizeLimit,
    Allocation,
    InvalidFrame,
    Io(io::Error),
}

impl From<io::Error> for Error {
    fn from(error: io::Error) -> Self {
        Self::Io(error)
    }
}

#[derive(Default)]
pub struct Broker {
    scope: Arc<()>,
}

/// A one-use, session-scoped grant issued by the trusted file picker.
pub struct Selection {
    scope: Arc<()>,
    file: File,
    length: u64,
    modified: std::time::SystemTime,
}

impl Broker {
    /// Called by native code with a read-only handle opened by the trusted picker.
    /// The picker must deny write and delete sharing when opening the source.
    pub fn grant_selected(&self, file: File) -> Result<Selection, Error> {
        let metadata = file.metadata()?;
        if !metadata.is_file() || metadata.len() == 0 {
            return Err(Error::InvalidSource);
        }
        if metadata.len() > MAX_PDF_BYTES as u64 {
            return Err(Error::SizeLimit);
        }
        Ok(Selection {
            scope: Arc::clone(&self.scope),
            file,
            length: metadata.len(),
            modified: metadata.modified()?,
        })
    }

    /// The renderer cannot mint this selection or supply a path.
    pub fn prepare_open(&self, mut selected: Selection) -> Result<OpenDocument, Error> {
        if !Arc::ptr_eq(&self.scope, &selected.scope) {
            return Err(Error::Unauthorized);
        }
        let length = usize::try_from(selected.length).map_err(|_| Error::SizeLimit)?;
        let mut bytes = Vec::new();
        bytes.try_reserve_exact(length + 1).map_err(|_| Error::Allocation)?;
        (&mut selected.file).take((length + 1) as u64).read_to_end(&mut bytes)?;
        let after = selected.file.metadata()?;
        if bytes.len() != length || after.len() != selected.length || after.modified()? != selected.modified {
            return Err(Error::ChangedSource);
        }
        Ok(OpenDocument { digest: Sha256::digest(&bytes).into(), bytes })
    }
}

/// A checked payload for the isolated worker. It carries bytes and their provenance digest.
pub struct OpenDocument {
    digest: [u8; DIGEST_BYTES],
    bytes: Vec<u8>,
}

impl OpenDocument {
    pub fn bytes(&self) -> &[u8] {
        &self.bytes
    }

    pub fn digest(&self) -> &[u8; DIGEST_BYTES] {
        &self.digest
    }

    /// Writes a single open request to an already-authorized worker channel.
    pub fn write_to(&self, output: &mut impl Write) -> Result<(), Error> {
        let length = u32::try_from(self.bytes.len()).map_err(|_| Error::SizeLimit)?;
        output.write_all(OPEN_FRAME)?;
        output.write_all(&length.to_le_bytes())?;
        output.write_all(&self.digest)?;
        output.write_all(&self.bytes)?;
        output.flush()?;
        Ok(())
    }

    /// Reads a bounded frame from the worker's private broker channel.
    pub fn read_from(input: &mut impl Read) -> Result<Self, Error> {
        let mut magic = [0; 4];
        input.read_exact(&mut magic)?;
        if &magic != OPEN_FRAME {
            return Err(Error::InvalidFrame);
        }
        let mut length = [0; 4];
        input.read_exact(&mut length)?;
        let length = u32::from_le_bytes(length) as usize;
        if !(1..=MAX_PDF_BYTES).contains(&length) {
            return Err(Error::SizeLimit);
        }
        let mut digest = [0; DIGEST_BYTES];
        input.read_exact(&mut digest)?;
        let mut bytes = Vec::new();
        bytes.try_reserve_exact(length).map_err(|_| Error::Allocation)?;
        bytes.resize(length, 0);
        input.read_exact(&mut bytes)?;
        let actual: [u8; DIGEST_BYTES] = Sha256::digest(&bytes).into();
        if actual != digest {
            return Err(Error::InvalidFrame);
        }
        Ok(Self { digest, bytes })
    }
}

#[cfg(test)]
mod tests;
