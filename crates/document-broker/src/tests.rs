use super::*;
use std::{fs, thread};

#[test]
fn cross_session_selection_is_rejected() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("source.pdf");
    fs::write(&path, b"synthetic source input").unwrap();
    let first = Broker::default();
    let second = Broker::default();
    let selected = first.grant_selected(File::open(&path).unwrap()).unwrap();
    assert!(matches!(second.prepare_open(selected), Err(Error::Unauthorized)));
}

#[test]
fn checked_bytes_cross_an_os_pipe_and_leave_the_source_intact() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("source.pdf");
    let bytes = b"synthetic source input";
    fs::write(&path, bytes).unwrap();
    let broker = Broker::default();
    let selected = broker.grant_selected(File::open(&path).unwrap()).unwrap();
    let message = broker.prepare_open(selected).unwrap();
    let digest = *message.digest();
    let (mut reader, mut writer) = io::pipe().unwrap();
    let outgoing = thread::spawn(move || message.write_to(&mut writer).unwrap());
    let incoming = OpenDocument::read_from(&mut reader).unwrap();
    outgoing.join().unwrap();
    assert_eq!(incoming.bytes(), bytes);
    assert_eq!(incoming.digest(), &digest);
    assert_eq!(fs::read(path).unwrap(), bytes);
}

#[test]
fn frame_rejects_an_invalid_header_and_length_before_payload_allocation() {
    assert!(matches!(OpenDocument::read_from(&mut &b"BAD!"[..]), Err(Error::InvalidFrame)));
    let mut frame = OPEN_FRAME.to_vec();
    frame.extend_from_slice(&u32::MAX.to_le_bytes());
    assert!(matches!(OpenDocument::read_from(&mut frame.as_slice()), Err(Error::SizeLimit)));
}

#[test]
fn frame_rejects_truncation_and_content_mismatch() {
    let bytes = b"synthetic".to_vec();
    let message = OpenDocument { digest: Sha256::digest(&bytes).into(), bytes };
    let mut encoded = Vec::new();
    message.write_to(&mut encoded).unwrap();
    assert!(matches!(OpenDocument::read_from(&mut &encoded[..encoded.len() - 1]), Err(Error::Io(_))));
    *encoded.last_mut().unwrap() ^= 1;
    assert!(matches!(OpenDocument::read_from(&mut encoded.as_slice()), Err(Error::InvalidFrame)));
}
