use digvation_pdf_engine::engine::{CancelToken, Engine, Error, MAX_INPUT_BYTES};
use std::{io::Write, time::Instant};

const PAGES: usize = 300;
const SAMPLES: usize = 30;
const MIB: usize = 1024 * 1024;

fn add_object(pdf: &mut Vec<u8>, offsets: &mut Vec<usize>, body: &str) {
    offsets.push(pdf.len());
    writeln!(pdf, "{} 0 obj\n{body}\nendobj", offsets.len()).unwrap();
}

fn synthetic_document() -> Vec<u8> {
    let mut pdf = Vec::with_capacity(51 * MIB);
    pdf.extend_from_slice(b"%PDF-1.4\n");
    let mut offsets = Vec::new();
    add_object(&mut pdf, &mut offsets, "<< /Type /Catalog /Pages 2 0 R >>");
    let kids = (5..PAGES + 5).map(|page| format!("{page} 0 R")).collect::<Vec<_>>().join(" ");
    add_object(
        &mut pdf,
        &mut offsets,
        &format!("<< /Type /Pages /Count {PAGES} /Kids [{kids}] >>"),
    );
    add_object(&mut pdf, &mut offsets, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
    let content = format!(
        "BT /F1 10 Tf 40 740 Td 12 TL\n{}ET\n",
        "(Digvation PDF Studio synthetic benchmark document) Tj T*\n".repeat(48),
    );
    add_object(
        &mut pdf,
        &mut offsets,
        &format!("<< /Length {} >>\nstream\n{content}endstream", content.len()),
    );
    for _ in 0..PAGES {
        add_object(
            &mut pdf,
            &mut offsets,
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents 4 0 R >>",
        );
    }

    // An unused stream exercises transfer and open size without claiming a scan workload.
    offsets.push(pdf.len());
    let padding = 50 * MIB;
    writeln!(pdf, "{} 0 obj\n<< /Length {padding} >>\nstream", offsets.len()).unwrap();
    pdf.resize(pdf.len() + padding, b' ');
    pdf.extend_from_slice(b"\nendstream\nendobj\n");
    let xref = pdf.len();
    writeln!(pdf, "xref\n0 {}\n0000000000 65535 f ", offsets.len() + 1).unwrap();
    for offset in &offsets {
        writeln!(pdf, "{offset:010} 00000 n ").unwrap();
    }
    writeln!(pdf, "trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF", offsets.len() + 1).unwrap();
    pdf
}

fn main() -> Result<(), Error> {
    let fixture = synthetic_document();
    let start = Instant::now();
    let engine = Engine::new()?;
    println!("engine_init_ms={:.1}", start.elapsed().as_secs_f64() * 1000.0);
    let start = Instant::now();
    let mut document = engine.open(&fixture, None, CancelToken::default())?;
    assert_eq!(document.page_count()? as usize, PAGES);
    let first = document.render_page(0, 144, 1_200)?;
    println!("input_bytes={} pages={PAGES} width={} height={}", fixture.len(), first.width, first.height);
    println!("open_and_first_render_ms={:.1}", start.elapsed().as_secs_f64() * 1000.0);
    drop(first);

    let mut samples = Vec::with_capacity(SAMPLES);
    for sample in 0..SAMPLES {
        let start = Instant::now();
        let page = [0, PAGES / 2, PAGES - 1][sample % 3] as u32;
        let image = document.render_page(page, 144, 1_200)?;
        assert!(!image.rgba.is_empty());
        samples.push(start.elapsed().as_secs_f64() * 1000.0);
    }
    samples.sort_by(f64::total_cmp);
    println!("warm_samples={SAMPLES} median_ms={:.1} p95_ms={:.1}", (samples[14] + samples[15]) / 2.0, samples[28]);
    drop(document);
    drop(fixture);
    let sized_out = vec![0; MAX_INPUT_BYTES + 1];
    assert!(matches!(engine.open(&sized_out, None, CancelToken::default()), Err(Error::InputLimit)));
    println!("over_limit_rejected_at_bytes={}", sized_out.len());
    Ok(())
}
