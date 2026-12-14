"use strict";

const WIDTH = 610;
const HEIGHT = 770;
const fixtures = [
  {
    name: "Atrium Site Report.pdf",
    project: "NORTHLINE / FIELDWORK",
    code: "NL–AR / 024",
    signed: false,
    pages: [
      { title: "Site overview", heading: "Atrium Site Report", label: "01 / SITE OVERVIEW", text: "Adaptive reuse study for a civic research and exhibition space in the River District.", plan: true },
      { title: "Measurements", heading: "Site measurements", label: "02 / FIELD NOTES", text: "Reference dimensions and surveyed spaces for the design review.", rows: [["Central atrium", "210 m²", "Daylit"], ["Archive", "64 m²", "Enclosed"], ["Gallery", "128 m²", "Public"], ["Service court", "45 m²", "Open"]] },
      { title: "Observations", heading: "Field observations", label: "03 / OBSERVATIONS", text: "The central atrium is the principal circulation node. Maintain a clear accessible route between the gallery and archive. Verify north elevation glazing before issuing a construction revision." },
      { title: "Appendix", heading: "Survey appendix", label: "04 / SUPPORTING MATERIAL", text: "Reference observations gathered during the River District walk-through. Photographic survey and mechanical review remain separate parts of the study." }
    ]
  },
  {
    name: "Review Letter.pdf",
    project: "NORTHLINE / CORRESPONDENCE",
    code: "NL–RL / 010",
    signed: true,
    pages: [
      { title: "Review letter", heading: "Site review letter", label: "01 / CORRESPONDENCE", text: "This fictional review letter is the signed-source example for the design prototype. A derived copy must be clearly identified and must not represent the original signature as valid." },
      { title: "Conditions", heading: "Review conditions", label: "02 / CONDITIONS", text: "Retain the original source, record the reason for a derived revision and review provenance before exporting." }
    ]
  },
  {
    name: "Atrium briefing.digvation",
    project: "NORTHLINE / BRIEFING",
    code: "NL–BR / 002",
    authored: true,
    pages: [
      { title: "Briefing", heading: "Atrium briefing", label: "01 / PROJECT BRIEF", text: "The design review will check circulation, accessibility, and the visual connection from the main entrance to the public gallery." }
    ]
  }
];

const $ = (id) => document.getElementById(id);
const canvas = $("canvas");
const dialog = $("dialog");
const body = $("dialog-body");
const sessions = new Map();
let current;
let navigation = "pages";
let inspector = "details";
let tool = "pointer";
let noticeTimer;
let jumping = false;
let scrollFrame = 0;
let modalCleanup;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(label, handler, className) {
  const node = element("button", label, className);
  node.addEventListener("click", handler);
  return node;
}

function notify(message) {
  clearTimeout(noticeTimer);
  $("notice").textContent = message;
  noticeTimer = setTimeout(() => { $("notice").textContent = ""; }, 4000);
}

function modal(title) {
  if (modalCleanup) modalCleanup();
  modalCleanup = undefined;
  const heading = $("dialog-title");
  heading.textContent = title;
  body.replaceChildren();
  if (dialog.open) heading.focus();
  else dialog.showModal();
}

function makeSession(fixture) {
  return { fixture, page: 0, top: 0, fit: "width", zoom: 1, query: "", notes: [], markup: [], textEdits: new Map(), rotations: new Map(), undo: [], redo: [], activity: [], revisions: 0 };
}

function openSample(index) {
  if (current) current.top = canvas.scrollTop;
  if (!sessions.has(index)) sessions.set(index, makeSession(fixtures[index]));
  current = sessions.get(index);
  tool = "pointer";
  render();
}

function closeSample(index) {
  const closed = sessions.get(index);
  sessions.delete(index);
  if (current === closed) {
    current = sessions.values().next().value;
    tool = "pointer";
  }
  render();
  $("tabs").querySelector(".current button")?.focus();
  if (!current) $("open-tab").focus();
}

function renderTabs() {
  $("tabs").replaceChildren(...[...sessions].map(([index, session]) => {
    const tab = element("div", undefined, session === current ? "tab current" : "tab");
    const select = button(session.fixture.name, () => {
      openSample(index);
      $("tabs").querySelector('[aria-current="true"]').focus();
    });
    select.prepend(element("span", undefined, "file-icon"));
    select.firstChild.setAttribute("aria-hidden", "true");
    if (session === current) select.setAttribute("aria-current", "true");
    const close = button("×", () => closeSample(index), "square");
    close.setAttribute("aria-label", "Close " + session.fixture.name);
    tab.append(select, close);
    return tab;
  }));
}

function renderNavigation() {
  $("nav-pages").setAttribute("aria-pressed", navigation === "pages");
  $("nav-outline").setAttribute("aria-pressed", navigation === "outline");
  const pages = current?.fixture.pages ?? [];
  $("page-count").textContent = pages.length ? pages.length + " pages" : "";
  $("nav-content").replaceChildren(...pages.map((page, index) => {
    const control = button(navigation === "pages" ? undefined : (index + 1) + " · " + page.title,
      () => goTo(index), navigation === "pages" ? "thumb" : "outline-item");
    control.dataset.page = index;
    control.setAttribute("aria-current", index === current.page);
    if (navigation === "pages") {
      const sheet = element("span", undefined, "thumb-sheet");
      sheet.dataset.layout = page.plan ? "plan" : page.rows ? "table" : index === 0 ? "letter" : "text";
      sheet.setAttribute("aria-hidden", "true");
      sheet.style.rotate = (current.rotations.get(index) ?? 0) + "deg";
      for (let line = 0; line < 5; line++) sheet.append(element("i"));
      const label = element("span");
      label.append(element("b", "Page " + (index + 1)), element("small", page.title));
      control.append(sheet, label);
    }
    return control;
  }));
  if (!pages.length) $("nav-content").append(element("p", "Open a sample to navigate its pages.", "empty"));
}

function detailSection(heading, description) {
  const section = element("section", undefined, "section");
  section.append(element("h3", heading));
  if (description) section.append(element("p", description));
  return section;
}

function renderInspector() {
  $("inspect-details").setAttribute("aria-pressed", inspector === "details");
  $("inspect-activity").setAttribute("aria-pressed", inspector === "activity");
  const panel = $("inspector-content");
  panel.replaceChildren();
  if (!current) return panel.append(element("p", "Document details appear here.", "empty"));
  if (inspector === "activity") {
    const activity = detailSection("Session activity");
    if (!current.activity.length) activity.append(element("p", "No changes in this session."));
    current.activity.slice().reverse().forEach(message => activity.append(element("p", message)));
    panel.append(activity);
    return;
  }
  const source = detailSection("Source");
  const summary = element("div", undefined, "callout");
  summary.append(element("strong", current.fixture.authored ? "Editable project" : "Original protected", "success"),
    element("p", current.fixture.authored ? "Synthetic workspace document" : "Synthetic source · read-only"));
  source.append(summary);
  const properties = detailSection("Document properties");
  const list = element("dl");
  for (const [name, value] of [["Format", current.fixture.authored ? "Studio project" : "Sample PDF"], ["Pages", current.fixture.pages.length], ["Page size", "Custom portrait"],
    ["Current page", current.page + 1], ["Page rotation", (current.rotations.get(current.page) ?? 0) + "°"], ["Source ID", current.fixture.code]]) {
    list.append(element("dt", name), element("dd", value, name === "Source ID" ? "key" : ""));
  }
  properties.append(list);
  const integrity = detailSection("Signature status");
  integrity.append(element("strong", current.fixture.signed ? "Signed sample" : "No signatures", current.fixture.signed ? "warning" : ""));
  integrity.append(element("p", current.fixture.signed ? "Verification unavailable in this prototype." : "This sample represents an unsigned source."));
  const notes = detailSection("Comments");
  const pageNotes = current.notes.filter(note => note.page === current.page);
  if (!pageNotes.length) notes.append(element("p", "No comments on this page."));
  pageNotes.forEach(note => notes.append(element("p", note.text)));
  const markups = detailSection("Markup");
  const pageMarks = current.markup.filter(mark => mark.page === current.page);
  if (!pageMarks.length) markups.append(element("p", "No markup on this page."));
  pageMarks.forEach(mark => markups.append(button(mark.kind === "text" ? "Text: " + mark.text : markupNames[mark.kind],
    () => editMark(mark), "inspector-mark")));
  panel.append(source, properties, integrity, notes, markups);
}

function bounds(pageIndex) {
  const rotation = current.rotations.get(pageIndex) ?? 0;
  const turned = rotation % 180 !== 0;
  const width = turned ? HEIGHT : WIDTH;
  const height = turned ? WIDTH : HEIGHT;
  const widthScale = Math.max(.15, (canvas.clientWidth - 40) / width);
  const scale = current.fit === "custom" ? current.zoom :
    current.fit === "page" ? Math.min(1, widthScale, Math.max(.15, (canvas.clientHeight - 44) / height)) :
    Math.min(1, widthScale);
  return { rotation, width, height, scale };
}

function addSearchable(node, text) {
  const query = current.query;
  if (!query) {
    node.textContent = text;
    return;
  }
  let start = 0;
  let match = text.toLowerCase().indexOf(query);
  while (match >= 0) {
    node.append(document.createTextNode(text.slice(start, match)), element("mark", text.slice(match, match + query.length)));
    start = match + query.length;
    match = text.toLowerCase().indexOf(query, start);
  }
  node.append(document.createTextNode(text.slice(start)));
}

function makePlan() {
  const figure = element("figure", undefined, "plan");
  const caption = element("figcaption");
  caption.append(element("span", "GROUND FLOOR STUDY"), element("span", "↑ N"));
  const rooms = element("div", undefined, "building");
  for (const room of ["ARCHIVE", "CENTRAL ATRIUM", "GALLERY", "STUDIO", "WORKSHOP"]) {
    const label = element("div", undefined, "room");
    addSearchable(label, room);
    rooms.append(label);
  }
  const footer = element("div", undefined, "plan-foot");
  footer.append(element("span", "FIG. 01"), element("span", "CONCEPT PLAN / NTS"));
  figure.append(caption, rooms, footer);
  return figure;
}

function makePaper(page, index) {
  const slot = element("div", undefined, "paper-slot");
  slot.dataset.page = index;
  const frame = element("div", undefined, "paper-frame");
  const paper = element("article", undefined, "paper");
  paper.setAttribute("aria-label", "Page " + (index + 1) + " · " + page.title);
  const { rotation, width, height, scale } = bounds(index);
  frame.style.width = width * scale + "px";
  frame.style.height = height * scale + "px";
  const x = rotation === 90 || rotation === 180 ? width * scale : 0;
  const y = rotation === 180 || rotation === 270 ? height * scale : 0;
  paper.style.transform = "translate(" + x + "px," + y + "px) rotate(" + rotation + "deg) scale(" + scale + ")";
  const meta = element("div", undefined, "paper-meta");
  meta.append(element("span", current.fixture.project), element("span", current.fixture.code));
  const heading = element(index === 0 ? "h1" : "h2");
  const lead = element("p", undefined, "lead");
  const authored = current.textEdits.get(index) ?? page;
  addSearchable(heading, authored.heading);
  addSearchable(lead, authored.text);
  paper.append(meta, element("div", page.label, "paper-kicker"), heading, lead);
  if (page.plan) {
    const summary = element("div", undefined, "paper-summary");
    for (const [title, text] of [
      ["PROJECT CONTEXT", "A former municipal records annex reimagined around a daylit atrium and a public gallery."],
      ["SURVEY SCOPE", "Existing ground-floor circulation, room boundaries and principal access points."]
    ]) {
      const column = element("div");
      const copy = element("p");
      addSearchable(copy, text);
      column.append(element("h3", title), copy);
      summary.append(column);
    }
    paper.append(makePlan(), summary);
  } else if (page.rows) {
    const table = element("table", undefined, "paper-table");
    const headers = element("tr");
    for (const heading of ["Space", "Area", "Condition"]) {
      const header = element("th", heading);
      header.scope = "col";
      headers.append(header);
    }
    table.createTHead().append(headers);
    const tableBody = table.createTBody();
    page.rows.forEach(values => {
      const row = tableBody.insertRow();
      values.forEach(value => addSearchable(row.insertCell(), value));
    });
    paper.append(table);
  } else {
    paper.append(element("p", "Prepared as part of the Northline fieldwork review. Refer to the source record when distributing a derivative.", "page-copy"));
  }
  const footer = element("div", undefined, "paper-footer");
  footer.append(element("span", "NORTHLINE FIELDWORK STUDIO"), element("span", String(index + 1).padStart(2, "0")));
  paper.append(footer);
  current.notes.filter(note => note.page === index).forEach(note => {
    const marker = button("▤", () => {
      modal("Page comment");
      body.append(element("p", note.text));
    }, "page-note");
    marker.style.left = note.x + "%";
    marker.style.top = note.y + "%";
    marker.setAttribute("aria-label", "Read page comment");
    paper.append(marker);
  });
  function position(event) {
    const rect = paper.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    const coordinates = { 0: [px, py], 90: [py, 1 - px], 180: [1 - px, 1 - py], 270: [1 - py, px] }[rotation];
    return coordinates.map(value => Math.max(0, Math.min(100, value * 100)));
  }
  current.markup.filter(mark => mark.page === index).forEach(mark => paper.append(markElement(mark)));
  paper.addEventListener("click", event => {
    if (event.target.closest("button")) return;
    const [left, top] = position(event);
    if (tool === "note") openNote(index, left, top);
    if (tool === "text") editMark({ page: index, kind: "text", left: Math.min(left, 72), top: Math.min(top, 91), text: "" }, true);
  });
  let drag;
  paper.addEventListener("pointerdown", event => {
    if (!["highlight", "rectangle"].includes(tool) || event.button !== 0 || event.target.closest("button")) return;
    event.preventDefault();
    const [left, top] = position(event);
    const preview = element("span", undefined, "page-mark " + tool);
    drag = { pointer: event.pointerId, left, top, preview, kind: tool };
    paper.setPointerCapture(event.pointerId);
    paper.append(preview);
  });
  function dragMark(event) {
    const [left, top] = position(event);
    return { kind: drag.kind, page: index, left: Math.min(left, drag.left), top: Math.min(top, drag.top),
      width: Math.abs(left - drag.left), height: Math.abs(top - drag.top) };
  }
  paper.addEventListener("pointermove", event => {
    if (drag?.pointer === event.pointerId) positionMark(drag.preview, dragMark(event));
  });
  paper.addEventListener("pointerup", event => {
    if (drag?.pointer !== event.pointerId) return;
    const mark = dragMark(event);
    drag.preview.remove();
    drag = undefined;
    if (mark.width >= 1 && mark.height >= 1) addMark(mark);
    else notify("Drag across a larger area to place markup.");
  });
  paper.addEventListener("lostpointercapture", () => {
    drag?.preview.remove();
    drag = undefined;
  });
  frame.append(paper);
  slot.append(frame);
  return slot;
}

function renderPages() {
  canvas.replaceChildren();
  if (!current) {
    const empty = element("div", undefined, "empty");
    empty.append(element("h2", "No documents open"), element("p", "Choose a synthetic document to explore the workspace."),
      button("Browse samples", browse, "primary"));
    canvas.append(empty);
    return;
  }
  canvas.append(...current.fixture.pages.map(makePaper));
  canvas.scrollTop = current.top;
}

function updatePosition() {
  const count = current?.fixture.pages.length ?? 0;
  $("page-status").textContent = count ? (current.page + 1) + " / " + count : "0 / 0";
  $("viewport-title").textContent = count ? "Page " + (current.page + 1) + " · " + current.fixture.pages[current.page].title : "Document viewport";
  $("status-provenance").textContent = current ? (current.revisions ? current.revisions + " preview revision(s)" :
    current.fixture.authored ? "Project preview" : "Source preview") : "";
  $("zoom-readout").textContent = current ? Math.round(bounds(current.page).scale * 100) + "%" : "—";
  document.querySelectorAll("[data-doc]").forEach(control => { control.disabled = !current; });
  document.querySelector('[data-action="edit-text"]').disabled = !current?.fixture.authored;
  document.querySelector('[data-action="previous"]').disabled = !current || current.page === 0;
  document.querySelector('[data-action="next"]').disabled = !current || current.page === count - 1;
  document.querySelectorAll("#nav-content [data-page]").forEach(item => item.setAttribute("aria-current", current?.page === Number(item.dataset.page)));
  $("fit").value = current?.fit ?? "width";
}

function render() {
  renderTabs();
  renderNavigation();
  renderInspector();
  renderPages();
  setTool(tool);
  updatePosition();
}

function goTo(index) {
  if (!current || index < 0 || index >= current.fixture.pages.length) return;
  jumping = true;
  current.page = index;
  const slot = canvas.children[index];
  canvas.scrollTop += slot.getBoundingClientRect().top - canvas.getBoundingClientRect().top;
  current.top = canvas.scrollTop;
  updatePosition();
  renderInspector();
  requestAnimationFrame(() => { jumping = false; });
}

function setTool(next) {
  tool = next;
  canvas.classList.toggle("annotating", next !== "pointer");
  document.querySelectorAll(".tool").forEach(control => {
    const active = control.dataset.action === next;
    control.classList.toggle("active", active);
    control.setAttribute("aria-pressed", active);
  });
}

const markupNames = { text: "Text box", highlight: "Area highlight", rectangle: "Rectangle" };

function positionMark(node, mark) {
  node.style.left = mark.left + "%";
  node.style.top = mark.top + "%";
  if (mark.kind !== "text") {
    node.style.width = mark.width + "%";
    node.style.height = mark.height + "%";
  }
}

function markElement(mark) {
  const control = button(mark.kind === "text" ? mark.text : "", () => editMark(mark), "page-mark " + mark.kind);
  control.setAttribute("aria-label", "Edit " + markupNames[mark.kind].toLowerCase());
  positionMark(control, mark);
  return control;
}

function addMark(mark) {
  setTool("pointer");
  applyChange({
    apply: () => current.markup.push(mark),
    revert: () => { current.markup = current.markup.filter(item => item !== mark); },
    label: "Added " + markupNames[mark.kind].toLowerCase() + " to page " + (mark.page + 1)
  });
}

function editMark(mark, creating = false) {
  modal(creating ? "Add text box" : markupNames[mark.kind]);
  const controls = element("div", undefined, "dialog-actions");
  if (!creating) {
    const index = current.markup.indexOf(mark);
    controls.append(button("Remove markup", () => {
      dialog.close();
      applyChange({
        apply: () => current.markup.splice(index, 1),
        revert: () => current.markup.splice(index, 0, mark),
        label: "Removed " + markupNames[mark.kind].toLowerCase()
      });
    }));
  }
  if (mark.kind === "text") {
    const input = element("textarea");
    input.setAttribute("aria-label", "Text box content");
    input.maxLength = 180;
    input.value = mark.text;
    const save = button(creating ? "Add text box" : "Update text box", () => {
      const text = input.value.trim();
      if (!text) return;
      dialog.close();
      if (creating) addMark({ ...mark, text });
      else {
        const original = mark.text;
        applyChange({ apply: () => { mark.text = text; }, revert: () => { mark.text = original; }, label: "Updated text box" });
      }
    }, "primary");
    save.disabled = !input.value.trim();
    input.addEventListener("input", () => { save.disabled = !input.value.trim(); });
    controls.append(save);
    body.append(input, controls);
    input.focus();
    return;
  }
  body.append(controls);
  controls.firstElementChild?.focus();
}

function editAuthoredText() {
  const index = current.page;
  const original = current.textEdits.get(index);
  const page = original ?? current.fixture.pages[index];
  modal("Edit project text");
  const heading = element("input");
  heading.value = page.heading;
  heading.maxLength = 75;
  heading.setAttribute("aria-label", "Page heading");
  const paragraph = element("textarea");
  paragraph.value = page.text;
  paragraph.maxLength = 550;
  paragraph.setAttribute("aria-label", "Body paragraph");
  const controls = element("div", undefined, "dialog-actions");
  const save = button("Apply text changes", () => {
    const replacement = { heading: heading.value.trim(), text: paragraph.value.trim() };
    dialog.close();
    applyChange({
      apply: () => current.textEdits.set(index, replacement),
      revert: () => { if (original) current.textEdits.set(index, original); else current.textEdits.delete(index); },
      label: "Updated and reflowed project text"
    });
  }, "primary");
  function validate() { save.disabled = !heading.value.trim() || !paragraph.value.trim(); }
  heading.addEventListener("input", validate);
  paragraph.addEventListener("input", validate);
  controls.append(save);
  const titleLabel = element("label", "Heading", "edit-label");
  titleLabel.append(heading);
  const bodyLabel = element("label", "Paragraph", "edit-label");
  bodyLabel.append(paragraph);
  body.append(titleLabel, bodyLabel, controls);
  heading.focus();
}

function applyChange(change) {
  change.apply();
  current.undo.push(change);
  current.redo.length = 0;
  current.activity.push(change.label);
  const page = current.page;
  render();
  goTo(page);
  notify(change.label);
}

function openNote(page, x, y) {
  modal("Add a page comment");
  const input = element("textarea");
  input.setAttribute("aria-label", "Comment text");
  input.maxLength = 500;
  const save = button("Add comment", () => {
    const note = { page, x, y, text: input.value.trim() };
    if (!note.text) return;
    dialog.close();
    setTool("pointer");
    applyChange({
      apply: () => current.notes.push(note),
      revert: () => { current.notes = current.notes.filter(item => item !== note); },
      label: "Added a comment to page " + (page + 1)
    });
  }, "primary");
  save.disabled = true;
  input.addEventListener("input", () => { save.disabled = !input.value.trim(); });
  const controls = element("div", undefined, "dialog-actions");
  controls.append(save);
  body.append(input, controls);
  input.focus();
}

function zoomBy(amount) {
  const visiblePage = current.page;
  current.zoom = Math.max(.25, Math.min(2, bounds(visiblePage).scale + amount));
  current.fit = "custom";
  renderPages();
  goTo(visiblePage);
}

function rotate() {
  const page = current.page;
  const previous = current.rotations.get(page) ?? 0;
  applyChange({
    apply: () => current.rotations.set(page, (previous + 90) % 360),
    revert: () => current.rotations.set(page, previous),
    label: "Rotated page " + (page + 1) + " clockwise"
  });
}

function history(undo) {
  const [from, to] = undo ? [current.undo, current.redo] : [current.redo, current.undo];
  const change = from.pop();
  if (!change) return;
  if (undo) change.revert();
  else change.apply();
  to.push(change);
  current.activity.push((undo ? "Undo · " : "Redo · ") + change.label);
  render();
  notify(undo ? "Change undone" : "Change restored");
}

function browse() {
  modal("Open a sample");
  const list = element("div", undefined, "result-list");
  fixtures.forEach((fixture, index) => list.append(button(fixture.name, () => {
    dialog.close();
    openSample(index);
  })));
  body.append(element("p", "Choose a synthetic document. This prototype uses sample files only."), list);
  list.firstElementChild?.focus();
}

function search() {
  modal("Find in document");
  const input = element("input");
  input.type = "search";
  input.placeholder = "Search sample pages";
  input.setAttribute("aria-label", "Search sample pages");
  input.value = current.query;
  const result = element("div", undefined, "result-list");
  const count = element("p");
  count.setAttribute("role", "status");
  function refresh() {
    current.query = input.value.trim().toLowerCase();
    renderPages();
    const hits = [...canvas.children].map((slot, index) => ({ index, matches: slot.querySelectorAll("mark").length }))
      .filter(item => item.matches);
    count.textContent = !current.query ? "Enter a search term." : hits.length ? hits.length + " page(s) with matches." : "No matches found.";
    result.replaceChildren(...hits.map(({ index, matches }) => button("Page " + (index + 1) + " · " + matches + " match(es)", () => {
      dialog.close();
      goTo(index);
    })));
  }
  input.addEventListener("input", refresh);
  body.append(input, count, result);
  refresh();
  input.focus();
}

function savePreview() {
  modal("Review derived revision");
  body.append(element("p", "Source: " + current.fixture.name),
    element("p", "Record a sample revision in Activity for this session."));
  const submit = button("Record preview revision", () => {
    current.revisions++;
    current.activity.push("Recorded preview revision " + current.revisions);
    dialog.close();
    updatePosition();
    renderInspector();
    notify("Preview revision recorded in Activity.");
  }, "primary");
  if (current.fixture.signed) {
    const acknowledgment = element("input");
    acknowledgment.type = "checkbox";
    const label = element("label");
    label.append(acknowledgment, " I understand that the original signature applies only to the source.");
    submit.disabled = true;
    acknowledgment.addEventListener("change", () => { submit.disabled = !acknowledgment.checked; });
    body.append(element("p", "The signed original stays read-only. Signature verification is unavailable in this prototype.", "callout warning"), label);
  }
  const actions = element("div", undefined, "dialog-actions");
  actions.append(submit);
  body.append(actions);
}

function redaction() {
  modal("Review redaction export");
  body.append(element("p", "Source: " + current.fixture.name),
    element("p", "The proposed export rebuilds every page as a flattened image. Searchable text, form fields, links, accessibility tags and signatures are removed.", "callout warning"),
    element("p", "This preview illustrates the confirmation step. It cannot redact a document or verify a result."));
  const acknowledgment = element("input");
  acknowledgment.type = "checkbox";
  const label = element("label");
  label.append(acknowledgment, " I understand what the redacted copy will lose.");
  const controls = element("div", undefined, "dialog-actions");
  const review = button("Continue preview", () => {
    modal("Verification preview");
    body.append(element("p", "A production export will be available only after the rebuilt PDF passes mask, structure and extraction checks."),
      element("p", "Verification unavailable in the prototype. No document was written.", "callout"));
  }, "primary");
  review.disabled = true;
  acknowledgment.addEventListener("change", () => { review.disabled = !acknowledgment.checked; });
  controls.append(review);
  body.append(label, controls);
}

function ocr() {
  modal("Offline OCR preview");
  const description = element("p", "Preview the English and Indonesian OCR workflow using synthetic results.");
  const language = element("select");
  language.setAttribute("aria-label", "Recognition languages");
  for (const choice of ["English + Indonesian", "English", "Indonesian"]) language.append(element("option", choice));
  const status = element("p");
  status.setAttribute("role", "status");
  const progress = element("progress");
  progress.setAttribute("aria-label", "OCR preview progress");
  progress.max = 100;
  progress.value = 0;
  progress.hidden = true;
  const actions = element("div", undefined, "dialog-actions");
  let timer;
  function stop() {
    clearInterval(timer);
    timer = undefined;
  }
  modalCleanup = stop;
  const cancel = button("Cancel preview", () => {
    stop();
    status.textContent = "Preview canceled.";
    progress.hidden = true;
    begin.disabled = false;
    language.disabled = false;
    begin.focus();
    cancel.hidden = true;
  });
  cancel.hidden = true;
  const begin = button("Start preview", () => {
    progress.value = 0;
    progress.hidden = false;
    status.textContent = "Processing sample pages…";
    begin.disabled = true;
    language.disabled = true;
    cancel.hidden = false;
    cancel.focus();
    timer = setInterval(() => {
      progress.value += 10;
      if (progress.value < 100) return;
      stop();
      status.textContent = "Sample result · Atrium 98% confidence · No searchable file created.";
      current.activity.push("Completed OCR preview · " + language.value);
      renderInspector();
      begin.disabled = false;
      language.disabled = false;
      if (document.activeElement === cancel) begin.focus();
      cancel.hidden = true;
    }, 180);
  }, "primary");
  actions.append(cancel, begin);
  body.append(description, language, progress, status, actions);
}

const actions = {
  browse: { name: "Open sample documents", run: browse },
  save: { name: "Save revision preview", run: savePreview, document: true },
  pointer: { name: "Select tool", run: () => setTool("pointer"), document: true },
  "edit-text": { name: "Edit project text", run: editAuthoredText, available: () => !!current?.fixture.authored },
  markup: { name: "Choose markup tool", run: () => commandList("Markup", ["text-box", "highlight", "rectangle", "text-keyboard"], false), document: true },
  "text-box": { name: "Place text box", run: () => { setTool("text"); notify("Click a page to place a text box."); }, document: true },
  highlight: { name: "Highlight area", run: () => { setTool("highlight"); notify("Drag on a page to highlight an area."); }, document: true },
  rectangle: { name: "Draw rectangle", run: () => { setTool("rectangle"); notify("Drag on a page to draw a rectangle."); }, document: true },
  "text-keyboard": { name: "Add text box to current page", run: () => editMark({ page: current.page, kind: "text", left: 63, top: 26, text: "" }, true), document: true },
  note: { name: "Add comment", run: () => { setTool("note"); notify("Click a page to place a comment."); }, document: true },
  "note-keyboard": { name: "Add comment to current page", run: () => openNote(current.page, 84, 20), document: true },
  rotate: { name: "Rotate page clockwise", run: rotate, document: true },
  ocr: { name: "Preview offline OCR", run: ocr, document: true },
  redaction: { name: "Review redaction export", run: redaction, document: true },
  search: { name: "Find in document", run: search, document: true },
  "zoom-out": { name: "Zoom out", run: () => zoomBy(-.1), document: true },
  "zoom-in": { name: "Zoom in", run: () => zoomBy(.1), document: true },
  previous: { name: "Previous page", run: () => goTo(current.page - 1), available: () => current?.page > 0 },
  next: { name: "Next page", run: () => goTo(current.page + 1), available: () => !!current && current.page + 1 < current.fixture.pages.length },
  undo: { name: "Undo", run: () => history(true), available: () => !!current?.undo.length },
  redo: { name: "Redo", run: () => history(false), available: () => !!current?.redo.length }
};

function enabled(action) {
  return (!action.document || current) && (!action.available || action.available());
}

function commandList(title, keys, searchable) {
  modal(title);
  const result = element("div", undefined, "result-list");
  const input = element("input");
  if (searchable) {
    input.setAttribute("aria-label", "Filter commands");
    input.placeholder = "Filter commands";
    body.append(input);
  }
  body.append(result);
  function refresh() {
    const candidates = keys.map(key => actions[key]).filter(action => action.name.toLowerCase().includes(input.value.trim().toLowerCase()));
    result.replaceChildren(...candidates.map(action => {
      const item = button(action.name, () => { dialog.close(); action.run(); });
      item.disabled = !enabled(action);
      return item;
    }));
    if (!candidates.length) result.append(element("p", "No commands found."));
  }
  input.addEventListener("input", refresh);
  refresh();
  if (searchable) input.focus();
  else result.querySelector("button:not(:disabled)")?.focus();
}

function togglePanel(control, panel) {
  panel.hidden = !panel.hidden;
  control.setAttribute("aria-expanded", !panel.hidden);
}

document.querySelectorAll("[data-action]").forEach(control => {
  const action = actions[control.dataset.action];
  if (!control.hasAttribute("aria-label")) control.setAttribute("aria-label", action.name);
  control.addEventListener("click", () => { if (enabled(action)) action.run(); });
});
const menus = {
  File: ["browse", "save"],
  Edit: ["undo", "redo", "edit-text", "markup", "note-keyboard"],
  View: ["search", "zoom-in", "zoom-out", "previous", "next"],
  Document: ["rotate", "ocr", "redaction"]
};
document.querySelectorAll("[data-menu]").forEach(control => control.addEventListener("click",
  () => commandList(control.dataset.menu, menus[control.dataset.menu], false)));
$("commands").setAttribute("aria-label", "Quick actions");
$("commands").addEventListener("click", () => commandList("Quick actions", Object.keys(actions), true));
$("open-tab").addEventListener("click", browse);
$("close-dialog").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => {
  if (!dialog.open && modalCleanup) {
    modalCleanup();
    modalCleanup = undefined;
  }
});
for (const [type, id] of [["pages", "nav-pages"], ["outline", "nav-outline"]]) {
  $(id).addEventListener("click", () => { navigation = type; renderNavigation(); });
}
for (const [type, id] of [["details", "inspect-details"], ["activity", "inspect-activity"]]) {
  $(id).addEventListener("click", () => { inspector = type; renderInspector(); });
}
$("toggle-nav").addEventListener("click", () => togglePanel($("toggle-nav"), $("navigation")));
$("toggle-inspector").addEventListener("click", () => togglePanel($("toggle-inspector"), $("inspector")));
$("fit").addEventListener("change", () => {
  current.zoom = bounds(current.page).scale;
  current.fit = $("fit").value;
  renderPages();
  goTo(current.page);
});
$("theme").addEventListener("click", () => {
  const next = document.documentElement.dataset.dsMode === "dark" ? "light" : "dark";
  document.documentElement.dataset.dsMode = next;
  $("theme").setAttribute("aria-label", "Switch to " + (next === "dark" ? "light" : "dark") + " theme");
  $("theme").textContent = next === "dark" ? "Light mode" : "Dark mode";
});
document.addEventListener("keydown", event => {
  if (dialog.open || !(event.ctrlKey || event.metaKey)) return;
  const keys = { k: () => $("commands").click(), f: search, z: () => history(!event.shiftKey), y: () => history(false), o: browse, s: savePreview };
  const key = event.key.toLowerCase();
  if (!keys[key] || (!current && !["k", "o"].includes(key))) return;
  event.preventDefault();
  keys[key]();
});
document.addEventListener("dragover", event => { if (event.dataTransfer.types.includes("Files")) event.preventDefault(); });
document.addEventListener("drop", event => {
  if (!event.dataTransfer.files.length) return;
  event.preventDefault();
  modal("File opening is unavailable");
  body.append(element("p", "This local design preview uses synthetic documents. Open a sample to explore the workspace.", "error"),
    button("Open a sample", browse, "primary"));
});
canvas.addEventListener("scroll", () => {
  if (!current || jumping || scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    if (!current || jumping) return;
    current.top = canvas.scrollTop;
    const readingLine = canvas.getBoundingClientRect().top + canvas.clientHeight * .25;
    const page = [...canvas.children].findIndex(slot => slot.getBoundingClientRect().bottom > readingLine);
    if (page < 0 || page === current.page) return;
    current.page = page;
    updatePosition();
    renderInspector();
  });
});

sessions.set(0, makeSession(fixtures[0]));
sessions.set(1, makeSession(fixtures[1]));
openSample(0);

const narrow = matchMedia("(max-width: 760px)");
function setPanelsForWidth() {
  $("navigation").hidden = narrow.matches;
  $("inspector").hidden = narrow.matches;
  $("toggle-nav").setAttribute("aria-expanded", !narrow.matches);
  $("toggle-inspector").setAttribute("aria-expanded", !narrow.matches);
}
setPanelsForWidth();
narrow.addEventListener("change", setPanelsForWidth);
new ResizeObserver(() => {
  if (!current) return;
  const page = current.page;
  renderPages();
  goTo(page);
}).observe(canvas);
