# Home and Studio implementation review

The source is [`source/raw/pdfstudio.figcraft`](../../../../source/raw/pdfstudio.figcraft), SHA-256 `6fb3e7767d092c08a84c69e3464b9d3f88cbb3c884a067e060e652d0460013c2`. FigCraft MCP exported same-size PNGs from a byte-identical working copy. The `approved` directory contains those exports. The `chromium` and `webview2` directories contain actual production captures, side-by-side comparisons, and `report.json`.

## Review artifacts

- Home comparisons in [Chromium](chromium/home-light-comparison.png) and [WebView2](webview2/home-light-comparison.png).
- Studio comparisons in [Chromium](chromium/studio-light-comparison.png), [WebView2](webview2/studio-light-comparison.png), and [minimum-size WebView2](webview2/studio-minimum-comparison.png).
- Machine-readable results in [Chromium](chromium/report.json) and [WebView2](webview2/report.json).

## Validation results

- The optimized Windows x64 build succeeded with Rust 1.100.1 and MSVC, with the locked dependency graph and existing `opt-level=1` release profile. The [executable](D:/DigvationApprovedBuild/x86_64-pc-windows-msvc/release/digvation-pdf-studio.exe) is 10,820,608 bytes with SHA-256 `62efe74dec6e73d0ca67d194e147fc9d97bb58317b694449eb0d0b3b837887aa`.
- All 11 frontend and six optimized Rust tests passed. The existing offline Playwright authoring regression passed, including formatting, the format painter, inert HTTPS links, find, tab state and scroll restoration. The separate PDFium and QPDF memory-fixture comparison passed.
- Playwright compared 10 production captures against FigCraft in Chromium 159 and 10 in native WebView2 reporting Edge 159 on Windows build 26300. Both recorded zero uncaught page errors and unexpected HTTP requests. The narrow tests checked that the current draft tab fits within the strip, the properties panel opens and closes, and the Pages dialog works. Native viewport dimensions were controlled over CDP.
- WebView2 verified the embedded JavaScript, CSS, and captured assets against `app/dist` byte for byte. Fixture draft text and inline formatting survived a native reload through the production SQLite path. Cleanup returned the workspace to its pre-test draft count.
- Native full-frame differences ranged from 3.6–8.7% for Home and 14.3–24.8% for Studio under the RGB metric below. Studio differences include real document data, masked unrelated tabs, scrollbar rendering, native select controls, and visible availability states.
- Vite reported a 538 kB minified application chunk. Installer creation, native assistive technology, and the SEC-01 isolation suite remain outside this implementation review.

| State | FigCraft frame | Viewport |
| --- | --- | --- |
| Home light and dark | 3015, 3187 | 1440 × 900 |
| Home compact | 3359 | 1120 × 900 |
| Studio Edit light and dark | 4840, 4874 | 1440 × 900 |
| Studio Edit compact | 5010 | 1024 × 768 |
| Studio Edit minimum | 11714 | 512 × 420 |
| Studio Read, Review and Organize | 4908, 7051, 9065 | 1440 × 900 |

The runner measures the proportion of pixels whose largest RGB channel difference exceeds 16. `chromeChanged` reports that measurement for the top and footer bands. Use the images and the reported deltas together. The browser and FigCraft rasterizers differ in font rendering. Real draft titles, body text and thumbnails replace the sample PDFs, authored objects and recents in the approved frames. A local text draft uses one continuous working page. Missing recent dates display a dash. Native captures mask pre-existing draft tabs outside the synthetic fixtures. The application keeps PDF import, publication, page mutation, and PDF annotation and form processing unavailable. Image, shape and table editing are also unavailable in the existing draft model. The synthetic WebAssembly fixture exercises PDFium and QPDF memory operations independently of SEC-01.

The native title bar uses Tauri window permissions for dragging, minimize, maximize or restore, and close on the main window. The existing workspace commands and file input gate retain their prior scope. [Tauri Window Customization](https://v2.tauri.app/learn/window-customization/)

Run from the repository root with the pinned Rust toolchain, MSVC, a local Playwright package and Chromium executable. The release profile below follows the existing optimized Windows build profile.

```powershell
npm.cmd --prefix app test
npm.cmd --prefix app run build
$env:CARGO_PROFILE_RELEASE_OPT_LEVEL = '1'
$env:CARGO_PROFILE_RELEASE_DEBUG = '0'
$env:CARGO_INCREMENTAL = '0'
cargo build --release --locked --offline --manifest-path src-tauri/Cargo.toml --target x86_64-pc-windows-msvc -j 3
cargo test --release --locked --offline --manifest-path src-tauri/Cargo.toml --target x86_64-pc-windows-msvc -j 3
node validation/browser/figcraft-production.mjs $playwrightPackage $chromiumExecutable validation/browser/evidence/figcraft/chromium
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File validation/browser/native-shell.ps1 -Executable $releaseExe -Playwright $playwrightPackage -Chromium $chromiumExecutable -Output validation/browser/evidence/figcraft/webview2 -Runner figcraft-production.mjs
```
