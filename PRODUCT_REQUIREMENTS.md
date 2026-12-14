# Digvation PDF Studio · Product requirements

**Status.** The editor-first [Release 1 proposal](RELEASE_1_SCOPE.md) awaits Product Owner approval. The previously approved 92 capabilities and extended acceptance profiles remain the requirements record. The selected [source designs](source/design) and [DESIGN.md](DESIGN.md) govern the visual baseline. The [reference reconciliation](FEATURE_RECONCILIATION.md) records the earlier screen and capability mapping.

## Product

Digvation PDF Studio is a Windows-first desktop workspace for reviewing, organizing, authoring and processing PDFs offline. It serves office users assembling packets, reviewers working with signed or sensitive documents, and operators digitizing mixed English and Indonesian records. The application is distributed as a single installable product from one repository. Core workflows need no account, subscription, external API, cloud storage or AI.

## Proposed Release 1

Intelligent PDF Studio is the primary workspace. The release outcome is a user securely opening a supported document, finding the relevant content, completing authorized editing or review, organizing pages, and publishing a validated derivative. Native authored projects support professional typography, reflow and object editing as well as recovery and reliable PDF export. Offline OCR and revision and signature evidence belong in the core workflow. The tool catalog contains twelve curated entries and uses the same Studio and processing paths.

Review the [proposed capability tiers, supported profiles and navigation](RELEASE_1_SCOPE.md), the [92-row matrix](PDF_TOOLS.md) and the [proposed implementation order](IMPLEMENTATION_PLAN.md#proposed-release-1-sequence). SEC-01 remains open. Every production PDF import entry stays disabled pending its existing gate.

## Previously approved scope and release sequence

| Area | Scope | Planned gate |
| --- | --- | --- |
| Workspace | Multi-document tabs with preserved scroll and zoom, continuous scrolling, thumbnails, fit page/width and explicit zoom, text find, outline/bookmarks, keyboard shortcuts, recents, file picker, drag and drop, crash recovery | M1 |
| Review and organize | Visible comments, text boxes, area highlights, shapes and ink, standard AcroForm filling, merge, split, extract, duplicate, rotate, reorder, crop and blank insertion. Support page numbers, headers/footers and cancellable ordered batch jobs with per-file results. | M2 |
| Conversion and inspection | Supported image-to-PDF and PDF-to-image, UTF-8 text export, metadata inspection, configurable compression and image optimization, clear structural/compatibility results | M2 |
| Authoring | Create and reopen an editable studio project. Rich text, typography, paragraph alignment/reflow, format painter, images/cropping, shapes, snapping/guides, aligned/grouped objects, tables, clipboard and undo/redo. Export a PDF derivative from the authored project. | M3 |
| OCR and analysis | Bundled English/Indonesian OCR, word confidence, searchable PDF, text extraction, supported reading order, paragraph and column detection, table recognition with review, text and CSV export | M4 |
| Integrity and security | Password-protected input and AES-256 output, signature detection and preflight warnings before first mutation ships, offline signature verification with explicit trust limits, revision history, integrity inspection, permanent verified redaction, secure scratch storage and malformed-input containment | M0–M5 |
| Shipping | Offline Windows 11 x64 installer, upgrade/recovery verification and release evidence for supported scope | M6 |

Milestone numbering describes engineering order. M1 delivers a read-only reader with workspace recovery. M2 first exposes derivative saves, including source and signature impact review. M5 adds offline signature verification and verified redaction. The acceptance matrix defines public release scope. Shapes and editable text tools apply to authored projects. Imported PDFs use visible review overlays, forms, page transformations and explicitly destructive redaction exports. The product prohibits features intended to deceptively alter official documents, impersonate their originator, transplant signatures or conceal derivation.

## User workflows

1. **Review** · Open multiple local files, use thumbnails or outline to find a page, search text, inspect source and signature status, add a visible note or fill an allowed field, and save a derived revision.
2. **Prepare a packet** · Select and move pages across inputs, crop or rotate where needed, inspect warnings about discarded or remapped document structures, then save or batch-export with a result per file.
3. **Author** · Create editable blocks, select styles, reflow text, add imagery and tables, undo changes, keep an editable project and export a PDF.
4. **Digitize** · Select pages and languages, review progress and low-confidence words, inspect reading order or candidate tables, then export a searchable copy or text/CSV.
5. **Protect** · Inspect a signature, distinguish cryptographic validity from trust and modification status, confirm impact before a derived save, or draw redaction regions and save a separately verified redacted copy.

## Document policy

- Treat every imported source as read-only. Pin its source identity and digest to a workspace revision. Warn when relinking a changed source. Stage every derivative separately and show its provenance and status in the workspace.
- A derived file from a signed source must carry derivative labeling in the save flow and sanitized provenance metadata where allowed by export profile. Never present a derivative as carrying the source’s verified signature. Active-content removal, unsupported structure, trust uncertainty and format downgrades must appear in preflight results.
- Imported form filling covers text, checkboxes, radio buttons and single/multi-select choices in standard AcroForms. XFA, PDF JavaScript, launch actions, rich media, 3D, external resource loading and signature-preserving edit saves are excluded. Authorized electronic signature placement and certificate signing apply to separately identified derivatives under their approved acceptance profiles.
- Compatibility validation covers PDF structure and supported semantics. Formal PDF/A, PDF/UA and accessibility retention after raster redaction are outside the initial profile. The app must disclose losses of accessibility, vector content, forms, annotations and document structure before redaction.
- Recent-file paths, recovery copies and derived artifacts live in user-scoped storage. Provide controls for clearing recents and deleting workspace data. Deletion of local application data does not promise removal from operating-system backups or drives.

## Design and optional extension

The selected references use a direct Open PDF action, a document-first Studio, and a task-first All Tools workspace. Contextual mode and selection controls provide access to the original document capabilities. Light and dark modes preserve document paper colors. Long jobs expose progress and cancellation. Blocked operations name the reason, and irreversible redaction exports require an explicit review step. The [screen coverage matrix](FEATURE_RECONCILIATION.md#selected-design-and-screen-coverage) documents the baseline and new proposals.

Optional summarization and translation are approved capabilities. Provider selection and connected deployment require separate review. Q&A and grammar help remain future scope. Structured extraction has an offline core profile. Before each external action the product must disclose destination and selected document data, request consent, and allow cancellation. Core commands have no AI dependency.

## Approved PDF Tools expansion

The product combines the original Intelligent PDF Engine and professional Studio workspace with a general-purpose tool catalog. Studio retains intelligent typography, character and object selection, editable authored content, formatting controls, paragraph reflow, layout recognition, undo/redo, OCR, revision history and document integrity workflows. The catalog exposes the relevant workflows through task entrances and continues to use the same document model and broker boundaries.

| Area | Approved additions and consolidated scope |
| --- | --- |
| Organize | Add remove, resize and blank-page detection with review, visual page organization and broader insertion to the approved page operations. |
| Convert from PDF | Add editable DOCX, structured XLSX, PPTX, TIFF, Markdown, verified PDF/A and embedded-image extraction to the approved JPEG, PNG and text flows. |
| Convert to PDF | Add DOCX, XLSX, PPTX, TIFF, WebP, approved local HTML resources, text and Windows scanner acquisition to the approved image and authoring workflows. |
| Optimization | Add lossless optimization, repair, best-effort target size, grayscale and linearization alongside compression, image optimization and compatibility inspection. |
| Editing and authoring | Add watermarking, standard AcroForm creation/flattening, comparison and bookmark management. Preserve advanced text and object editing in authored projects and visible review overlays on imported PDFs. |
| Security and integrity | Support authorized password removal, user-owned certificate signing of clearly identified derivatives, explicit supported encryption profiles and document sanitization. Keep verification, strict redaction, source protection, preflight and transparency. |
| Document intelligence | Extend bundled English/Indonesian OCR with additional supported offline language packs and language identification. Retain confidence, word geometry, layout, reading order, searchable PDFs and reviewed table extraction. |
| Automation | Add a durable queue, reusable presets and sequential workflow builder, extending approved ordered batch jobs, file selection/drop, progress, cancellation and per-item results. |

The [unified capability matrix](PDF_TOOLS.md) specifies the complete catalog and linked acceptance cases. Recent files sit on Home, and queue history and status sit in Activity. All Tools keeps categories, search, favorites, recent tools and a consistent workflow for file selection, configuration, previews, destination, progress, cancellation and results. Production navigation exposes controls only for usable capabilities. The approved scope includes keyboard access, light and dark themes and all original Studio capabilities.

### Approved scope and deployment gates

- Add PDF/A as an independently validated conversion profile in a later increment. The original structural compatibility gate and PDF/UA exclusion remain applicable.
- Add certificate-based signing with explicit user authority and an independent verification step on a new derivative. The original scope excluded signing and signature-preserving edit saves. Signed-source edits still require derivative labeling and impact review. Signature transplantation, forged identities and concealed alterations remain prohibited.
- Define editable Office conversion as measured support on named fixture classes, with user-visible loss and confidence. Imported PDFs remain immutable. A converted editable project or Office document is a derived artifact with visible source provenance.
- Confirm offline packaging for Office conversion and PDF/A. Bundling a suitable local converter, validator and any required runtime may conflict with the current 250 MiB installer limit. Measure that trade-off before adopting or changing a packaging requirement. Core tools retain local execution without accounts, subscriptions, cloud services or AI.

The product reference informed catalog coverage. Digvation uses its own desktop visual language and local workflows. [Tool reference](https://www.ilovepdf.com/) · [Plan coverage](https://www.ilovepdf.com/pricing) · [Workflow documentation](https://www.ilovepdf.com/help/documentation)

See [measurable acceptance criteria](ACCEPTANCE_CRITERIA.md), [architecture](ARCHITECTURE.md), [implementation sequence](IMPLEMENTATION_PLAN.md) and [prototype](prototype/index.html).

## Approved reference parity additions

Retain all 86 original matrix entries and the original Intelligent PDF Engine requirements. The [unified matrix](PDF_TOOLS.md) includes six additional capabilities for authorized editing of a derived project, hyperlinks, local electronic signature placement, reusable document templates, optional summarization and optional translation. Profile extensions cover OCR-assisted Office exports, text-range markup, reviewed offline form-field suggestions and schema-bound extraction. Authorized editing preserves imported source content, accepts supported sources only after explicit user authority and reopens an identified editable derivative. Secure form filling and visible review overlays continue under their original approvals. In-place source edits, signature transplantation and concealment remain prohibited.

The product has one Windows app with Home, All Tools, Studio, Workflows, Activity and Settings. Home opens files and shows recent documents, All Tools discovers operations, Studio edits and reviews, Workflows composes authorized jobs, Activity shows progress and outcomes, and Settings manages local preferences and separately enabled extensions. Use the original Digvation mark, blue primary actions, colorful category icons, neutral light surfaces, corresponding dark tokens, and both card layouts from the selected references. The placement of Workflows and Settings and any new screen designs require review. All core operations use local files and need no account or AI provider.

Connected reference services such as emailed signature requests, shared workspaces and automatic remote-page retrieval have distinct deployment and consent requirements. The [coverage decision](FEATURE_RECONCILIATION.md#connected-and-out-of-profile-features) identifies local alternatives and gaps. Marketing parity applies only to named, validated capabilities and supported input profiles.
