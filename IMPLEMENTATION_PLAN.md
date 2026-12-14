# Digvation PDF Studio · Implementation plan

**Current phase:** M0 security acceptance remains open. The desktop shell runs and the standalone Wasmtime PDFium engine passes its Windows component tests. Production PDF import awaits a validated boundary. On 2026-12-13 the user approved the [scope](PRODUCT_REQUIREMENTS.md), [architecture](ARCHITECTURE.md), [acceptance criteria](ACCEPTANCE_CRITERIA.md) and [interactive design](prototype/index.html). Commit, push, merge, release, deployment, credential changes and destructive operations retain their separate authorization requirements.

## Inspection

The initial checkout contained only `.git`, with no commits on `master`, no configured remote, no project instructions on disk and no code or package manifests. Codebase Memory had no project entry and there was no local Graphify graph; the directory listing confirmed the baseline. A separate existing Digvation Design System checkout exposes semantic variables and React components. Its README names stable 1.0.0 while its local manifest declares 2.0.0 with restricted registry access. This prototype uses the token contract with self-contained native controls. Confirm a reproducible, redistributable production package version before adoption.

| Tool/environment | Observed |
| --- | --- |
| Windows | x64, version 26H2, build 26300.9711 |
| Git | 2.46.0.windows.1 |
| Node / npm / pnpm | 24.19.0 / 11.17.0 / 11.21.0 |
| MSVC / WebView2 | Visual Studio 2022 Build Tools discovered via VC component query. WebView2 installation directories found. Compiler and SDK smoke build is pending. |
| Rust / Cargo | Commands absent from PATH, and no Rust compiler found at the usual user Cargo path |
| QPDF / Tesseract / CMake | Absent from PATH |
| Browser verification | Playwright browser tooling available |

The first M0 readiness check found MSVC x64 14.43.34808, Windows SDK headers 10.0.22621.0, a local WebView2 installation and Node 24.19.0. Rust, Cargo and Rustup were absent from PATH, and the standard user Cargo path had no Rust compiler.

## M0 validation evidence · 2026-12-13

The official Rustup download passed its published checksum check. Rust 1.100.1 and Cargo were provisioned in temporary storage without a PATH change. The [worker probe](validation/worker-isolation/run.ps1) built in release mode with the locked dependencies and offline Cargo on Windows x64 with MSVC. It uses one executable for both roles and generates only synthetic inputs.

| Check | Observed result |
| --- | --- |
| Native process and brokered input | The child reported an AppContainer token and read the expected bytes through an inherited read-only handle. |
| Unrelated file with ordinary inherited ACL | The broker opened it and the worker received Windows access denied. |
| Local TCP | The broker connected before and after the worker attempt. The worker timed out after 750 ms and the listening socket had no accepted worker connection. Outbound egress on a separate host remains unverified. |
| Child process and worker deadline | The job rejected a child with Windows error 1816. A second worker acknowledged the probe and exited after the broker enforced its one-second deadline. The disposable profile was removed. |
| Unrelated file with an `ALL APPLICATION PACKAGES` read ACE | **Failed SEC-01.** The worker opened this synthetic file directly, outside the brokered handle. The probe exited 1. No real documents were used. |

Reproduce on Windows x64 after running `cargo fetch --locked --manifest-path validation/worker-isolation/Cargo.toml` with the pinned toolchain. Execute `validation/worker-isolation/run.ps1` from PowerShell. It uses temporary build files and registers and removes a uniquely named Windows AppContainer profile.

Standard AppContainer was rejected at this gate. The subsequent LPAC probe below supersedes the launch configuration and test command behavior described above.

### LPAC remediation

**Environment.** Windows 11 Home x64 26H2 build 26300.9711, MSVC x64 14.43.34808, Windows SDK headers 10.0.22621.0, Rust 1.100.1 and locked `windows-sys` 0.61.2. The test binaries built offline. The broker and worker ran non-elevated. The outbound receiver ran on a separate Ubuntu WSL2 guest on the local virtual link. The test used generated files, disposable profiles and a temporary executable copy.

| Check | Observed result |
| --- | --- |
| Effective worker context and image access | The broker set Microsoft's All Application Packages opt-out attribute. Before resume it verified the child token was non-elevated, had the exact package SID and zero capabilities. Windows returned error 87 for the direct LPAC token flag query. The package SID could launch its explicitly granted image, while the AAP fixture was denied. The probe uses Windows system runtime libraries. PDF, OCR and font dependencies have yet to run under these permissions. |
| Brokered document read | The worker read the expected synthetic bytes through a read-only input handle. |
| Unauthorized direct read | The broker opened the fixture with an ordinary inherited ACL. The worker was denied. |
| `ALL APPLICATION PACKAGES` | The broker opened the unrelated file. The LPAC worker was denied, closing the specific gap observed under standard AppContainer. |
| `ALL RESTRICTED APPLICATION PACKAGES` | **FAIL.** The LPAC worker opened the unrelated file directly. The final suite exited 1. |
| Unauthorized writes | The worker was denied write access to an unrelated existing fixture and denied creation of a new file alongside it. Both operations were denied in the ordinary and AAP fixture runs. |
| Inherited handles | The authorized input and output handles were allowlisted. Before resume, the broker could verify that an extra inheritable file handle was absent from the worker. |
| Process creation and memory | The unrestricted broker could start the control child and commit the control allocation. The job rejected a worker child with error 1816 and rejected commitment above its 128 MiB probe ceiling. |
| Loopback TCP | Broker controls connected before and after. The worker's Winsock initialization returned 10107, and the loopback listener received no worker connection. |
| Outbound TCP | The WSL2 receiver accepted exactly two marked broker controls and zero worker connections. The worker reported Winsock error 10107 before attempting the connect. This exercises TCP connectivity over the virtual link under this configuration. Packet capture, UDP, DNS and other Windows networking APIs remain untested. |
| Timeout, termination and cleanup | The stalled worker acknowledged its startup, hit the configured two-second deadline, and exited with the broker's termination code. The disposable profile was removed. Kill-on-job-close is configured. A forced broker crash has yet to be tested. |
| Concurrent workers | Two separate profile workers overlapped for 1,813 ms, read their brokered input and were denied access to each other's synthetic executable files. Both jobs ended and both profiles were removed. |

The additional `CreateRestrictedToken` trial specified the package SID as a restricting SID. On this build the API returned error 87 before launch under the non-elevated broker. This rules out the tested configuration. Other restricted-token designs have not been validated. See the [isolation alternatives](ARCHITECTURE.md#isolation-alternatives).

Use the pinned Rust toolchain and run these commands in a non-elevated Windows PowerShell session from the repository root. Dependency fetching is a development step. The probe builds offline after the cache is populated.

```powershell
cargo fetch --locked --manifest-path validation/worker-isolation/Cargo.toml
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File validation/worker-isolation/run.ps1
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File validation/worker-isolation/run.ps1 -RestrictBaseToken
```

For the outbound case, run the [TCP receiver](validation/worker-isolation/egress-peer.py) first on an isolated, controlled peer with a reachable non-loopback address. Use the receiver's reported port. A valid receiver run exits zero after printing two broker controls and no worker connection. The Windows suite still exits nonzero on the separate ARAP access failure.

```text
python3 egress-peer.py <peer-interface-ipv4>
```

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File validation/worker-isolation/run.ps1 -EgressPeer "<peer-ip>:<reported-port>"
```

**Gate decision.** LPAC alone cannot meet SEC-01. A replacement must deny both shared ACL cases and pass the full isolation matrix with production runtime dependencies. The [Microsoft launch guidance](https://learn.microsoft.com/en-us/windows/win32/secauthz/implementing-an-appcontainer) documents the LPAC creation policy used in the probe.

### Candidate validation

| Candidate | Investigation boundary | Actual evidence and limits |
| --- | --- | --- |
| Chromium Windows sandbox | Ended at the documented native build prerequisites. The workspace drive had about 5 GiB free at intake, a second local drive showed 26.5 GiB, and the host has VS 2022 Build Tools and SDK headers 10.0.22621.0. The documented upstream build requires more free space, Visual Studio 2026 and a newer SDK. | Reviewed supported Windows deployment, native linkage, licensing and maintenance implications. No Chromium sandbox library was built, loaded or tested. This is a host feasibility limit. [Build instructions](https://chromium.googlesource.com/chromium/src/+/main/docs/windows_build_instructions.md) |
| PDFium and QPDF WebAssembly | Ended after a synthetic render, extract and rewrite plus a permission-restricted Node compatibility check. | Offline Chromium loaded a generated one-page PDF, checked page geometry and extracted text, rendered nonblank pixels, rewrote the page in QPDF's virtual filesystem and reopened the output in PDFium. Text and rendered pixels matched. The harness intercepted all requests and observed zero unexpected URLs. This validates the fixture workflow only. |
| Restricted host compatibility | Node 24.19.0 launched with filesystem reads restricted to the fixture script and temporary package directory. The probe disabled `fetch`. | PDFium passed text and rendering. QPDF's Node adapter failed with `ERR_ACCESS_DENIED` when it requested `process.binding`. PDFium had 37 imports from `env` and `wasi_snapshot_preview1`. QPDF had 54 imports from an obfuscated namespace. Both outputs require a reviewed host import layer before production. |

The PDFium binary was 4,646,932 bytes (SHA-256 `5e4cd023c3dad4a895b3571ca573d3fc51bac6de48360d95283134385b954eaa`). The QPDF binary was 1,334,286 bytes (SHA-256 `abd933f4ccace4f732999381b21aec8b7e3726f18a5b167fafd57f88dd440876`). These are raw feasibility module sizes. Installed footprint, private bytes, concurrency, interruption, malformed-document resilience and QPDF parity for signatures, encryption and other page operations remain untested. The packages were installed in a temporary lab and are absent from the desktop application. The wrappers declare MIT and ISC respectively. Exact native license provenance and notices must cover the selected engine and linked dependencies before redistribution.

The historical Windows probe was moved to [validation/worker-isolation](validation/worker-isolation). Its package, binary, profile and environment variable names follow their purpose. The renamed target passed `cargo check --locked --offline`. The rejected AppContainer and LPAC profiles were not rerun. Retain their existing controls and run the same brokered access, ordinary/AAP/ARAP ACLs, write, handle, process, concurrent job, memory and termination checks on the next real boundary. Existing controlled egress evidence covers the prior LPAC TCP path only. The new candidate still needs controlled TCP, UDP and DNS denial tests with reachable broker controls.

### Desktop shell and reproducible validation

The first Windows WebView2 shell implemented React text drafts, independent tab state, editor focus, confirmed discard and a persisted theme preference. The later local draft storage work is recorded below. PDF import, general file management, PDF export and installer validation remain pending.

| Check | Actual result |
| --- | --- |
| React and TypeScript | Production web assets built. Two automated workspace tests passed. |
| Offline Chromium UI | Draft creation and switching, discard confirmation and Escape focus return, theme persistence, 512 px width without horizontal page overflow, and disabled PDF import passed. Zero uncaught JavaScript exceptions or unexpected requests. |
| Native Windows | Tauri x64 debug build passed with locked dependencies and offline Cargo. Windows UI Automation found `New draft` in WebView2 and invoked it. The labeled editor appeared. This was a local shell smoke test. |

Run from the repository root:

```powershell
npm.cmd --prefix app ci --ignore-scripts
npm.cmd --prefix app test
npm.cmd --prefix app run build
cargo fetch --locked --manifest-path src-tauri/Cargo.toml --target x86_64-pc-windows-msvc
cargo build --locked --offline --manifest-path src-tauri/Cargo.toml --target x86_64-pc-windows-msvc
```

For the combined offline Chromium UX and PDF fixture check, provide Playwright and a Chromium executable in the test environment. The runner fulfills requests from local files. The Node command reproduces the separate restricted-host compatibility check, including the known QPDF adapter failure.

```powershell
$wasmLab = Join-Path ([IO.Path]::GetTempPath()) 'digvation-wasm-lab'
npm.cmd --prefix $wasmLab install --ignore-scripts '@embedpdf/pdfium@2.15.1' '@neslinesli93/qpdf-wasm@0.3.0'
node validation/browser/verify.mjs "<Playwright package directory>" "<Chromium executable>" $wasmLab
$probeDir = (Resolve-Path validation/wasm).Path
node --permission "--allow-fs-read=$probeDir" "--allow-fs-read=$wasmLab" (Join-Path $probeDir 'verify.mjs') $wasmLab
```

### Standalone Windows PDF engine

The [engine crate](crates/pdf-engine) uses PDFium inside Wasmtime with no Rust-side QPDF dependency. The API accepts in-memory document input, supplies no file path to the guest, and exposes page counts, encrypted status, page size, text, character geometry, rendered previews and thumbnails. Its typed errors include busy, input/output limits, malformed documents, passwords, cancellation and deadlines. The desktop shell cannot invoke this crate. An authorized broker-to-worker transport is still required.

The upstream wrapper is an early 0.x release. It implements reading, rendering and page copying. It does not provide the approved QPDF rewrite suite, authoring, OCR, signature verification or permanent redaction. Its C shim and build recipe were reviewed at the source revision recorded in the published crate, `836d44e678d9980b7a94aca54be6de5719747814`. The recipe pins PDFium commit `91b9d569b34be4f38eed7b3c49b227356c3aadad` from Chromium branch 7881 and Emscripten 7.0.3, and disables V8 and XFA. The source archive and registry package carried byte-identical 4,076,414-byte modules with SHA-256 `c943fe06ed34cbb9f17e78608398f4dd7d0af0f4afd0fda7b0395d7068886314`. Upstream has a byte-comparison build workflow. This checkout has not independently rebuilt the native sources. [Crate metadata](https://docs.rs/crate/pdfium-wasm/0.3.0) · [Pinned upstream build](https://github.com/romnn/pdfium-wasm/blob/836d44e678d9980b7a94aca54be6de5719747814/scripts/build-pdfium.sh)

The wrapper is MIT or Apache-2.0. The embedded module has distinct PDFium and linked-dependency notices in the crate archive. A distribution must preserve those notices, the Wasmtime and Rust dependency notices, and release provenance, including the module digest. Release review should track PDFium patches separately from Wasmtime patches. The crate's default disk cache is disabled. Windows text and font compatibility across the supported corpus remains pending. [Wasmtime license](https://github.com/bytecodealliance/wasmtime/blob/v51.0.1/LICENSE)

| PDFium guest imports | Effective host implementation reviewed |
| --- | --- |
| `pdfium_host` fallback font size/read and page-copy writes | No fallback font is configured. Page-copy writing requires a bounded in-memory sink, and the engine wrapper exposes no copy operation. |
| `wasi_snapshot_preview1` descriptor close/read/seek/write | Close and read deny. Seek reports nonseekable or invalid. Writes to stdout/stderr stay in a private 16 KiB diagnostics buffer. No descriptors or diagnostics are passed through to the desktop UI. |
| `wasi_snapshot_preview1` clock and environment calls | Wall and monotonic clock values plus an empty environment. This linker uses no general WASI filesystem or networking implementation. |
| `env` directory listing and removal calls | All three imports return function unavailable. The binary imports no network or process creation function. |

The secure parser boundary remains incomplete at the process level. Keep the historical ACL, TCP, process and job evidence intact and retest them alongside controlled UDP and DNS denials on the actual candidate worker. Guest imports and per-store isolation cannot establish Windows process ACL or native-host egress denial. The present architecture does not substitute guest isolation for the approved OS boundary. [Isolation decision](ARCHITECTURE.md#current-isolation-decision)

Three tests passed in the unoptimized Windows x64 profile with Rust 1.100.1 and MSVC 14.43.34808. The suite took 112.91 seconds with cold Wasmtime compilations. Interactive startup and release performance require separate measurements. The tests confirmed 96 px thumbnails, higher-resolution previews, extracted text and glyph geometry, malformed input rejection, missing and wrong password denial, successful AES-256 opening, render bounds, a deliberately undersized memory limit, cancellation, deadline expiry and poisoning, two concurrent stores with separate document contents, rejection of a third live document and subsequent recovery. The module's import manifest matched all 13 reviewed names. A separate synthetic Wasm loop was interrupted while executing using Wasmtime epochs. These are component results on generated fixtures. The tests ran in a native test process without the planned broker and production worker containment.

An early optimized host test attempt stopped during dependency compilation after about ten minutes with a stale-manifest link setup. The completed optimized build and subsequent measurements are recorded below.

Reproduce the current Windows engine checks from the repository root with the pinned Rust toolchain:

```powershell
cargo fetch --locked --manifest-path crates/pdf-engine/Cargo.toml --target x86_64-pc-windows-msvc
$env:CARGO_INCREMENTAL = '0'
$env:CARGO_PROFILE_TEST_DEBUG = '0'
$env:RAYON_NUM_THREADS = '4'
cargo test --locked --offline --manifest-path crates/pdf-engine/Cargo.toml --target x86_64-pc-windows-msvc -- --test-threads=1
```

The encrypted test fixture is derived from the generated `validation/wasm/fixture.mjs` page. It was encrypted in the existing offline QPDF WebAssembly harness with AES-256 and the synthetic user and owner passwords `reader-secret` and `owner-secret`. Its SHA-256 is `05cef241e36f36e86575e4b207f4c64cfaad853620408d04e5e9d80bfe52eeed`. Tests use the checked-in fixture bytes and require no QPDF runtime.

### Independent workspace changes

The shell now finds literal case-insensitive text within a current draft and selects navigable matches in the editor. It supports Ctrl+F, Enter, Shift+Enter and Escape within the find controls. Three workspace unit tests, the TypeScript/Vite build and the offline Playwright workspace and PDF fixture workflows passed. The rebuilt x64 Tauri shell passed a native WebView2 smoke test. Windows UI Automation invoked draft creation and expanded Find in draft using the control's exposed pattern. The search field was present. Locate the debug executable at `src-tauri/target/x86_64-pc-windows-msvc/debug/digvation-pdf-studio.exe`. Native workspace persistence, PDF import and installer packaging are not enabled in this build.

**Delivery order.** Phase A follows the secure PDFium gate. Phase B extends the reader with persistent workspace and recovery. Phase C follows the applicable mutation, signature and redaction gates. Phase D validates and packages the Windows release. QPDF implementation remains independent of the PDFium read gate. Keep Chromium native work deferred until a separately justified build environment is available.

Approved Studio draft work on 2026-12-14 added session-local text selection and scroll restoration on tab switches and undo/redo. The existing workspace schema stores draft content and the active tab. The shell uses the supplied Digvation PNG from the selected source header, including the source dark-theme treatment. Seven JavaScript tests, the production asset build and the offline Chromium regression passed. The latter checked logo loading, edit selection on undo and redo, and both match selection and scroll position after switching tabs. Offline PDFium/QPDF fixture checks also passed. The locked, offline optimized Windows x64 release build completed in 69 seconds with the existing profile, SHA-256 `c2fbc49e295218b032ca54095d38c5f5331cf88f7e254d124ac3cb7c54ce39c6`. Windows UI Automation found the draft workspace, Digvation image label and disabled PDF import in WebView2. Full rich-text authoring and installer validation remain pending. SEC-01 continues to gate production import.

### Production reference UI

The old React entry point rendered Studio directly. Tauri correctly embedded the Vite output in `app/dist`, which contained that development shell and had no production components derived from `source/design`. The corrected entry point opens Home, uses the supplied Digvation logo and shares visual tokens, tool icons, navigation, cards and workflow layout between Home, All Tools, Studio, Merge, Compress, Conversion, OCR, Activity and Results. Studio continues to use the existing rich-text model and SQLite workspace. All 92 approved capabilities retain their existing status.

The offline visual runner renders the supplied HTML and the production bundle at 1440 × 900. It selects references by their content because several supplied filenames describe a different screen. During comparison, the first pass revealed dropped reference stylesheet rules and a horizontally overflowing catalog. Corrected the stylesheet reuse and tightened the Studio tab strip and toolbar. The final browser run captured and inspected ten views under [production browser evidence](validation/browser/evidence/production). The [Home](validation/browser/evidence/production/home-comparison.png), [Studio](validation/browser/evidence/production/studio-comparison.png), [Merge](validation/browser/evidence/production/merge-comparison.png), and [dark All Tools](validation/browser/evidence/production/dark-comparison.png) comparisons illustrate the layout and state differences. Nine JavaScript tests, the TypeScript/Vite build, and the offline Playwright rich-text and PDFium/QPDF fixture suites passed.

The reference screenshots show sample documents and completed jobs. The live workflow screens show unavailable file controls, the Activity and Results screens show empty states, and Home shows only real drafts. Studio uses live text selection and an unpaginated authored canvas. Page thumbnails, zoom and fit, image/table content, and PDF export remain pending. Workflows and Settings still require separate visual approval. SEC-01 remains open and production PDF import stays disabled.

The locked offline Windows x64 release build passed in 64 seconds. The optimized executable is `D:\DigvationStudioVisual\x86_64-pc-windows-msvc\release\digvation-pdf-studio.exe` (10,711,552 bytes, SHA-256 `fb6b0c77728b0a465b91c39d4449926c4b66a63490c55e6439e1999fcc75b197`). The previous executable was running, so the build used a separate artifact directory and left the running application alone. All six optimized native tests passed. On Windows 26H2 build 26300.9711 and WebView2 159.0.4402.55, the runner verified the bundled JS and CSS byte for byte and created, formatted, and discarded its own synthetic draft. The native client initially measured 1440 × 844. Native screenshot comparisons used a controlled 1440 × 900 viewport. The native build shows platform scrollbar styling, native text selection, and the real draft list. Installer build, installation, and uninstall validation remain pending.

| Workspace | Native reference comparison |
| --- | --- |
| Home | [Home](validation/browser/evidence/native/home-comparison.png) |
| Catalog | [All Tools](validation/browser/evidence/native/tools-comparison.png), [dark All Tools](validation/browser/evidence/native/dark-comparison.png) |
| Authoring | [Studio](validation/browser/evidence/native/studio-comparison.png) |
| Standalone tools | [Merge](validation/browser/evidence/native/merge-comparison.png), [Compress](validation/browser/evidence/native/compress-comparison.png), [PDF to Word](validation/browser/evidence/native/word-comparison.png), [OCR](validation/browser/evidence/native/ocr-comparison.png) |
| Processing | [Activity](validation/browser/evidence/native/activity-comparison.png), [Results](validation/browser/evidence/native/results-comparison.png) |

Reproduce from the repository root with the locked Windows toolchain and local Playwright package and Chromium executable:

```powershell
npm.cmd --prefix app test
npm.cmd --prefix app run build
$env:CARGO_PROFILE_RELEASE_OPT_LEVEL = '1'
$env:CARGO_PROFILE_RELEASE_DEBUG = '0'
$env:CARGO_INCREMENTAL = '0'
cargo build --release --locked --offline --manifest-path src-tauri/Cargo.toml --target x86_64-pc-windows-msvc -j 3
cargo test --release --locked --offline --manifest-path src-tauri/Cargo.toml --target x86_64-pc-windows-msvc -j 3
node validation/browser/production-shell.mjs $playwrightPackage $chromiumExecutable validation/browser/evidence/production
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File validation/browser/native-shell.ps1 -Executable $releaseExe -Playwright $playwrightPackage -Chromium $chromiumExecutable -Output validation/browser/evidence/native
```

### Digvation production design system

[DESIGN.md](DESIGN.md) maps the original source files by their rendered content and defines brand, type, spacing, density, surfaces, icons, interaction and feature patterns. [DS-01–DS-11](ACCEPTANCE_CRITERIA.md#production-design-acceptance) define the review gates. The production frontend uses one 92-entry registry for discovery and routes, a shared token stylesheet and reusable button, filter, icon tile and empty-state components. It preserves every approved matrix status and the current Studio and SQLite integration.

The live Home uses the primary style for Create PDF while Open PDF is gated. Dark primary fills and link colors use separate tokens for contrast. At the minimum width the catalog's existing category selector handles filtering so the first tool row fits. Native capture masks existing draft titles if visible, and the fixture is synthetic.

| Evidence | Observed result |
| --- | --- |
| DS-01, DS-03 | All 11 frontend tests passed, including ten source-logo comparisons and all 92 ID, name and status checks. |
| DS-02, DS-06, DS-07 | Playwright exercised Ctrl+K, visible search focus, feature discovery, real draft creation and formatting, and cleanup. Tested primary controls passed 4.5:1. The declared 2 CSS px focus ring measured 2 CSS px in Chromium and 1.6 CSS px in native WebView2 on this display. |
| DS-04, DS-05, DS-08 | Browser and native runs each captured 20 actual states, ten matching source comparisons and two minimum-window views within the actual-state count. See [browser evidence](validation/browser/evidence/design-browser) and [native evidence](validation/browser/evidence/design-native). No dark source exists for the individual operation and Studio views, so those were reviewed against the approved dark catalog and the corresponding light layout. |
| DS-09 | Live screenshots show real draft and empty or disabled workflow states. Processing, result success and operation failures await their respective engines. Browser rich-text and offline PDFium/QPDF fixture suites passed separately. |
| DS-10 | Locked optimized Windows x64 build passed. The [executable](D:/DigvationDesignBuild/x86_64-pc-windows-msvc/release/digvation-pdf-studio.exe) is 10,714,624 bytes, SHA-256 `a59e26b43539694709af21b267428616d65f52c34b835a58f6a152c22091ce26`. All six native Rust tests passed. WebView2 verified script, stylesheet and logo bytes. |
| DS-11 | Every current screenshot passed against the reviewed browser captures. The previous Home snapshot failed the regression check with 0.96% changed pixels against a 0.5% budget. Differences of at most 16 RGB levels per pixel are ignored. Review this baseline alongside the supplied source and use the same rendering stack for comparison. |

Run the previous production build commands, then use the comparison runner from the repository root. Keep the new outputs separate from the reviewed captures.

```powershell
node validation/browser/production-shell.mjs $playwrightPackage $chromiumExecutable $newEvidence validation/browser/evidence/design-browser
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File validation/browser/native-shell.ps1 -Executable $releaseExe -Playwright $playwrightPackage -Chromium $chromiumExecutable -Output $nativeEvidence
```

The production screenshots remain under Product Owner review. Workflows and Settings await their existing visual approvals. Favorites, recent tool actions and processing records have a registry contract and await their respective product UI and implementations. SEC-01 stays open and production import remains disabled. The installer is still pending.

### Structured Studio authoring

Studio now edits draft paragraphs directly on the document canvas. The selected Text properties layout exposes font family and size, bold, italic, underline, strikethrough, text and background colors, inline format painting, alignment, and line, paragraph and letter spacing. The document reflows within the scrollable canvas. The editor stores authored HTTPS link destinations as inert spans with explicit Add and Remove actions. It refuses non-HTTPS URLs and addresses containing credentials, and the format painter neither copies nor removes link destinations. The existing offline SQLite workspace stores supported formatting and the most recently saved caret, selection and scroll position. Legacy plain-text drafts open in the rich editor. Undo and redo history stays in the running session.

Nine JavaScript tests and the production asset build passed. The offline Chromium suite exercised exact selection formatting, undo/redo, paragraph styles, format painting, inert link addition and removal, case-insensitive find, multi-draft selection/scroll recovery and themes. It also reran the PDFium/QPDF fixture workflow. Six optimized Windows native tests passed, including reopening a formatted snapshot with its link and editor position, rejecting invalid values, and recovering the acknowledged rich draft after a subprocess exited with a later transaction uncommitted. Historical All Tools snapshot checks passed at 1440, 1024 and 512 px. Compared the real [light](validation/browser/evidence/studio-authoring-light.png) and [dark](validation/browser/evidence/studio-authoring-dark.png) Studio captures with the [selected source reference](design-concepts/source-studio-reference.png). The implemented canvas and formatting rails use the supplied Digvation logo and source colors. The current application has no page rail, object tools or save-to-PDF control. Those controls require working page, object and export functionality.

This is an implemented subset of PT-003, PT-007, PT-051 and PT-088. AC-004 paginated reflow, glyph positioning and searchable PDF export remain open. The editor limits authored text to 32,768 UTF-16 code units and structured content to 144 KiB per draft. It accepts plain-text paste only. Image/table authoring, drawing, internal page links, page management, validated PDF export and full installer checks remain pending. PDF import remains disabled under SEC-01. Workflows and Settings remain under their separate visual gate.

The locked offline Windows x64 release build completed in 68 seconds, producing `digvation-pdf-studio.exe` at 10,702,336 bytes with SHA-256 `6197133131b323367df816b40c8dd095790a6d852206bb6d727c51d7948c94e5`. Windows UI Automation verified that the optimized WebView2 workspace loaded, exposed the supplied Digvation image, and kept Open PDF disabled. The native launch check did not modify drafts. The 92 capability statuses match their corresponding screen-coverage entries.

Reproduce the frontend checks and screenshots from the repository root:

```powershell
npm.cmd --prefix app test
npm.cmd --prefix app run build
$env:DIGVATION_STUDIO_SCREENSHOTS = 'validation/browser/evidence'
node validation/browser/verify.mjs "<Playwright package directory>" "<Chromium executable>" "<existing Wasm fixture lab>"
$env:CARGO_PROFILE_RELEASE_OPT_LEVEL = '1'
$env:CARGO_INCREMENTAL = '0'
cargo test --release --locked --offline --manifest-path src-tauri/Cargo.toml --target x86_64-pc-windows-msvc
cargo build --release --locked --offline --manifest-path src-tauri/Cargo.toml --target x86_64-pc-windows-msvc
```

### Optimized engine, broker and draft evidence

On Windows x64 with Rust 1.100.1 and cached locked dependencies, the optimized standalone engine passed all three suites in 6.03 seconds. That run measured 2.475 seconds to engine readiness. A separate optimized benchmark measured 3.952 seconds for cold initialization and 70.4 ms from opening a synthetic 300-page, 52,478,698-byte padded text PDF to rendering its first 927 × 1200 page after initialization. Thirty warm renders measured 21.4 ms median and 26.5 ms p95. Across 91 process samples the peak private memory was 227,844,096 bytes and peak working set was 203,128,832 bytes. A 67,108,865-byte input was rejected at the configured cap. These results leave the startup target and the real scan-heavy and production-worker performance gates open.

Four broker tests passed, covering a single-use session grant across an OS pipe, source preservation, cross-session grant rejection, header and size validation, and truncated or tampered frames. The native restricted launcher, trusted picker handoff and worker channel authorization remain open. SEC-01 remains blocked and the desktop PDF importer is disabled.

Seven JavaScript tests, the production TypeScript/Vite build and the offline Chromium draft regression including keyboard undo and redo passed. Five Windows native tests passed, including local IPC caller checks, revision conflicts, unrelated SQLite file preservation and recovery of committed state after a subprocess exited during a subsequent uncommitted write. The draft editor supports autosave and per-draft undo and redo. Optimized x64 desktop compilation produced a development executable of 10,386,432 bytes, SHA-256 `5fcd3ae30e2d62efd03d1a05b8f6ed8da6485a56694e911b68ce99194cce72b0`. Windows UI Automation found the **New draft** control and **Drafts saved on this device** status in the optimized WebView2 build after the local workspace IPC load. This smoke check left the existing draft content untouched. Full native edit-and-restart acceptance, a complete release notice bundle, a production installer, offline installation and uninstall validation remain outstanding.

```powershell
$env:CARGO_PROFILE_RELEASE_OPT_LEVEL = '1'
$env:CARGO_INCREMENTAL = '0'
$env:RAYON_NUM_THREADS = '4'
cargo test --release --locked --offline --manifest-path crates/pdf-engine/Cargo.toml --target x86_64-pc-windows-msvc -- --test-threads=1
cargo build --release --locked --offline --manifest-path crates/pdf-engine/Cargo.toml --target x86_64-pc-windows-msvc --example measure
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File validation/measure-engine.ps1 -Executable crates/pdf-engine/target/x86_64-pc-windows-msvc/release/examples/measure.exe
cargo test --locked --offline --manifest-path crates/document-broker/Cargo.toml --target x86_64-pc-windows-msvc
npm.cmd --prefix app test
npm.cmd --prefix app run build
cargo test --locked --offline --manifest-path src-tauri/Cargo.toml --target x86_64-pc-windows-msvc
cargo build --release --locked --offline --manifest-path src-tauri/Cargo.toml --target x86_64-pc-windows-msvc
```

## Proposed Release 1 sequence

This sequence is pending approval with the [editor-first scope](RELEASE_1_SCOPE.md). The earlier milestones and parity schedules below are historical planning baselines. Re-estimate after the restricted-worker proof, paginated layout/export evidence and the Word packaging feasibility check. The release sequence assumes the existing Rust/Tauri architecture, PDFium/Wasmtime, one Windows application and offline execution.

| Order | Work and dependencies | Exit evidence |
| --- | --- | --- |
| 1 | In parallel, pursue the [bounded SEC-01 decision](RELEASE_1_SCOPE.md#sec-01-decision-proposal) and continue independently authorized local Studio work. Extend the existing draft model and recovery evidence with generated authored content, deterministic pagination and shared preview/export geometry. | Effective Windows deny tests on the pinned worker. Separately demonstrate paginated draft edit/reopen, caret and format painter behavior, glyph positioning and fixture-only output verification. Keep production import disabled. |
| 2 | After SEC-01, connect trusted picker/drop, single-use broker grants and the restricted PDFium/Wasmtime reader. Implement tabs, virtualized pages, thumbnails, search and selection, outline navigation, recents and password retry. QPDF remains independent of reader integration. | AC-001/011/014, original digests, stale/relinked source handling, forbidden IPC rejection and PERF-01–03 in the actual app. Resolve the 64 MiB candidate input limit against the approved scan fixture before claiming coverage. |
| 3 | Establish publication and revision preflight before exposing writes. Build structured Studio editing and authorized reconstruction, annotations, links, AcroForms, page transforms and contextual numbering/watermarking against shared project, page and revision identities. | Verified export, two-reader annotation/form checks, edit/undo/redo/restart and remapping checks. AC-003/009 and SEC-02 cover aliases, signed/indeterminate sources, independent verification, cancellation and fault recovery. |
| 4 | Deliver offline OCR and search layers with confidence review. Validate the core end-to-end journey and navigation in both themes after visual approval. Keep job feedback and recovery in the shared local workflow. | AC-007 and PERF-04, plus the core fixture journey and browser/native visual and accessibility review. Close core workflow failures before implementing secondary utilities. |
| 5 | Finish secondary Merge, Split, Compress, Word, image and Protect profiles with the shared workers, staging and result UI. Add scoped Studio enhancements and processing reports as their acceptance paths are ready. | Individual valid/invalid/cancel/fault cases, independent reader results, published support limits, Word fidelity and redistributable offline footprint. Escalate a secondary profile failure as a scope decision. |
| 6 | Validate the signed-off scope in an offline Windows installer. Measure the shipped build and fix regressions before requesting release authorization. | Approved corpus and resource gates, clean Windows 11 x64 with and without WebView2, upgrade/recovery/uninstall, native accessibility, SBOM/notices, installer size and checksum evidence. |

At intake, core editor work, the security proof and shared components they require take precedence. Defer implementation of the backlog during Release 1. Software or credential provisioning, public packaging/signing and release actions retain their established authorization boundaries.

### Scope refinement baseline checks

The matrix check matched 92 unique identifiers, names and implementation statuses across the matrix, crosswalk and runtime registry. It verified the proposed tier totals, exact twelve-entry catalog and local document links. The existing frontend suite passed all 11 tests, including autosave retries and conflict preservation and the exact logo-byte comparison against all ten supplied HTML references. The TypeScript/Vite production build passed. The unchanged offline browser harness passed rich text, formatting, undo/redo, find, tabs, viewport and theme checks, plus the separate PDFium/QPDF memory-fixture round trip. Run these via the commands in [Structured Studio authoring](#structured-studio-authoring) and [Desktop shell and reproducible validation](#desktop-shell-and-reproducible-validation).

The production Chromium walkthrough passed and captured source comparisons at 1440 × 900, dark variants and the 512 × 420 minimum-window check. Review confirmed the existing logo, heading hierarchy, card geometry and icon colors. Home uses a disabled Open PDF action and emphasizes Create PDF, with actual empty recents in the test workspace. The current Studio canvas uses real formatted draft text and the properties rail. The source's page previews, document objects and active PDF save represent future capabilities. The dark catalog uses the broader baseline navigation. The proposed navigation and contextual controls remained at the approval stage. The new run exercised the existing browser bundle and fixture components. It provided no new native, SEC-01 or installer evidence.

## Historical sequence and exit gates

| Milestone | Implementation | Exit evidence |
| --- | --- | --- |
| M0 · Feasibility | Provision pinned stable Rust/MSVC and Windows SDK. Build pinned native dependencies in a reproducible release profile. Prove worker launch with denied filesystem/network access, cross-library round trips, save fault boundaries, PDFium flags, installer prerequisite behavior, editable text pagination and sanitized PDF export on synthetic fixtures. | Native build manifests and licenses, isolated parser deny tests, package-size breakdown, one valid render/rewrite round trip, layout and redaction spike results. Establish limits and adjust goals with explicit approval if infeasible. |
| M1 · Reader and workspace | Read-only shell, typed IPC, picker/drop, tabs, virtualized rendering, text search, outline/thumbnails, zoom, provenance, recents/recovery, and password prompt and retry for supported encrypted inputs. | AC-001/011/014 and the source-integrity portion of AC-003. Reader PERF/SEC/UX cases, interrupted recovery and typed errors. |
| M2 · Review, organize and convert | Transactional derivative save with signature presence/preflight, annotations and forms, page transforms and numbering, batch queue, compatibility and metadata, compression and image/text exports. | AC-003 publication and save fault cases, AC-005/006/010/015/016 and AC-009 warning behavior. Golden rendered outputs and randomized page identity checks. |
| M3 · Authoring | Versioned project format, rich text and flow layout, editable objects, alignment/snapping, groups, tables, images and clipboard. Match text cursor and PDF geometry from a single layout model. | AC-004/010/017, interaction coverage, project reopen and PDF typography regressions. |
| M4 · OCR and analysis | Bundled language data, OCR worker and progress, searchable PDF, confidence review, reading order and table/CSV support. | AC-007, PERF-04, clean/mixed language reports and encrypted/scaled/rotated page cases. |
| M5 · Integrity release gates | Offline signature trust model, verified raster redaction export, strongest adversarial fixtures, parser isolation and final recovery drills. | AC-008/009/016, SEC-01–03 and documented format limits. |
| M6 · Candidate and packaging | Offline installer, reproducibility/license/security review, clean VM and usability runs. Request authorization separately for signing credentials, distribution or deployment. | AC-002/012/013, all supported matrix rows, SBOM, test artifacts and approved release scope. |

Planning estimate for one experienced implementation lead with focused QA support is 32–46 engineering weeks, pending M0. Estimate allowances in weeks are M0 3–4, M1 4–5, M2 6–8, M3 7–10, M4 4–6, M5 5–8 and M6 3–5. Milestones are ordered by dependency and fixture evidence. Redaction and signature interpretations must be designed in M0 even though their production features ship later. Keep feature flags internal until their quality gates pass.

## Previously approved PDF Tools sequence

On 2026-12-14 the Product Owner approved the [92-capability scope](PDF_TOOLS.md) and [extended acceptance](ACCEPTANCE_CRITERIA.md#approved-parity-acceptance), with the selected visuals as the baseline. Workflows and Settings still require [separate visual approval](FEATURE_RECONCILIATION.md#selected-design-and-screen-coverage). This earlier sequence records the dependency order for the larger scope. The editor-first proposal above establishes the recommended Release 1 priority and places batch work in the backlog for review.

| Order | Work | Entry and exit evidence |
| --- | --- | --- |
| 1 | Secure PDF import and rendering | Effective SEC-01 isolation and authorized broker launch before production import. Retain the PDFium read path without a QPDF dependency. |
| 2 | Shared processing infrastructure | Approve the operation contract. Verify authorization, bounded input/output, cancellation, fault recovery, safe staging and source identity. |
| 3 | Page organization and structural operations | Approve a constrained rewrite provider. Verify page identity, geometry, document integrity and atomic publication. |
| 4 | Image conversion and optimization | Validate constrained codecs, quality and size reporting, decompression limits and preservation of applicable metadata. |
| 5 | Editing, authoring, forms and annotations | Extend the approved typography, object selection, paragraph reflow and layout model. Validate form and annotation round trips and revision warnings. |
| 6 | OCR and document extraction | Validate Indonesian and English offline corpora, searchable output, reading order, table accuracy and confidence reporting. |
| 7 | Office conversion and PDF/A | Agree on Office fidelity profiles and redistribution, then validate editable outputs and independently verify conformance claims. |
| 8 | Security, integrity and digital signatures | Confirm proposed certificate-signing profiles. Validate password authorization, offline trust states, sanitization and permanent redaction. |
| 9 | Batch processing and workflow automation | Compose validated operations and test reusable presets, scheduling caps, cancellation, fault recovery and reports. |
| 10 | Performance, regression and Windows installer | Validate supported capabilities, offline upgrades and uninstall, accessibility, security, provenance and license notices on the supported Windows matrix. |

The [earlier All Tools prototype](prototype/tools.html) and its checks are historical evidence. Its sample documents, destination and queue states are review fixtures. The 86-entry matrix also tracks five shell or packaging capabilities that are outside the tool-card catalog. The offline Chromium review passed at 1440, 1024 and 512 px, checking matrix/card consistency, search, favorites, recent tools, keyboard open and Escape focus return, example configuration and destination, progress/cancel/error/completion layouts, dark theme and the link back to the existing Studio design. No uncaught page errors or non-file requests were observed. These are prototype interaction results.

```powershell
node validation/browser/tools-review.mjs "<Playwright package directory>" "<Chromium executable>"
```

## Previously approved reference parity sequence

The [capability crosswalk](FEATURE_RECONCILIATION.md) supplies the dependency, security and acceptance mapping for all 92 entries. Incorporate the following checkpoints into the existing delivery sequence, subject to their security, dependency and visual gates.

| Order | Proposed integration checkpoint | Evidence required |
| --- | --- | --- |
| 1 | Preserve the production import gate. Validate the native worker boundary and the authorized PDFium/Wasmtime read path. | SEC-01 process/ACL/network regression and reader coverage. Keep QPDF independent. |
| 2 | Extend the common tool registry, staging, preview policy and result contracts. Extend independent approved authoring and draft state work in the same application. | Payload and resource limits, cancellation, crash recovery, source identity and native accessibility. |
| 3 | Use the shared path for organization, compression, repair, image conversion and verification. Add contextual Studio entry points. | Stable page identities, component interop, production result tests and artifact integrity. |
| 4 | Deliver typography and authored object editing, then authorized reconstructed derivatives, links, markup, templates and forms. | AC-004/005/017/019–024 as applicable, editable derivative provenance and selected-screen review. |
| 5 | Combine offline OCR, structure and confidence review, then implement scanned and born-digital Office output profiles and independent PDF/A. | AC-007/018/024, published equivalence limits, redistribution and installer footprint. |
| 6 | Validate signature mark placement, certificate signing/verification and permanent redaction. | Explicit user authority, key isolation, verified output and original preservation. |
| 7 | Compose validated tools in Workflows and Activity. Consider optional provider modules only after core acceptance. | Durable job recovery and no-provider AC-013. Independent approval for connected transports. |
| 8 | Validate the selected visual system, performance, clean offline packaging and installation. | Light/dark and native accessibility, dependency notices, installer/upgrade/uninstall and the approved security gates. |

During reconciliation, the existing seven React workspace tests and TypeScript/Vite production asset build passed. The offline Playwright shell and WebAssembly fixture checks passed. Both historical design runners passed after explicitly scoping their matrix checks to the 86 entries represented by those snapshots. All 86 existing rows matched their pre-reconciliation text, and all 92 crosswalk IDs, names and statuses matched the unified matrix. No new parity functionality or design status advanced to IMPLEMENTED or VALIDATED. The optimized executable and previous broker, engine and security evidence retain their recorded scope. Production import stays disabled, and installer validation remains pending.

## Validation strategy

| Test level | Scope and evidence |
| --- | --- |
| Rust unit | Coordinate conversion and rotation, page permutations, queue cancellation, revision invariants, safe path/identity handling, layout boundaries and typed errors |
| Engine integration | Pinned PDFium/QPDF/Tesseract round trips, mixed text/image PDF, encrypted pages, AcroForms, signatures, corrupted inputs, safe temp/storage faults, redaction object checks |
| Frontend components | Tabs, keyboard routing, menu/dialog semantics, focus restoration, screen-reader status, command and capability states |
| End-to-end | Real installed app with local fixtures, picker/drop, search, annotate, authorize derivative, reorder, OCR, redact, relaunch and compare; supplement WebView smoke with native installer and picker automation |
| Compatibility and rendering | Profile fixture manifests, per-page rotation/boxes/text snapshots, reference images with thresholds, independent renderer checks for hard security cases |
| Fuzz and security | Coverage-guided broker message, native document adapter and writer fuzzing with synthetic seeds, guarded corpora, regression retention and crash quarantine |
| Benchmarks | Release-profile p95 and memory snapshots over varied page counts, resolutions, tab counts, language packs and batch sizes on reference Windows hardware |
| File integrity | Source and output hashes, cross-engine parsing, partial-write injection, destination alias/race tests, no-network assertions and journal/revision checks |
| Installer | Fresh user, upgrade, repair/reinstall and uninstall on clean Windows VMs. Block network and test with/without WebView2; preserve workspace on upgrade and exercise uninstall data disposition. |

Keep fixture datasets synthetic or legitimately redistributable, with explicit licenses. Large legitimate benchmark files can remain outside Git with a manifest and reproducible acquisition procedure. Capture release evidence against [acceptance criteria](ACCEPTANCE_CRITERIA.md).

## Prototype review

The [selected visual references and coverage matrix](FEATURE_RECONCILIATION.md#selected-design-and-screen-coverage) govern this review. The earlier [prototype](prototype/review/index.html), [review report](DESIGN_REVIEW.md) and checks below document previous design work. The approved feasibility and independent engineering work continue under their existing gates.

Open [prototype/index.html](prototype/index.html) in a desktop browser. It runs locally without a server or dependencies. Use a synthetic architectural report to review navigation and layout, then exercise comment placement, page rotation, OCR progress/cancel, redaction preflight and the signed sample’s revision preflight. The sample workspace deliberately keeps edits in memory and never opens or writes real PDFs. Its intended audience is the scope and design approver.

Playwright verified the prototype at 1440, 1024 and 720 pixels wide. The pass exercised navigation, tab restore, undo/redo, keyboard commands, comments, search, both themes, empty and unsupported-file states, signature and redaction preflight, and OCR progress and cancellation. It loaded through a loopback-only server for browser automation, then completed the interactions with the browser offline. No console errors or external requests were observed. Engine and installer validation starts after approval.

The editor comparison drew on PDF Guru's published text and annotation workflows. In Digvation, use **Markup** on the imported samples to place a text box, highlight an area or draw a rectangle. Use **Open** to select **Atrium briefing.digvation**, then **Edit text** to change the sample's heading and paragraph and see them reflow. Imported content retains its original text and the markup appears separately. [PDF Guru annotation tools](https://pdfguru.com/annotate-pdf) · [PDF Guru text editing guide](https://pdfguru.com/blog/how-to-edit-text-in-pdf)

A focused offline Playwright run verified text box placement and editing, pointer-drawn area highlights and rectangles, removal and undo/redo, authored heading and paragraph changes, preservation of imported text and isolation between tabs. The run captured zero JavaScript errors or external requests.

The pending design review used Graphify and CodeGraph on a temporary copy of the prototype. The graphs identified callers of tab selection and dialog functions. Review confirmed those paths in JavaScript and read HTML and CSS directly.

A follow-up Playwright run opened the prototype from disk in offline Chromium at widths of 1440, 1024 and 512 pixels. It checked keyboard focus after switching tabs, the acknowledgment required to record a signed sample revision, the redaction confirmation and focus return, OCR cancellation and completion, theme switching and visibility of the prototype label. It observed zero uncaught JavaScript errors and external requests. Native WebView2, screen readers and actual PDF operations remain pending.
