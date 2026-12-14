# Digvation PDF Studio · Unified capability matrix

**Status.** The proposed Release 1 tiers are pending Product Owner approval. All 92 historically approved capability records, prior scope labels and acceptance profiles remain below. The tier describes release priority independently of implementation status. See the [proposed scope](RELEASE_1_SCOPE.md) for profile boundaries and the catalog and navigation decisions.

The [reference reconciliation](FEATURE_RECONCILIATION.md#capability-by-capability-crosswalk) maps all 92 capabilities to references, implementation gaps, dependencies, security and screens. The status column describes implementation evidence. Every PDF-dependent row remains subject to SEC-01 before production use.

- **PLANNED** · Approved scope with implementation pending.
- **BLOCKED** · Production delivery depends on an unresolved gate. PDF-dependent rows require SEC-01 and their tool-specific prerequisites.
- **IMPLEMENTED** · Working code exists for the named subset. The full acceptance row remains pending.
- **VALIDATED** · The named and scoped result passed its recorded tests. Shell or fixture results do not validate production PDF tools.

Rows with an original requirement reference retain every condition from the [approved acceptance matrix](ACCEPTANCE_CRITERIA.md). Combined rows keep both the original behavior and the approved extensions. The [implementation record](IMPLEMENTATION_PLAN.md) identifies the exact tested subset.

## Test requirements for every capability

For every `PT-*` row, record the fixture ID, input SHA-256, application and engine build, dependency and font versions, Windows/WebView2 version, command or UI action, expected result, measured result and artifact. Use synthetic or licensed fixtures and version their expected manifests. Automate the row's positive and negative cases as `<ID>/valid` and `<ID>/invalid` under the runner defined in the acceptance criteria.

For a tool that reads local files, repeat both paths with network blocked and AI unavailable. Compare each original SHA-256 before and after the run, including failures. Test direct destination aliases, hardlinks and junctions wherever the tool writes. Validate rights and capabilities through the broker. Any document parser runs only under the approved restricted worker boundary. Check output with an independent reader or verifier when the result is a file. Record unsupported structure and signature impacts before a derivative write.

For an asynchronous tool, run `<ID>/cancel` at preflight, execution and staging. Pending files remain invisible and committed batch outputs survive. Verify the terminal result, deadline, temporary cleanup and reopened workspace. For read-only actions with no job, record cancellation as inapplicable. For tools writing files, add `<ID>/fault` using disk-full, interrupted publication and denied destination fixtures.

## Approved conversion profiles

- **Editable Office export.** Evaluate on held-out English and Indonesian born-digital and scanned documents with reference DOCX/XLSX/PPTX models. For the supported born-digital subset, require at least 99% normalized text recovery into editable text runs, heading and paragraph-boundary F1 ≥0.95 for DOCX, and ≥95% exact typed cells with correct positions in supported XLSX tables. For supported native PPTX content, require at least 95% editable text and expected native shapes with p95 placement error ≤3 pt. Check each supported subtype separately. Flag reconstruction confidence and disclose or reject unsupported elements. Scanned inputs take the OCR route and get separately published quality thresholds before release.
- **Office input.** Verify fixed sample Office documents against a held-out reference render, including pagination, print ranges, fixture-level geometry and extracted text. Set p95 geometry error ≤2 pt for supported content classes and disclose fonts and filter limits. Macros, embedded commands and external links remain inert. Do not enable formats with no automated parity proof.
- **PDF/A.** Start with a candidate PDF/A-2b profile. Require independent veraPDF conformance for the exact declared flavor and inspect font embedding, color/output intent and rendering. Unsupported parts get a typed error or explicit conversion loss. A general compatibility check cannot label a document PDF/A.
- **Signing.** Require verified proof of user authorization, explicit certificate choice and signing meaning. Only sign a new derivative in the proposed feature. Verify the cryptographic and document revision result independently, report offline trust limits, and keep private keys provider-owned. No signature is copied from a source or positioned to impersonate another signer.

## PDF Studio

| ID | Capability | Status | Scope | Linked gate | Valid fixture and expected result | Invalid or unsupported case | Proposed Release Tier |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PT-001 | Desktop workspace and draft search | VALIDATED | Original | AC-001, UX-01 | Session drafts, case-insensitive search, edit focus and themes in offline WebView2/Chromium | Empty query clears selection controls; closed tab cannot receive input | RELEASE_1_CORE |
| PT-002 | PDF reader and workspace | BLOCKED | Original | AC-001, AC-011, UX-01, UX-02 | Open digital, scanned and encrypted fixtures; restore tabs, scrolling, zoom and text selection/search | Wrong password, changed source and malformed PDF return typed states | RELEASE_1_CORE |
| PT-003 | Local draft autosave and recovery | IMPLEMENTED | Original | AC-014, SEC-02 | Reopen after a committed draft write and restore tabs and active draft | Uncommitted or stale write never replaces the latest acknowledged snapshot | RELEASE_1_CORE |
| PT-004 | Intelligent typography and paragraph reflow | PLANNED | Original | AC-004, AC-010 | Edit Latin/Indonesian multi-page paragraphs; match caret order, line spacing, styles, font metrics and break positions | Missing font and unshapable glyphs trigger explicit fallback or unsupported status | RELEASE_1_CORE |
| PT-005 | Object selection and layout | PLANNED | Original | AC-010, AC-017 | Hit-test overlapping blocks, align, snap, group, crop and clipboard-round-trip by keyboard and pointer | Locked and invalid targets leave serialized project unchanged | RELEASE_1_CORE |
| PT-006 | Editable Studio projects and PDF export | PLANNED | Original | AC-003, AC-004, AC-017 | Reopen a structured native project and export matching page geometry and searchable text | Corrupt or unsupported project version produces recovery or unsupported state | RELEASE_1_CORE |
| PT-007 | Undo, redo and format painter | IMPLEMENTED | Original | AC-004, AC-010 | Styled draft undo/redo and inline format painting work today; target also covers objects, forms and page operations | A new edit clears redo; locked objects unchanged | RELEASE_1_CORE |
| PT-008 | Source provenance and revision history | BLOCKED | Original | AC-003, AC-009, AC-014 | Inspect an immutable source digest, derived ancestry and relink warnings after source change | Destination aliases, stale revisions and changed sources require intervention | RELEASE_1_CORE |
| PT-009 | Offline installer and upgrade | PLANNED | Original | AC-002, AC-012, AC-013 | Install, upgrade, recover and uninstall on clean offline Windows with and without WebView2 | Corrupt bundle and failed upgrade retain safe prior state | RELEASE_1_CORE |

## Organize

| ID | Capability | Status | Scope | Linked gate | Valid fixture and expected result | Invalid or unsupported case | Proposed Release Tier |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PT-010 | Merge PDF | BLOCKED | Original | AC-006 | Ordered input packet produces expected page IDs, count and remapped links | Malformed input or ambiguous form names block diagnosed operation | RELEASE_1_SECONDARY |
| PT-011 | Split PDF | BLOCKED | Original | AC-006 | Ranges and selected noncontiguous pages produce one output per declared selection with expected order | Out-of-range, overlapping group or empty selection returns a precise validation error | RELEASE_1_SECONDARY |
| PT-012 | Extract pages | BLOCKED | Original | AC-006 | Extract selected pages in declared order into one derivative | Missing page ID or unsupported affected destination blocks output | RELEASE_1_CORE |
| PT-013 | Remove pages | PLANNED | Expansion | AC-006 | Remove selected page IDs and remap or disclose affected references | All pages selected for removal produces an explicit empty-result error | RELEASE_1_CORE |
| PT-014 | Reorder pages | BLOCKED | Original | AC-006 | Drag or keyboard reorder maps exact page IDs and updates outline destinations | Duplicate, stale or unknown page IDs fail preflight | RELEASE_1_CORE |
| PT-015 | Duplicate pages | BLOCKED | Original | AC-006 | New page IDs preserve rendered content and report widget behavior | Reject ambiguous interactive duplication or offer an explicit flatten policy | RELEASE_1_CORE |
| PT-016 | Rotate pages | BLOCKED | Original | AC-006 | Rotate portrait and cropped fixtures by quarter-turns; boxes and redrawn geometry match manifest | Non-quarter-turn or invalid page ID is rejected | RELEASE_1_CORE |
| PT-017 | Insert pages | BLOCKED | Original + expansion | AC-006 | Insert blank, selected or image-derived pages before a stable anchor; content and order match | Incompatible inputs or stale insertion anchor fail | RELEASE_1_CORE |
| PT-018 | Crop pages | BLOCKED | Original | AC-006 | Crop rotated fixtures in page coordinates; verify crop box and backing content disclosure | Degenerate crop or invalid coordinates fail; crop never claims redaction | RELEASE_1_CORE |
| PT-019 | Resize pages | PLANNED | Expansion | AC-006, AC-017 | Scale or pad to preset/custom page dimensions with expected content placement | Nonfinite sizes and unsupported widget transformations fail | DEFERRED_BACKLOG |
| PT-020 | Remove blank pages | PLANNED | Expansion | AC-006 | Detect known blank scan and digital pages with confirmed list; preserve faint strokes and labeled blanks | Low-confidence or interactive/annotated pages require review; all-blank result blocked | DEFERRED_BACKLOG |
| PT-021 | Visual page organizer | PLANNED | Expansion of reader and page operations | AC-001, AC-006, UX-01 | Thumbnail reorder, multiselect and keyboard alternatives agree with resulting page manifest and undo history | Stale thumbnails or invalid drop retains valid selection and order | RELEASE_1_CORE |

## Convert from PDF

| ID | Capability | Status | Scope | Linked gate | Valid fixture and expected result | Invalid or unsupported case | Proposed Release Tier |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PT-022 | PDF to editable Word | PLANNED | Expansion | Office export profile | Born-digital heading, paragraph, image and table fixtures produce editable DOCX meeting fidelity targets | Password failure, unsupported structure or low-confidence reconstruction is reported | RELEASE_1_SECONDARY |
| PT-023 | PDF to Excel | PLANNED | Expansion of structured extraction | AC-007, Office export profile | Typed editable XLSX cells, row order, merges and flags match annotated tables | Ambiguous layouts require review; source cell text cannot execute as a formula | DEFERRED_BACKLOG |
| PT-024 | PDF to PowerPoint | PLANNED | Expansion | Office export profile | Export PPTX with native text and supported shapes at expected coordinates | Unsupported layouts flag raster fallback with consent or fail | DEFERRED_BACKLOG |
| PT-025 | PDF to JPG | BLOCKED | Original | AC-015 | Page range and quality produce expected JPEG dimensions, rotation, count and tolerance | Invalid DPI, excessive pixel count or wrong password rejected | RELEASE_1_SECONDARY |
| PT-026 | PDF to PNG | BLOCKED | Original | AC-015 | Opaque or transparent PNG policy produces exact expected reference pixels | Unsupported transparency mode and oversized dimensions rejected | RELEASE_1_SECONDARY |
| PT-027 | PDF to TIFF | PLANNED | Expansion | AC-015 | Write ordered single or multipage TIFF with requested dimensions and compression | Unsupported bit depth or oversized raster fails with a typed error | DEFERRED_BACKLOG |
| PT-028 | PDF to plain text | BLOCKED | Original | AC-007, AC-015 | UTF-8 text, line order and page delimiters match reference including diacritics | Unsupported font map or image-only input yields a clear extraction/OCR status | DEFERRED_BACKLOG |
| PT-029 | PDF to Markdown | PLANNED | Expansion | AC-007, AC-015 | Escaped plain content, headings, lists and supported tables match labeled reading order | Uncertain section boundaries are flagged; active/remote content remains inert | DEFERRED_BACKLOG |
| PT-030 | PDF to PDF/A | PLANNED | Expansion | PDF/A profile | Produce a derivative that passes the declared veraPDF profile; compare visual and text fixtures | Unsupported font embedding, encryption or active content is disclosed and cannot earn a pass | DEFERRED_BACKLOG |
| PT-031 | Embedded image extraction | PLANNED | Expansion | AC-015 | Extract safe supported images with expected counts, checksums or decoded pixels and page/object map | Corrupt streams or over-budget decode produces typed failure | DEFERRED_BACKLOG |

## Convert to PDF

| ID | Capability | Status | Scope | Linked gate | Valid fixture and expected result | Invalid or unsupported case | Proposed Release Tier |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PT-032 | Word to PDF | PLANNED | Expansion | Office input profile | Supported DOCX headings, table and font fixture render to expected PDF pages and text | Macros, external links and malformed ZIP inputs are inert or rejected | RELEASE_1_SECONDARY |
| PT-033 | Excel to PDF | PLANNED | Expansion | Office input profile | Selected sheets and print ranges paginate as expected with local computed references | External data, macros and unsupported linked workbook content cannot execute | DEFERRED_BACKLOG |
| PT-034 | PowerPoint to PDF | PLANNED | Expansion | Office input profile | Slides preserve page dimensions, text and supported layout against reference | Unsupported animations/media are disclosed; macros and embedded actions are inert | DEFERRED_BACKLOG |
| PT-035 | JPG to PDF | BLOCKED | Original | AC-015 | Ordered photo inputs preserve pixels within selected quality tolerance and EXIF orientation policy | Truncated image and oversized dimensions fail | RELEASE_1_SECONDARY |
| PT-036 | PNG to PDF | BLOCKED | Original | AC-015 | Build ordered pages and verify transparency policy and decoded image equivalence | Invalid alpha/color declarations and oversized decompression fail | RELEASE_1_SECONDARY |
| PT-037 | TIFF to PDF | PLANNED | Expansion | AC-015 | Multipage scan fixture keeps page order, DPI and expected orientation | Malformed IFDs and unsupported compression or excessive expansion fail | DEFERRED_BACKLOG |
| PT-038 | WebP to PDF | PLANNED | Expansion | AC-015 | Convert supported single-frame RGB and alpha fixtures with expected geometry | Animated and malformed inputs are rejected or explicitly select a supported frame | DEFERRED_BACKLOG |
| PT-039 | Local HTML to PDF | PLANNED | Expansion | SEC-01, AC-015 | Render local HTML and broker-granted assets with deterministic pagination and expected text | Remote URLs, scripts, traversal and missing assets are blocked or flagged | DEFERRED_BACKLOG |
| PT-040 | Text to PDF | PLANNED | Expansion of authoring | AC-004, AC-015 | Render UTF-8 text with bundled fonts, line wrapping, Unicode and page breaks | Unsupported encodings and unshapable text report explicit errors | DEFERRED_BACKLOG |
| PT-041 | Scan to PDF | PLANNED | Expansion | AC-007, SEC-01 | WIA scanner supplies pages after consent; preview, reorder and save validated PDF | Absent device, disconnect or canceled scan keeps staged pages private and originals intact | DEFERRED_BACKLOG |

## Optimization

| ID | Capability | Status | Scope | Linked gate | Valid fixture and expected result | Invalid or unsupported case | Proposed Release Tier |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PT-042 | Configurable PDF compression | BLOCKED | Original | AC-015 | Each preset reports size savings and meets corresponding visual quality minimum | Unsupported filter or encrypted file without credentials fails preflight | RELEASE_1_SECONDARY |
| PT-043 | Lossless optimization | PLANNED | Expansion | AC-015 | Deduplicate and repack while preserving extracted content and exact reference pixels | Any fidelity mismatch blocks publication | RELEASE_1_SECONDARY |
| PT-044 | Image optimization | BLOCKED | Original | AC-015 | Optimize supported embedded images and report dimensions, SSIM and quality tradeoff | Unknown codecs and unsupported alpha/color requirements fail explicitly | RELEASE_1_SECONDARY |
| PT-045 | PDF repair | PLANNED | Expansion | AC-011, SEC-01 | Recover a supported damaged cross-reference fixture to a validated derivative with repair log | Irrecoverable or ambiguous fragments fail closed | DEFERRED_BACKLOG |
| PT-046 | Target file size | PLANNED | Expansion | AC-015 | Bounded attempts report closest verified byte size and selected quality | Impossible or invalid targets report a shortfall or validation error | DEFERRED_BACKLOG |
| PT-047 | Grayscale conversion | PLANNED | Expansion | AC-015 | Apply grayscale policy and verify printable image/text appearance against references | Unsupported spot colors or preservation requirements report incompatible profile | DEFERRED_BACKLOG |
| PT-048 | Linearization | PLANNED | Expansion | AC-006, AC-015 | Independent check verifies ordered fast-view hints and equivalent page content | Malformed hint or encryption conflict is rejected | DEFERRED_BACKLOG |
| PT-049 | PDF compatibility inspection | BLOCKED | Original | AC-011, AC-016 | Report PDF syntax, metadata, input security and supported/unsupported structures accurately | Malformed files produce bounded typed results; no formal conformance inference | RELEASE_1_CORE |

## Editing and authoring

| ID | Capability | Status | Scope | Linked gate | Valid fixture and expected result | Invalid or unsupported case | Proposed Release Tier |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PT-050 | Professional document authoring | PLANNED | Original | AC-004, AC-010, AC-017 | Create, reopen and export structured authored pages and objects from editable Studio project | Corrupt project and invalid layout reject safely with recovery options | RELEASE_1_CORE |
| PT-051 | Rich-text formatting for authored content | IMPLEMENTED | Original | AC-004, AC-010 | Apply exact selection formatting, typography, format painter and paginated reflow; the implemented draft path covers inline styles and paragraph settings on a continuous canvas | Unlicensed or missing glyph fonts use disclosed fallback or fail | RELEASE_1_CORE |
| PT-052 | Visible annotations | BLOCKED | Original | AC-005, AC-010 | Comments, text boxes, highlights, shapes and ink reopen visibly in two viewers | Invalid geometry and unmapped restrictive permissions fail | RELEASE_1_CORE |
| PT-053 | Page numbering | BLOCKED | Original | AC-005, AC-006 | Number selected ranges with known start, format, position and appearance | Invalid range/start or box collision prompts correction | RELEASE_1_CORE |
| PT-054 | Headers and footers | BLOCKED | Original | AC-005, AC-017 | Apply text to selected pages with verified coordinates and typography | Layout conflict or unsupported font must surface in preflight | RELEASE_1_SECONDARY |
| PT-055 | Watermark insertion | PLANNED | Expansion | AC-005, AC-009 | Visible watermark layer renders with configured position and opacity | Invalid transparency or nondisclosed signed-source effect blocks output | RELEASE_1_CORE |
| PT-056 | Image insertion | PLANNED | Original | AC-017 | Author image blocks with crop/scale; geometry and color match reference | Unknown codec or oversized decode fails | RELEASE_1_CORE |
| PT-057 | Shapes and drawing | PLANNED | Original | AC-005, AC-017 | Editable authored objects and imported visible review overlays retain distinct semantics and geometry | Invalid transforms and locked layers do not mutate | RELEASE_1_CORE |
| PT-058 | Create PDF forms | PLANNED | Expansion | AC-005 | Author unique standard AcroForm widgets and valid appearances/options | Unsupported XFA, duplicate names and inconsistent dependencies fail | DEFERRED_BACKLOG |
| PT-059 | Fill PDF forms | BLOCKED | Original | AC-005, AC-009 | Fill standard text, checkbox, radio and choice controls and reopen in independent viewers | XFA, ambiguous mapping and restricted fields fail closed | RELEASE_1_CORE |
| PT-060 | Flatten forms | PLANNED | Expansion | AC-005, AC-009 | Confirm form values are visually preserved and interactive widgets are removed | Unsupported appearances fail with clear preservation limitations | DEFERRED_BACKLOG |
| PT-061 | PDF comparison | PLANNED | Expansion | AC-001, AC-009 | Align paired pages; identify known text, layout and visual changes in a report | Unknown page mapping or unavailable font metrics cause explicit uncertainty | DEFERRED_BACKLOG |
| PT-062 | Bookmark management | PLANNED | Expansion of original navigation | AC-001, AC-006 | Create, rename and move outline nodes while preserving valid destination page IDs | Broken destinations, cycles and stale page references are blocked | RELEASE_1_SECONDARY |

## Security and integrity

| ID | Capability | Status | Scope | Linked gate | Valid fixture and expected result | Invalid or unsupported case | Proposed Release Tier |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PT-063 | Password protection | BLOCKED | Original | AC-016 | AES-256 protected derivative opens with valid credentials and rejects a wrong password | Unsupported algorithms and invalid password inputs fail with no credentials retained | RELEASE_1_SECONDARY |
| PT-064 | Authorized password removal | PLANNED | Expansion | AC-003, AC-016 | With valid credentials and applicable permissions, save clearly identified unencrypted derivative | Wrong, absent, unauthorized credentials and unsupported restrictions block operation | DEFERRED_BACKLOG |
| PT-065 | Certificate-based signing | PLANNED | Expansion | AC-003, AC-009, Signing profile | Sign a separately identified derivative with an explicitly selected user certificate and verify independently | Missing key, unknown trust, revoked or policy-restricted cases report status or block; no transplanted signature | DEFERRED_BACKLOG |
| PT-066 | Digital signature verification | BLOCKED | Original | AC-009 | Classify digest, certificate trust, time evidence, changes and revocation availability independently | Unsupported or ambiguous profiles remain indeterminate | RELEASE_1_CORE |
| PT-067 | Permanent redaction | BLOCKED | Original | AC-008, AC-009 | Verified sanitized derivative passes independent extraction, object and rendered-pixel canary checks | Mask or verifier failure prevents all publication | DEFERRED_BACKLOG |
| PT-068 | Document integrity inspection | BLOCKED | Original | AC-009, AC-011 | Report actual revision chain, content discrepancies and unavailable evidence | Malformed ranges and incomplete inputs yield bounded indeterminate findings | RELEASE_1_CORE |
| PT-069 | Supported encryption algorithms | PLANNED | Expansion of existing AES-256 gate | AC-016 | Enumerate verified read/write algorithms and show exact interoperability on test corpus | Unsupported/deprecated algorithms cannot silently downgrade output | RELEASE_1_SECONDARY |
| PT-070 | Document sanitization | PLANNED | Expansion | AC-008, AC-011, SEC-01 | Remove declared attachment, JavaScript and launch-action canaries and independently inspect output | Unknown or unverifiable active structures fail closed with a loss report | DEFERRED_BACKLOG |

## Document intelligence

| ID | Capability | Status | Scope | Linked gate | Valid fixture and expected result | Invalid or unsupported case | Proposed Release Tier |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PT-071 | Offline multilingual OCR | BLOCKED | Original + expansion | AC-007, PERF-04 | Bundled English and Indonesian meet held-out corpus targets with word boxes and confidence | Uninstalled languages, unreadable scans and over-budget images report specific recovery | RELEASE_1_CORE |
| PT-072 | Searchable PDF generation | BLOCKED | Original | AC-007, AC-009 | Write searchable text layer aligned to scan glyph boxes and preserve visible page pixels | Conflicting born-digital layers or unsafe output mapping abort | RELEASE_1_CORE |
| PT-073 | Text extraction | BLOCKED | Original | AC-001, AC-007 | Extract Unicode spans with page and geometry provenance from supported PDFs and scans | Unsupported map or no reliable text returns confidence/empty state | RELEASE_1_CORE |
| PT-074 | Structured table extraction | BLOCKED | Original | AC-007 | Recover headers, cell values, row order and flags into reviewed CSV/structured data | Ambiguous grid or confidence below threshold prompts review | DEFERRED_BACKLOG |
| PT-075 | Layout recognition | BLOCKED | Original | AC-004, AC-007 | Detect paragraphs, columns, tables and page blocks with labeled geometry and confidence | Unsupported multi-column or rotated mixed layout reports uncertain zones | RELEASE_1_CORE |
| PT-076 | Reading order detection | BLOCKED | Original | AC-007 | Match two-column labeled order at existing acceptance accuracy | Ambiguous ordering is surfaced and never presented as verified | RELEASE_1_CORE |
| PT-077 | Language detection | PLANNED | Expansion | AC-007 | Return correct supported language or mixed/unknown status against labeled segments | Short, low-confidence or unsupported text yields unknown | DEFERRED_BACKLOG |
| PT-078 | Scanned PDF conversion | PLANNED | Expansion of OCR and extraction | AC-007, AC-015, Office export profile | Generate searchable PDF or routed text/table output from mixed English and Indonesian scans | Low-confidence blocks are reviewable and unsupported editable conversion is disclosed | RELEASE_1_SECONDARY |

## Automation

| ID | Capability | Status | Scope | Linked gate | Valid fixture and expected result | Invalid or unsupported case | Proposed Release Tier |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PT-079 | Batch processing | BLOCKED | Original | AC-015 | Mixed three-file batch reports counts and preserves committed output on cancellation | A malformed task does not corrupt other tasks; each result is reported | DEFERRED_BACKLOG |
| PT-080 | Processing queue | PLANNED | Expansion of ordered batch jobs | AC-014, AC-015, PERF-04 | Bounded concurrency, ordered stages and recovery preserve committed outputs after restart | Invalid task transition and stale job grants fail | DEFERRED_BACKLOG |
| PT-081 | Sequential workflow builder | PLANNED | Expansion | AC-015, SEC-01 | Compose compatible tools, review all stages and validate sample output plus per-step provenance | Impossible formats, circular recipes and revoked capabilities fail before running | DEFERRED_BACKLOG |
| PT-082 | Reusable processing presets | PLANNED | Expansion | AC-014, SEC-01 | Reopen a local preset and apply identical validated settings to test fixture | Invalid legacy settings produce migration or rejection; presets contain no credentials | DEFERRED_BACKLOG |
| PT-083 | Drag-and-drop file management | BLOCKED | Original | AC-001, AC-003, UX-01 | Drop supported local files, preserve explicit selection and restore keyboard focus | Remote, unknown and symlink/reparse inputs cannot bypass broker approval | RELEASE_1_CORE |
| PT-084 | Per-job progress reporting | PLANNED | Expansion of ordered batch jobs | AC-015, PERF-02, UX-03 | Progress events identify actual stage, units and terminal status; screen reader can follow | Stale/out-of-order events cannot overwrite terminal or newer generation state | RELEASE_1_CORE |
| PT-085 | Cancellation and error recovery | BLOCKED | Original | AC-011, AC-014, SEC-02, PERF-04 | Cancel across parse, staging and batch boundaries; restart with deterministic cleanup | Forced exit, disk full and inaccessible destination preserve originals and committed outputs | RELEASE_1_CORE |
| PT-086 | Processing result reports | PLANNED | Expansion of batch results | AC-015, SEC-02 | Report per-input outcome, derivative identity, verification and warnings without document contents | Missing/stale result record and export failure are explicit; no credentials in reports | RELEASE_1_SECONDARY |

## Approved parity extensions

| ID | Capability | Status | Scope | Linked gate | Valid fixture and expected result | Invalid or unsupported case | Proposed Release Tier |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PT-087 | Authorized editing of a derived PDF project | PLANNED | Approved parity | AC-003, AC-004, AC-009, AC-020, SEC-01 | Reconstruct a supported explicitly authorized sample into an editable Studio derivative; apply text, image and shape edits and show source ancestry and losses | Missing authority, unsupported object mapping or unclear signed-source impact blocks mutation or requires the approved preflight | RELEASE_1_CORE |
| PT-088 | Hyperlink authoring | IMPLEMENTED | Approved parity | AC-005, AC-006, AC-021, SEC-01 | Authored text stores and removes inert HTTPS links today. Full acceptance includes internal page links, independently reopened derivative links and valid targets after reorder | Dangling targets and disallowed schemes are rejected; opening or rendering never initiates a request | RELEASE_1_CORE |
| PT-089 | User-authorized electronic signature placement | PLANNED | Approved parity | AC-003, AC-009, AC-022, SEC-01 | Place a signature mark supplied or created by the user on a reviewed derivative with explicit intent and an accurate signature classification | Missing consent, stale placement or prohibited identity reuse blocks save; a visual mark cannot claim cryptographic verification | DEFERRED_BACKLOG |
| PT-090 | Reusable local document templates | PLANNED | Approved parity | AC-004, AC-017, AC-023, SEC-01 | Create two independent projects from a local template and preserve styling, field defaults and source template revision | Malformed, active or unlicensed template assets fail preflight; no cross-project values or credentials leak | DEFERRED_BACKLOG |
| PT-091 | Optional document summarization | PLANNED | Approved parity | AC-013, AC-025, SEC-01, SEC-02 | Summarize approved excerpts with page references using an explicitly enabled bounded provider; offline without the extension completes all core flows | Cancel or provider failure preserves the original and produces no published result; transmission requires the applicable consent | DEFERRED_BACKLOG |
| PT-092 | Optional document translation | PLANNED | Approved parity | AC-013, AC-026, SEC-01, SEC-02 | Translate selected text using an explicitly enabled provider, retain source mapping and label the result as a translation | Unsupported language, uncertain mapping, canceled consent and provider failure cannot publish a misleading output | DEFERRED_BACKLOG |

### Approved profiles on existing entries

- **PT-022, PT-023, PT-024, PT-071–PT-078** gain a scanned-input profile for DOCX, XLSX and PPTX under AC-018. The existing born-digital Office profile remains applicable to that input class. Lower-confidence blocks, cells and slide elements require review or an explicitly accepted fallback.
- **PT-052** adds text-range highlight, underline and strikethrough to the existing review overlays under AC-019. Existing area markup, comments, drawing and round trips remain covered.
- **PT-058 and PT-059** add a reviewed offline form-field suggestion profile under AC-024. The user confirms field types, values and accessible names. Guessing field locations conveys no authority to fill or sign.
- **PT-073–PT-076** add schema-bound extraction with per-value page geometry, evidence, confidence and typed export under AC-024. Missing or ambiguous fields remain unresolved until accepted or corrected. Local extraction works without an AI provider.
