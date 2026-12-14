use super::*;
use std::{fmt::Write, sync::mpsc, thread, time::Instant};

fn fixture(text: &str) -> Vec<u8> {
    let stream = format!("BT /F1 12 Tf 16 72 Td ({text}) Tj ET\n");
    let objects = [
        "<< /Type /Catalog /Pages 2 0 R >>".to_owned(),
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>".to_owned(),
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 144 144] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>".to_owned(),
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>".to_owned(),
        format!("<< /Length {} >>\nstream\n{stream}endstream", stream.len()),
    ];
    let mut pdf = String::from("%PDF-1.4\n");
    let mut offsets = Vec::new();
    for (index, object) in objects.iter().enumerate() {
        offsets.push(pdf.len());
        writeln!(pdf, "{} 0 obj\n{object}\nendobj", index + 1).unwrap();
    }
    let xref = pdf.len();
    pdf.push_str("xref\n0 6\n0000000000 65535 f \n");
    for offset in offsets {
        writeln!(pdf, "{offset:010} 00000 n ").unwrap();
    }
    writeln!(pdf, "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF").unwrap();
    pdf.into_bytes()
}

#[test]
fn pdfium_reads_and_bounds_synthetic_documents() {
    eprintln!("Compiling and linking the pinned PDFium module");
    let started = Instant::now();
    let engine = Engine::new().unwrap();
    eprintln!("PDFium ready in {:.3} seconds", started.elapsed().as_secs_f64());
    eprintln!("Opening the synthetic document");
    let bytes = fixture("Brokered synthetic PDF");
    let cancel = CancelToken::default();
    let mut document = engine.open(&bytes, None, cancel.clone()).unwrap();
    assert_eq!(document.page_count().unwrap(), 1);
    assert!(!document.is_encrypted().unwrap());
    let size = document.page_size(0).unwrap();
    assert_eq!((size.width_pts, size.height_pts), (144.0, 144.0));
    assert_eq!(document.page_text(0).unwrap(), "Brokered synthetic PDF");
    let characters = document.page_characters(0).unwrap();
    assert!(characters.iter().any(|glyph| glyph.unicode == Some('B') && glyph.bounds.width() > 0.0));
    let thumbnail = document.render_page(0, 72, 96).unwrap();
    assert_eq!((thumbnail.width, thumbnail.height, thumbnail.rgba.len()), (96, 96, 96 * 96 * 4));
    assert!(thumbnail.rgba.chunks_exact(4).any(|pixel| pixel[0] < 160));
    let preview = document.render_page(0, 144, 1_024).unwrap();
    assert_eq!((preview.width, preview.height), (288, 288));
    assert!(matches!(document.render_page(0, 144, 2_049), Err(Error::RenderLimit)));
    assert!(matches!(document.page_text(1), Err(Error::Pdf(PdfError::Page { .. }))));
    cancel.cancel();
    assert!(matches!(document.page_count(), Err(Error::Pdf(PdfError::Cancelled))));
    drop(document);

    eprintln!("Checking malformed input and password handling");
    assert!(matches!(engine.open(b"invalid PDF", None, CancelToken::default()), Err(Error::Pdf(PdfError::Open { .. }))));
    let protected = include_bytes!("fixtures/protected.pdf");
    for password in [None, Some("incorrect")] {
        assert!(matches!(engine.open(protected, password, CancelToken::default()), Err(Error::Pdf(PdfError::Password))));
    }
    let mut unlocked = engine.open(protected, Some("reader-secret"), CancelToken::default()).unwrap();
    assert!(unlocked.is_encrypted().unwrap());
    assert_eq!(unlocked.page_text(0).unwrap(), "Digvation synthetic page");
    drop(unlocked);
    eprintln!("Checking memory and document deadline limits");
    let memory = Limits { memory_bytes: 64 * 1024, ..Limits::default() };
    assert!(matches!(engine.sandbox.open(&bytes, memory), Err(PdfError::MemoryLimit { cap: 65_536 })));
    let deadline = Limits { timeout: Duration::from_secs(1), ..Limits::default() };
    let mut expiring = engine.sandbox.open(&bytes, deadline).unwrap();
    thread::sleep(Duration::from_millis(1_050));
    assert!(matches!(expiring.page_text(0, MAX_TEXT_CHARS), Err(PdfError::Timeout)));
    assert!(matches!(expiring.page_count(), Err(PdfError::Poisoned)));

    eprintln!("Checking concurrent document budgets and recovery");
    thread::scope(|scope| {
        let (ready, running) = mpsc::channel();
        let mut releases = Vec::new();
        let sessions: Vec<_> = ["First isolated PDF", "Second isolated PDF"].into_iter().map(|name| {
            let (release, advance) = mpsc::channel();
            releases.push(release);
            let (engine, ready) = (&engine, ready.clone());
            scope.spawn(move || {
                let mut document = engine.open(&fixture(name), None, CancelToken::default()).unwrap();
                ready.send(()).unwrap();
                advance.recv_timeout(Duration::from_secs(10)).unwrap();
                assert_eq!(document.page_text(0).unwrap(), name);
            })
        }).collect();
        drop(ready);
        for _ in 0..sessions.len() {
            running.recv_timeout(Duration::from_secs(10)).unwrap();
        }
        let excess = engine.open(&bytes, None, CancelToken::default());
        for release in releases {
            release.send(()).unwrap();
        }
        assert!(matches!(excess, Err(Error::Busy)));
        for session in sessions {
            session.join().unwrap();
        }
    });
    assert_eq!(engine.open(&bytes, None, CancelToken::default()).unwrap().page_count().unwrap(), 1);
}

#[test]
fn shipped_module_imports_match_the_reviewed_surface() {
    use wasmtime::{Config, Engine, ExternType, Module, OptLevel};

    let mut config = Config::new();
    config.wasm_exceptions(true).cranelift_opt_level(OptLevel::None);
    let engine = Engine::new(&config).unwrap();
    let module = Module::new(&engine, pdfium_wasm::MODULE).unwrap();
    let imports = module.imports().map(|import| {
        assert!(matches!(import.ty(), ExternType::Func(_)));
        format!("{}/{}", import.module(), import.name())
    }).collect::<Vec<_>>();
    assert_eq!(imports, [
        "pdfium_host/fallback_font_size",
        "pdfium_host/fallback_font_read",
        "pdfium_host/copy_write",
        "wasi_snapshot_preview1/fd_close",
        "wasi_snapshot_preview1/clock_time_get",
        "wasi_snapshot_preview1/fd_read",
        "wasi_snapshot_preview1/fd_write",
        "wasi_snapshot_preview1/environ_sizes_get",
        "wasi_snapshot_preview1/environ_get",
        "wasi_snapshot_preview1/fd_seek",
        "env/__syscall_getdents64",
        "env/__syscall_unlinkat",
        "env/__syscall_rmdir",
    ]);
}

#[test]
fn wasmtime_interrupts_a_running_guest() {
    use wasmtime::{Config, Engine, Instance, Module, Store, Trap};

    let mut config = Config::new();
    config.epoch_interruption(true);
    let engine = Engine::new(&config).unwrap();
    let module = Module::new(&engine, "(module (func (export \"run\") (loop br 0)))").unwrap();
    let mut store = Store::new(&engine, ());
    store.set_epoch_deadline(1);
    let instance = Instance::new(&mut store, &module, &[]).unwrap();
    let run = instance.get_typed_func::<(), ()>(&mut store, "run").unwrap();
    thread::scope(|scope| {
        scope.spawn(|| {
            thread::sleep(Duration::from_millis(25));
            engine.increment_epoch();
        });
        let failure = run.call(&mut store, ()).unwrap_err();
        assert_eq!(failure.downcast_ref::<Trap>(), Some(&Trap::Interrupt));
    });
}
