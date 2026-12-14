# Digvation PDF Studio · Experience redesign

**DESIGN_STATUS: READY_FOR_PRODUCT_OWNER_REVIEW**

[Open the interactive prototype](prototype/review/index.html). It runs locally from disk. Open PDF and Select files offer synthetic fixtures. Processing, conversion and save results illustrate the experience without opening or writing a real file. The narrow browser layouts are review aids for a Windows-first desktop design.

## Public reference review

| Reference | Observed | Design decision |
| --- | --- | --- |
| PDF Guru | Public navigation emphasizes editing and conversion and includes other tools. The public text-editing guide shows selecting an input, using a named editor tool from the toolbar, reviewing the edit, choosing a format and downloading. The public annotation guide describes the toolbar entry to markup. | Open directly into the document. Keep the document in view while switching modes. In the desktop app, put **Save a copy** in the document bar so the result action is visible without an additional completion screen. [Public home](https://pdfguru.com/) · [Editing guide](https://pdfguru.com/blog/how-to-edit-text-in-pdf) · [Annotation guide](https://pdfguru.com/blog/how-to-annotate-a-pdf) |
| iLovePDF | The public navigation groups organization, conversion, editing and security. The merge entry gives file selection and ordering early visibility. The public guide describes page thumbnails, compression presets with a quality/size trade-off, and download after processing. | Group the catalog around user tasks. Keep file order and the main process action on the same surface. Give compression a default preset and put target size under **Advanced options**. Use a local save destination in place of an upload/download journey. [Public catalog](https://www.ilovepdf.com/) · [Merge entry](https://www.ilovepdf.com/merge_pdf) · [Workflow documentation](https://www.ilovepdf.com/help/documentation) |

The review used public entry pages and first-party guides. It did not start an upload, enter an account, observe an authenticated editor session, or validate a competitor result. Editor and result descriptions above come from publicly documented flows.

## Experience architecture

| Space | Main action and state model | Capability placement |
| --- | --- | --- |
| Home | **Open PDF** opens selection directly. **New document** starts an authored project. Recent files appear where the user can reopen them with one click. Common tools can be opened directly. | Opening, recents, and resume. In production, authorized Windows picker/drop and changed-file recovery originate here and in the document bar. |
| Studio | The open document is the center of the workspace. **Read**, **Annotate**, **Pages**, or **Format** changes the commands shown above the page. A compact page rail and footer supply page movement and zoom. **Save a copy** remains in view. | Professional typography, selection, paragraph reflow, paragraph/character styles, layout and object tools, forms and annotations remain in contextual Studio commands. Deeper inspectors appear when a selected object or mode needs them. Imported PDFs retain a source identity. Authored projects use editable content. |
| All Tools | Search by task, narrow by category, or use favorites and recent tools. Each immediate task opens a focused workspace. Other catalog entries retain their names and unavailable state in this review. | Organization, conversion, optimization, editing, integrity, extraction, OCR and automation all retain their [unified matrix entries](PDF_TOOLS.md). Overlapping operations enter the same flow from Studio and All Tools once available. |
| Task workspace | **Select files → Configure if needed → Process → Preview or Save a copy**. The initial page contains one primary action. Selection and settings stay visible together. Cancellation keeps the submitted configuration available, and an invalid file routes to replacement. | Merge uses ordered files; compression uses a preset and optional target; conversion picks a destination format; OCR picks language and reveals alternate output only on request. Output review is available without a forced intermediate step. |
| Activity and settings | Activity collects job outcomes and is the intended entry for switching between active jobs and workflow presets. Appearance stays in the app bar in the review, with further settings grouped in the eventual application menu. | Queue, workflow builder, presets, per-job reports, and retained local settings remain product capabilities. This prototype illustrates job activity and the theme control. It does not prototype the full workflow builder or settings management. |

The 86 capability records remain authoritative, including Intelligent PDF Engine requirements. Navigation changes place recents on Home and processing status in Activity. The editor uses visible actions for the current mode and reserves specialized commands for the relevant selection. No engine, trust, format, signature, mandatory offline or acceptance guarantee changes. The eventual signed-source save and verified redaction flows retain their existing preflight, disclosure and authorization requirements. SEC-01 remains open and production import remains disabled.

## Design system proposal

| Token or pattern | Decision |
| --- | --- |
| Workspace color | Ink `#17243c`, neutral workspace `#f7f8fb`, surface `#ffffff`, desk `#e3e8f0`, action blue `#244fc4`. The semantic roles follow the Digvation Design System. Dark values are assigned by role, with document paper preserved as white. |
| Typography | Segoe UI for Windows chrome and Georgia in the synthetic report so the document has a separate voice. Labels remain sentence case. Document filenames and mode actions take priority over headings once a file is open. |
| Layout | Top navigation, one main action per stage, 8 px control rhythm, compact 34–39 px desktop controls, 40 px minimum top/document actions at narrow width. Only the document workspace carries a persistent page rail, which collapses at narrow widths with page navigation preserved in the footer. |
| Interaction | Visible focus ring, native dialog semantics, explicit pressed states, native selects, buttons for reordering, plain recovery instructions and distinct disabled states. The workspace has no animation requirement. |
| Graphic treatment | A single sample paper stack introduces the product on Home. Consistent document chips and page shapes communicate file identity. Shared rows carry organization and settings with minimal framing. |

## Evidence and review record

| Journey | Screenshot evidence |
| --- | --- |
| First launch and opening | [Home](prototype/review/evidence/home.png) · [Sample picker](prototype/review/evidence/open-pdf.png) |
| Professional PDF workspace, authoring, page organization | [Reader](prototype/review/evidence/reader.png) · [Formatting an authored document](prototype/review/evidence/authoring.png) · [Organizing pages](prototype/review/evidence/organize-pages.png) |
| Catalog and tool configuration | [All Tools](prototype/review/evidence/all-tools.png) · [Merge](prototype/review/evidence/merge.png) · [Compress](prototype/review/evidence/compress.png) · [Convert](prototype/review/evidence/convert.png) · [OCR](prototype/review/evidence/ocr.png) |
| Loading, processing, cancellation and recovery | [Preparing](prototype/review/evidence/loading.png) · [Processing](prototype/review/evidence/processing.png) · [Canceled](prototype/review/evidence/canceled.png) · [Damaged-file recovery](prototype/review/evidence/error.png) |
| Results and saving | [Result](prototype/review/evidence/result.png) · [Preview](prototype/review/evidence/result-preview.png) · [Save dialog](prototype/review/evidence/save.png) · [Saved state](prototype/review/evidence/saved.png) |
| Dark and narrow layouts | [1024 px reader](prototype/review/evidence/reader-dark-1024.png) · [512 px reader](prototype/review/evidence/reader-dark-512.png) · [375 px reader](prototype/review/evidence/reader-dark-375.png) · [375 px tool selection](prototype/review/evidence/select-files-dark-375.png) |

### Self-review and revisions

- The first Home capture made the heading dominate the page. Shortened the heading and reduced the type size so Open PDF reads as the first action. Kept the sample paper as the sole decorative surface.
- In the reader, the canvas used most of the window and Save a copy stayed visible. The first organizer capture had identical tiny thumbnails nested in panels. Increased visual distinction and usable thumbnail area, and removed the extra panel frame. Browser view bounds cover the intended toolbar and footer at desktop and narrow widths.
- The first authoring capture inherited the sample report masthead. Removed it from new documents and added paragraph alignment next to formatting. The paper keeps its own type style and offers an editable title and paragraph.
- The first merge side preview showed a generic report even after changing file order. Bound the preview to the first selected file and suppressed the paper thumbnail for converted results. Put the compression target below the main preset and left save destination until the user chooses Save a copy.
- Moved Merge into the first catalog group and used Make PDF searchable as the OCR entry. A corrected name now clears its save validation message immediately, so the user sees when recovery succeeded.
- The explorer followed the main flows and deliberately tried an empty selection, a damaged input, cancellation and retry, attempted reuse of a source name, tab switching, search misses, and an unavailable catalog entry. Confirmed thumbnail/page order, the preserved source-name rule in the design fixture, and a result-specific next action.

### Limits before production review

The selection and save dialogs are browser design fixtures. Windows picker and drag/drop, persistent tabs, native assistive technology, real Office fidelity, file publication, parser isolation, PDF rendering quality and OCR accuracy require the existing release validations. The authoring fixture illustrates direct editing and paragraph formatting; it does not implement pagination, object editing or the full typography model. Some catalog operations are listed without interactive examples. The result preview uses sample content and illustrative size estimates. No unmoderated or moderated first-time-user study has run, so the timing and discovery targets remain proposed. The compact Activity model still needs separate review with a realistic multi-job workload.

### Skills loaded and applied

- **frontend-design** (installed Anthropic version). Made one PDF-specific focal point, used deliberate chrome and paper typography, reduced ornamental framing, and revised the first screenshot pass.
- **ui-ux-pro-max**. Ran its local design-system and keyboard-focus searches. Applied neutral/color roles, visible focus and focus return, progressive disclosure, light/dark checks and no external font dependency.
- **frontend-app-builder**. Generated and inspected a three-screen concept before completing the browser prototype. Used its paper-led composition, document-first editor, task layout and common component rules. Adjusted the concept during review for source-preserving save and context-sensitive controls.
- **playwright-interactive**. Built a QA inventory from the thirteen journeys, exercised them independently of visual inspection, captured CSS-pixel screenshots, checked region bounds, and reran after revisions. The persistent REPL/browser tool was unavailable in this session. The reproducible local Playwright/Chromium runner implemented the interaction and visual checks.

Reproduce from the repository root using Node and an installed Playwright package and Chromium executable.

```powershell
node validation/browser/redesign-review.mjs "<Playwright package directory>" "<Chromium executable>" prototype/review/evidence
```
