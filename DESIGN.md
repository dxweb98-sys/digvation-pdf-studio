# Digvation PDF Studio design system

[pdfstudio.figcraft](source/raw/pdfstudio.figcraft) is the single authoritative design baseline for production Home and Studio. Inspect the original frames, tokens, component masters and prototype states through FigCraft MCP. If the connection's file policy requires a working copy, verify that its SHA-256 is identical to the repository source. The [historical HTML references](source/design) document the existing tool workspaces. Keep them intact and obtain Product Owner approval before changing the approved Home or Studio design.

## Approved Home Revision 02

Open `01 · Home` in [pdfstudio.figcraft](source/raw/pdfstudio.figcraft) for the approved **Signature Home Revision 02**. The page contains the three approved designs and their linked prototype states. The production reference map below describes the current implementation.

| Frame | FigCraft layer ID | Dimensions | Catalog |
| --- | --- | --- | --- |
| Desktop light | `3015` | 1440 × 900 | Four columns |
| Desktop dark | `3187` | 1440 × 900 | Four columns |
| Compact light | `3359` | 1120 × 900 | Three columns |

The approved composition leads with Open PDF and Create PDF, followed by the twelve-tool catalog and Recent documents. Home and Studio are the primary navigation labels. The catalog groups Edit, Create, Merge, Split, Compress, Organize, PDF to Word, Word to PDF, PDF to Image, Image to PDF, OCR and Protect. Category filters and tool search sit above the catalog. The prototype annotation specifies a two-column catalog with search on a separate row below 960 px. The approved frames show synthetic recents and simulated tool outcomes. SEC-01 still gates production PDF import.

## Approved Studio design

Open `02 · Studio — Review` in [pdfstudio.figcraft](source/raw/pdfstudio.figcraft) for the Digvation shell, paper-led layout, illustrated fixture, page rail and properties panel. The PDF Guru references informed direct manipulation, contextual properties, page notes and visible page organization. [PDF Guru text editing](https://pdfguru.com/blog/how-to-edit-text-in-pdf) · [Annotations](https://pdfguru.com/plus/blog/how-to-annotate-a-pdf) · [Page organization](https://pdfguru.com/organize-pdf)

| Workflow | Start frame | Review focus |
| --- | --- | --- |
| Edit | `4840` | Direct text selection, text insertion, image, shape, table and link properties, formatting and undo/redo |
| Read | `4908` | Find in the document, match navigation, zoom and fit page |
| Review | `7051` | Stage a highlight or pin a comment and inspect it beside the document |
| Fill a form | `9708` | Focused form fields and a checkbox update on the sample inspection form |
| Organize | `9065` | Page board, drag or Move up to reorder, rotate, crop and inspect pending changes |
| Publication | `10393`, `10411` | Source protection, signature status and export preflight |
| Themes and sizing | `4874`, `5010`, `11714` | Dark theme, 1024 × 768 compact and 512 × 420 minimum, with on-demand tools and text properties at minimum size |

Keep direct access to editing, document markup and page management in the desktop toolbar. The Studio page rail also opens Manage pages. The Digvation theme, document specimen and protected-source workflows remain the design authority for this review. [PDF Guru editor reference](https://pdfguru.com/blog/how-to-edit-text-in-pdf)

Keep primary review screens on `02 · Studio — Review`, transition frames and dialog fixtures on `03 · Studio States`, and the shared masters on `04 · Components`. The toolbar uses reusable button components with a visible label, a swappable glyph and a selected state. Glyphs use Microsoft Fluent System Icons 20 Regular from `@fluentui/svg-icons` 1.1.348. The component library records the MIT notice and original icon names. [Microsoft Fluent System Icons](https://github.com/microsoft/fluentui-system-icons/tree/1.1.348)

The flow starts at Home → Studio. In the light desktop fixture, click the image to switch from text to image properties, open Organize and move page 2 before page 1, or open Review and place a highlight. Use Save a copy to inspect source provenance and the unavailable publication state. Drag reordering has a Move up action. Find demonstrates a fixed `drainage` query, and the staged document operations are linked prototype states. The Product Owner approved both Home and Studio on 2026-12-14. Production uses the existing local draft model and shows unavailable controls for unsupported document operations. Find searches real draft text. SEC-01 gates PDF import. See the [production comparison evidence](validation/browser/evidence/figcraft/README.md) for the approved captures, rendered states, and verified paths. Native assistive technology, real PDF processing and publication remain unverified.

## Reference map

| Screen | Design source | Visual comparison |
| --- | --- | --- |
| Home | FigCraft `3015`, `3187`, `3359` | Playwright and native WebView2 against FigCraft exports |
| All Tools | `07-ocr-pdf.html` | `03-studio-editor.png` |
| Studio | FigCraft `4840`, `4874`, `5010`, `11714`, and the states above | Playwright and native WebView2 against FigCraft exports |
| Merge | `01-home.png` (HTML) | `04-merge-pdf.png` |
| Compress | `01-home.html` | `05-compress-pdf.png` |
| Conversion | `03-studio-editor.html` | `06-pdf-to-word.png` |
| OCR | `05-compress-pdf.html` | `07-ocr-pdf.png` |
| Activity | `04-merge-pdf.html` | `09-activity.png` |
| Results | `10-all-tools-dark.html` | `08-result.png` |
| Dark All Tools | `02-all-tools.html` | `10-all-tools-dark.png` |

## Visual contract

Home and Studio use the [shared production implementation of FigCraft tokens](app/src/approved-design.css), including the 68 px header, 48/32 px Home gutters, 256/224 px Studio properties rail, and Segoe UI Variable interface font. The table records shared principles and the historical profiles for existing tool workspaces.

| Role | Production rule |
| --- | --- |
| Brand | Use the [supplied wordmark](app/src/assets/digvation-logo.png), including its native aspect ratio. The approved dark header uses a white treatment of the same pixels. Match its byte content to the embedded reference logo. |
| Surfaces | Use a neutral background, white panels, muted blue-gray borders, and navy text. Dark uses the reference navy canvas and panels, muted slate borders, and near-white text. Keep the authoring paper white in either theme. |
| Accent | Use `--color-brand` for interactive text and `--color-brand-fill` for primary actions. Dark separates blue action fills from brighter link text for readability. Use one primary action where the workflow has one obvious next step. |
| Type | Use the reference Inter, Segoe UI, Arial stack. Build with local fonts. Use 12 px for metadata, 14 px for controls, 18 px for cards, 23 px for section headings, 43 px for page titles and 51 px for the existing Home composition. Use the authoring model's typography inside the document. |
| Spacing | Use 8, 12, 16 and 24 px gaps according to whether elements are parts of a control, controls in a group, cards in a grid, or separate sections. Desktop uses a 72 px shell header and 64 px page gutters. At 1200 and 640 px reduce the gutter to 32 and 16 px. |
| Geometry | 7 px fields, 9 px buttons, 10 px icon tiles and 13 px cards. Standard workflow buttons are at least 43 px tall. Keep subtle elevation on cards and paper and use borders for structural separation. |
| Icons | Use the shared 24-unit icon grid, 1.65-unit rounded strokes, and 26, 40, 46 and 64 px tile footprints. Use the registry's icon and color for each feature. Retain red PDF organization marks, gold extraction and sizing, green compression and Excel, orange PowerPoint and removal, purple editing and images, teal OCR, and blue Word, repair and primary navigation. |
| Interaction | Use real button and form semantics, labels for icon-only actions, and a visible 2 px focus outline. Preserve keyboard order, selection and disabled states. Color reinforces text, icons, or control state. Use motion only to communicate a user-triggered change, and honor reduced motion. |
| Density | Catalog layouts use grouped horizontal operation cards and vertical conversion cards. Preserve readable labels as columns collapse. Keep the Studio canvas dominant, including when its properties are visible. Validate at 1440 × 900 and at the 512 × 420 supported minimum. |

## Components and capability routing

[Tokens](app/src/design-tokens.css) are shared by the [workspace CSS](app/src/studio.css) and [tool CSS](app/src/reference.css). [Shared components](app/src/design-components.tsx) provide buttons, filters, colored icon tiles and workflow empty states. Use the existing [Studio workspace](app/src/rich-draft.tsx) for the document canvas and properties and the existing [shell](app/src/reference-ui.tsx) for navigation, search, cards, file selection states, options, Activity and Results. Extend these components for validated functionality. Use native file selection, accessible dialogs and contextual menus for applicable actions. Thumbnails display real authorized previews, and progress displays actual job events.

The [feature registry](app/src/features.json) carries all 92 approved IDs, names, descriptions, categories, icons, colors, entry points and implementation statuses. [Registry routing](app/src/feature-registry.ts) maps entries to the actions users can take in the current build. Home, All Tools and search resolve the same entries. Recent drafts use the registered document appearance. Future favorites, recent tool actions and processing records reference a capability ID and use the same registry. A tool detail route can explain availability. It cannot authorize file access or declare an operation complete.

## Feature patterns

| Feature | Pattern |
| --- | --- |
| Home and catalog | Keep document actions immediate, followed by popular tools and recent files. The source Home illustration is specific to that composition. Use grouped cards, category filters and global search for discovery. |
| Studio | Compact tabs, contextual editing tools, central document canvas and relevant object properties. Add real page thumbnails and zoom when the page engine supports them. |
| Merge | Real file cards with page previews, names and counts. Use ordering controls and an equivalent to drag-and-drop for keyboard users. Summarize the combined document at the primary action. |
| Split and Organize | Plan around page previews, ranges and explicit page selection. Obtain approval for a new screen pattern before shipping it. |
| Compress | Explain quality presets. Show measured input and result sizes when available and label estimates. |
| Conversion | Use format-specific names, icons and options and disclose conversion limitations. |
| OCR | Lead with the document and language selection. Report progress and confidence from recognized content where they are available. |
| Compare and Security | Propose paired document views for comparison, synchronized navigation and explicit difference markers. Use explicit authorization, derivative information and verifiable trust states in security workflows. New patterns require approval. |
| Activity, Workflows and Results | List actual job states in Activity. Propose ordered steps, presets and recovery controls for Workflows. Results show real outputs and the appropriate save or open action. Use honest empty states before results exist. |

## Review and acceptance

Reject generic dashboard compositions, repeated decorative cards, unexplained badges, gratuitous gradients or illustrations, oversized headings, default browser controls where designed components exist, and low-information copy. Preserve the supplied visual hierarchy and use color and depth where they help people recognize a tool or understand its state.

For each change, render the real production UI beside the matching supplied reference at the same dimensions. Examine type, geometry, iconography, spacing, accessibility and states in both themes. Use real input to exercise the affected journey. Review the native executable and its embedded assets, and compare against the reviewed browser baseline. Record missing states and platform or fixture differences. Keep security- and approval-gated actions unavailable. Test results and engineering review are evidence for the Product Owner's decision.
