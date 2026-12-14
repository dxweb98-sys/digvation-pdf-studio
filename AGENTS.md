# Digvation PDF Studio · Repository instructions

## Current phase

- The user approved the scope, architecture and visual design on 2026-12-13. The repository is at M0 feasibility. Follow the implementation plan and obtain approval for material changes to the agreed scope, architecture or visual design.
- Preserve unrelated files and local work. Commit, push, merge, release, deployment, credential changes and destructive operations require explicit authorization.
- Keep one repository and one installable desktop application. Use local modules and constrained local workers. Do not create multiple agents or microservices for this project.
- Name packages, files, directories, and identifiers for their purpose. Keep milestone and workstream labels in planning documentation. Retain the dependency pins and format versions required by supported tooling and file formats.

## Project authority

- Before implementing or reviewing Home or Studio, read [DESIGN.md](DESIGN.md) and inspect the applicable frames in [pdfstudio.figcraft](source/raw/pdfstudio.figcraft) through FigCraft MCP. This file is the single authoritative design baseline for those workspaces, including their light, dark, compact, and interaction states. Verify any MCP working copy with the repository file's SHA-256. Match the approved interface and reuse the shared tokens and components. Obtain Product Owner approval before altering the baseline.
- Use the [historical source references](source/design) by rendered content for existing workflows outside Home and Studio. Keep these workspaces out of changes scoped to the approved Home and Studio implementation.
- Validate Home and Studio with production screenshots from both Playwright and native WebView2 against the saved FigCraft frames. Document differences caused by real draft content or unavailable capabilities. Keep all PDF import entry points and shortcuts gated until SEC-01 is validated.

- Read [product requirements](PRODUCT_REQUIREMENTS.md), [acceptance criteria](ACCEPTANCE_CRITERIA.md), [architecture](ARCHITECTURE.md) and [implementation plan](IMPLEMENTATION_PLAN.md) for the affected workflow. Treat proposals as pending until approved and record approved changes when the design evolves.
- Use Codebase Memory for structural exploration when a code graph exists. Verify graph evidence in source. Start with scoped searches and follow reuse, extension and new implementation in that order.
- Reuse the Digvation Design System’s semantic contract and available components. Validate workflow changes with focused browser or native desktop checks as appropriate. Keep the prototype self-contained and clearly labeled.

## Document invariants

- Treat imported files as read-only, preserve provenance, and require validated derivative saves. Never conceal a derivative or provide deceptive alteration features.
- Treat all document inputs as untrusted. Route parsers through the restricted worker and keep secrets and contents out of logs. Authorize and validate every privileged IPC call. Require explicit consent before any future external transmission of document contents.
- Keep AI optional. The core app, assets, OCR and installer must run offline without mandatory external services.
- Never infer verified signature or redaction status from a preview. Use validated extraction, file, and provenance checks. Surface indeterminate states and fail closed on unsupported writes.
- Maintain explicit resource budgets, typed errors, cancellation and transactional recovery. Record the exact validations performed and report unsupported or untested behavior.
