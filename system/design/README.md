# Book design · BOOK-CSS 3.2

The look of every book: white pages, Calibri, a coloured cover band with simple shapes, big chapter numbers on
coloured banners, small uppercase labels, number badges, tables with a dark header row, soft tinted boxes.
`sample-v3.html` shows every component in use (a small book with chapter 1 = A + B + C + D and chapter 2 = A + C + D) —
open it to see how something should look before writing it.

| File | What it is |
|---|---|
| `book.css` | the shared stylesheet; inline it into every book's `<style>`, from `/* BEGIN BOOK-CSS 3.2 */` to `/* END BOOK-CSS */` |
| `palette.py` | prints the `book.css` line for a new colour scheme (`python3 palette.py <key> "<Book>" "<colour>" <#accent>`) |
| `sample-v3-src.html`, `sample-v3.html`, `build_sample_v3.js` | the sample (built, don't edit `sample-v3.html` by hand): `node _system/design/build_sample_v3.js` inlines `book.css`, adds the CODEX block, fills in the author of `config.json` and runs `links.js` on it; `node _system/check.js _system/design/sample-v3.html` must pass with one warning (no task list) |

Change the design only in `book.css`, raise its version (in both marker lines), rebuild the sample, then refresh the
CSS of every book (usual backup, check and publish steps). Never write CSS for single elements inside a book; if a
book needs something new, add a component here.

## Colour schemes
`<html lang="en" data-pal="emerald">` picks the book's scheme. Every scheme is one line in section 1 of `book.css`;
give every subject its own: `teal`, `indigo`, `emerald`, `royal`, `terracotta`, `plum`, `olive`, `navy`, `orange`,
`forest`, `steel`, `darkplum`, `crimson`, `graphite` (good for the tools book and `Books/index.html`). A new scheme:
`palette.py`. Record which subject has which scheme in `_system/NOTES.md`.

Tokens to use in components: `--accent` (labels, numbers, lines), `--solid` (backgrounds under white text),
`--accent-strong` (cover, table header row), `--accent-tint` (tinted boxes), `--accent-line`, `--deco`; neutral:
`--ink`, `--ink2`, `--muted`, `--rule`, `--soft`, `--card`, `--paper`, `--link`, `--warn`, `--note`, `--y1`,
`--ok`, `--bad`, `--given`, `--ans`. Light and dark mode switch automatically (`prefers-color-scheme`).

## Page skeleton
```html
<!DOCTYPE html>
<html lang="en" data-pal="emerald">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="author" content="your-name">
<title>Course name</title>
<style>/* BEGIN BOOK-CSS 3.2 */ … /* END BOOK-CSS */</style>
</head>
<body>
<!-- BEGIN HEADER --> <header class="cover"> … </header> <!-- END HEADER -->
<main>
<!-- BEGIN COURSE --> O predmete <!-- BEGIN TOC --> Obsah
<!-- BEGIN CHAPTERS --> A1, B1, C1, D1, A2, C2, D2 …  (B only where a seminar practises the chapter) <!-- END CHAPTERS -->
<!-- BEGIN GLOSSARY --> Full dictionary <!-- BEGIN FORMULAS --> Formulas <!-- BEGIN SOURCES --> Literature
</main>
<!-- BEGIN FOOTER --> <footer class="foot"> … </footer> <!-- END FOOTER -->
<!-- BEGIN XLSIM --> … <!-- BEGIN STSIM --> … <!-- BEGIN CODEX --> …   (only when the book needs them)
</body></html>
```
Nothing about the book itself goes in a book: no "what is new", no dates except the cover's, no source lines.

## Components

**Cover** — the shapes are decoration only (`aria-hidden`); keep them as in the sample.
```html
<header class="cover">
  <div class="cover-art" aria-hidden="true"><svg viewBox="0 0 640 420" width="640" height="420">
    <circle class="c1" cx="470" cy="120" r="235"/><circle class="c2" cx="372" cy="318" r="80"/>
    <circle class="c3" cx="584" cy="362" r="30" stroke-width="10"/></svg></div>
  <div class="cover-in">
    <p class="kicker">Personal study notes · Year 2</p>
    <h1>Course name</h1>
    <p class="sub">winter semester · lectures and seminars</p>
    <p class="meta">course code · coursework 30 pts + exam 70 pts</p>
    <p class="meta">Last updated: 28 Oct 2026 · <a href="index.html">all books</a></p>
    <p class="author">your-name</p>
  </div>
</header>
```

**Block heading** (About the course, Contents, Full dictionary, Formulas, Literature): `<section id="obsah"><h2>Contents</h2> … </section>`
(ids: `o-predmete`, `obsah`, `slovnicek`, `vzorce`, `literatura`).

**Contents**
```html
<ol class="toc">
  <li><span class="tn">1</span><span class="tt"><a href="#A1">Simple interest</a></span>
      <span class="ts"><a href="#A1">Theory</a> · <a href="#B1">Seminar</a> · <a href="#C1">Practice</a> · <a href="#D1">Dictionary</a></span></li>
  <li><span class="tn"></span><span class="tt"><a href="#slovnicek">Full dictionary</a></span><span class="ts">every term in alphabetical order</span></li>
</ol>
```

**Chapter = up to four parts, in the order A n, B n, C n, D n** (B only when a seminar practises the chapter). Every part is
its own `<section>` between its markers; `data-n` is the chapter number on all of them (section and formula numbers such
as 2.1 and (2.3) come from it and from the order, never typed); `data-sources` names the source files invisibly.

**A n · Theory** — banner, chapter opening, part heading, sections, Zhrnutie, navigation:
```html
<!-- BEGIN A2 -->
<section id="A2" class="ch-a" data-n="2" data-sources="Lectures/prednaska2.pdf">
<header class="ch-banner"><span class="ch-num">2</span><div>
  <p class="ch-kicker">Chapter 2</p>
  <h3>Compound interest</h3>
  <p class="ch-sub">one line: what the chapter is about</p></div></header>
<div class="ch-open">
  <p class="ch-lead">two or three sentences: what the chapter teaches</p>
  <p><span class="ch-lab">You need</span><a class="x" href="#A1-f1">simple interest</a> · <a class="x" href="…">…</a></p>
  <!-- BEGIN INCH-A2 --> written by links.js: "In this chapter" (the sections) and "Next" (B, C, D) <!-- END INCH-A2 -->
</div>
<div class="part"><span class="part-badge">A</span><span class="part-title">Theory</span></div>
<h4 id="A2-1">Adding interest to the principal</h4>
…
<div class="box sum" id="A2-sum"><p class="box-t">Zhrnutie</p><ul>…</ul></div>
<!-- BEGIN NAV-A2 --><!-- END NAV-A2 -->   (written by links.js)
</section>
<!-- END A2 -->
```
In the chapter opening only "You need" is written by hand; the rest is generated.

**B n · Seminar, C n · Practice, D n · Dictionary** — each starts with a part header (`part-b`, `part-c`, `part-d`) and ends with its
navigation marker. B and C hold tasks (below); C has three groups: `<h4 id="C2-q">Questions</h4>` (checked questions),
`<h4 id="C2-u">Tasks</h4>`, `<h4 id="C2-skuska">Exam questions</h4>`.
```html
<!-- BEGIN B2 -->
<section id="B2" class="ch-b" data-n="2" data-sources="Practice/…">
<header class="part part-b"><span class="part-badge">B</span><span class="part-title">Seminar</span><span class="part-note">Chapter 2</span></header>
… tasks … <!-- BEGIN NAV-B2 --><!-- END NAV-B2 -->
</section>
<!-- END B2 -->
```
`C n` is the same with `ch-c`, `part-c`, "Practice"; `D n` with `ch-d`, `part-d`, "Dictionary".

**Dictionary of a chapter (D n)** — one `.dict` table, rows in alphabetical order; the first four cells of a row
are identical to the row `g-<slug>` of the full dictionary, the last cell links to where the term is explained:
```html
<div class="tbl dict"><table><thead><tr><th>Slovensky</th><th>Українською</th><th>English</th><th>Vysvetlenie</th><th>Kde</th></tr></thead><tbody>
<tr id="D2-compound-interest"><td>compound interest</td><td>Zinseszins</td><td>intérêts composés</td><td>…</td><td><a href="#A2-def-compound">Adding interest to the principal</a></td></tr>
</tbody></table></div>
```
Full dictionary: the same table (no `dict` class), rows `<tr id="g-compound-interest">`, built from the D parts.

**Navigation line** (written by `links`, at the end of every part): previous part · Obsah · next part; the last D part
points to `#slovnicek`.
```html
<nav class="part-nav" aria-label="Book navigation"><span class="nv-prev"><a href="#A2">← Chapter 2 · Theory</a></span>
<span class="nv-mid"><a href="#obsah">Contents</a></span><span class="nv-next"><a href="#C2">Chapter 2 · Practice →</a></span></nav>
```

**Links** are the words themselves: `<a class="x" href="#A2-def-compound">compound interest</a>` — never an id or a
number as link text. A defined term links to its dictionary row, and the dictionary row links back:
`<dfn id="A2-def-compound"><a href="#D2-compound-interest">Compound interest</a></dfn>`.

**Boxes** — eight, each with one meaning; the label (`box-t`) is the small uppercase line. No others.

| class | label (`box-t`) | for |
|---|---|---|
| `box def` | `Definition` | the definition in exam-ready wording (law: name the law and section) |
| `box ex` | `Example 1 · short title` | worked examples |
| `box warn` | `Watch out` | common mistakes and misconceptions |
| `box tip` | `Tip · …` | practical tips |
| `box sum` | `Zhrnutie` | end of the theory part: the lecture's key points first |
| `box y1` | `From earlier years` | recap of earlier years, with a link to `Reference/` |
| `box ob` + `data-pal="<key>"` | `Other book · <book>` | another book; takes that book's colours |
| `box mine` | `My note` | only the student's own words, never removed |

**Extra-source note** (not a box): what the book takes from an extra source (e.g. a classmate's notes in `Extra/`) that the lectures and seminars do not have ends with `<small class="note-src">from a classmate's notes</small>` (any short text you choose in CLAUDE.md) — at the end of the sentence or paragraph, small, grey, nothing that catches the eye.

**Formula** (numbered automatically), symbols, and "built on":
```html
<div class="formula" id="A2-f2"><math display="block">…</math></div>
<ul class="sym"><li><i>PV</i> — present value, <i>FV</i> — future value</li></ul>
<p class="f-from">Builds on <a href="#A2-f1">the simple-interest formula</a> …</p>
```

**Formula-sheet mark** (3.2): a formula the students get printed on the exam formula sheet carries `data-vz` — `<div class="formula" id="A2-f2" data-vz="on the formula sheet">` shows the text as a small uppercase label in the card (a different text where only part of the card is on the sheet, e.g. `data-vz="1. riadok vo vzorcovníku"`). The same mark as a tag: `<span class="vz">vo vzorcovníku</span>` (Vzorce table, next to the quantity). Formulas without the mark are the ones to learn. Only subjects whose lecturer hands out a formula sheet use it; which formula is on it is decided against the sheet, never guessed.

**Table**: `<div class="tbl"><table><thead><tr><th>…</th></tr></thead><tbody><tr><th>row head</th><td>…</td></tr></tbody></table></div>`;
numbers `td.n`; a wide table `<div class="tbl wide">`.

**Figure**: inline SVG with the colour classes (`s-ink`, `s-mut`, `s-rule`, `st-accent`, `f-accent`, `f-tint`,
`f-deco` …) in `<figure>` with `<figcaption>`; a cropped screenshot of a program window: `<figure class="shot"><img src="data:image/webp;base64,…" alt="…"></figure>`.

**Task** (B and C)
```html
<div class="task" id="B2-u3">
  <div class="task-h"><span class="tn">Task 1</span><span class="tt">Regular annual deposits</span><span class="ty">Excel</span></div>
  <p class="task-q">the assignment word for word, with its original tables</p>
  <p class="need"><b>Theory you need:</b> <a class="x" href="#A2-f2">compound interest</a>, …</p>
  [exercise: xl-ex, st-ex or the two ways]
  <details id="B2-u3-sol"><summary>Solution</summary>
    <p class="sol-t">Postup</p> … every intermediate value, tables filled in
    <p class="sol-t">Kontrola</p><p>the result checked another way</p>
    <div class="sol-ans"><p>the answer, stated clearly</p></div>
    <div class="interp"><p class="sol-t">Interpretation</p><p>what the result means for the question</p></div>
  </details>
</div>
```
`tn` = the task's number as in the materials (Task 1, Example 2) in B, D1, D2 … for own tasks and S1, S2 … for exam
questions in C; `ty` = Spreadsheet, Stata, Calculation, Question, Case … Every solution that gives a result ends with `.interp`
(`check.js` warns when it is missing; a program output without it fails). `.sol-ans` is the answer in one box.

**Checked question** (choice, true/false, number, short text) — the CODEX checker; the answer is always also in `<details>`:
```html
<div class="cx" id="B2-cx1"><p class="cx-q"><span class="tn">1</span><span>question?</span></p>
  <ol class="cx-opts"><li>…</li><li>…</li></ol>
  <details class="cx-ans"><summary>Answer</summary><p>…</p></details>
  <script type="application/json" class="cx-data">{"type":"choice","correct":1}</script></div>
```
Number: `{"type":"input","num":{"value":1210,"tol":0.005}}`; text: `{"type":"input","accept":["…","…"]}`.

**Program task: by clicking and by commands**
```html
<div class="ways">
  <div class="way"><p class="way-t">Cez menu</p>
    <ol class="clicks">
      <li><span class="path"><span>Statistics</span><span>Summaries, tables, and tests</span><span>…</span></span></li>
      <li>V okne … vyber <b>EDUCATION</b> …</li>
      <li>Klikni <span class="ui">OK</span>.</li>
    </ol>
    <pre class="echo">. summarize EDUCATION, detail</pre></div>
  <div class="way"><p class="way-t">By command</p><pre class="code">summarize EDUCATION, detail</pre> …</div>
</div>
```
`span.ui` = a button, tab or field name as it reads in the program; `pre.echo` = what the program writes in its
Results window; `pre.code` with `<span class="cm">` for comments.

**Excel tasks — one sheet per task, laid out as in the workbook**, in the workbook's order: a sheet heading, then for each
task on that sheet the task with its own exercise and solution, then the next sheet.
```html
<header class="part part-b">… <span class="part-note">Chapter 2</span><span class="xl-progress"></span></header>   (the sheet writes "Sheet tasks: 4/11")
…
<h5 class="sheet-h" id="B2-h1"><span class="sheet-tab">Sheet 1</span>Future value</h5>
<div class="task" id="B2-u1">
  <div class="task-h"><span class="tn">Example 1</span><span class="tt">Simple vs. compound interest</span><span class="ty">Excel</span></div>
  <p class="task-q">the assignment, as in the workbook …</p>
  <p class="need"><b>Theory you need:</b> <a href="#A2-f1">simple interest</a>, …</p>
  <div class="xl-ex" id="B2-xl1" data-solution="B2-u1-sol">
    <p class="xl-head"><span class="xl-tag">Sheet</span>Sheet 1 · B5–E15</p>
    <div class="xl-static"> static table of the task's block (heading, text, inputs, results)
      <p class="xl-note">Without scripts and in print this table is shown; compute the yellow cells with a question mark by formula — the solution is below.</p></div>
    <p class="xl-note">only when the task needs a hint seen with the sheet too ("Write yes or no into D15 …")</p>
    <script type="application/json" class="xl-data">{ "id":"B2-xl1", "range":"B5:E15", "cols":{…}, "styles":{…}, "cells":{…}, "answers":{…}, "vary":{…}, "stored":{…}, … }</script>
  </div>
  <details id="B2-u1-sol"><summary>Solution</summary> steps · check · <div class="sol-ans"> · <div class="interp"> </details>
</div>
```
`range` is the task's whole block as it sits in the workbook (its heading row to its last result row, plus any rows its
formulas need). `node _system/xlsim/blocks.js --static <file>` writes every static table from its JSON (`exerciseHtml()` in
`blocks.js` writes a whole exercise). Fields of XLSIM 2.0: `cols` (column widths in em = the workbook's width in characters × 0.53,
at least 7 for a column with numbers or answers, at least 4.5 for one with texts only;
the sheet is exactly as wide as its columns since 2.0.1), `styles` (cell → `t` title, `h` heading row, `h2` result heading, `l` label, `i` note — from the workbook's
fills and fonts) and `merge` (the workbook's merged cells inside the range, e.g. `["B5:F5","B6:F6","B7:F7"]`). A date is a
given number (Excel serial, 1. 1. 1900 = 1) with the workbook's date format, e.g. `{"v":46296,"fmt":"d\". \"m\". \"yyyy"}`.
A yellow cell that wants a word (yes/no) is a text answer: `{"type":"text","accept":["no"],"model":"=\"no\"", …}`.
A number used as a label (the years of a plan) is a given cell with style `l`. When a task uses another sheet's results
(task 11 ← task 9), the exercise names its own sheet (`"sheet":"Tasks 10 and 11"`) and lists the other one in
`sheets` — `[{"name":"Task 9","range":"B5:F42","cols":…,"styles":…,"merge":…,"cells":{labels and inputs},"results":{its yellow
cells filled in, {v, fmt}}}]`; it is shown as a read-only tab under the sheet, the model formula is `='Task 9'!C22`, and the
student types it or, while writing `=`, clicks the tab and the cell (Enter returns to the task's sheet). The static version
shows both sheets, each under its name. `vary` lists the inputs "New numbers" may change
(only cells the model formulas use; none for real data) — keep the generated numbers "nice" where the rules round
(depreciation: input price a multiple of 12 × the period, so every month count gives whole cents). `solutionBy`
(`workbook` / `own`) is for the report only, never shown. A yellow cell the workbook already fills is still an empty answer
cell in the book; the solution says what the file has there and whether it is right.

**Stata task (STSIM)** — one seminar assignment = one exercise; its tasks are the steps (they share the data, the new
variables and the last model, like one do-file). Written by `node`-side `_system/stsim/book.js exerciseHtml(ex)` from the exercise JSON
(documented at the top of `_system/stsim/src/exercise.js`); the book needs the STSIM block (`blocks.js --update`).
```html
<div class="st-ex" id="B3-st2">
  <div class="st-static">                          (shown without scripts and in print; hidden when the simulator runs)
    <p class="st-shead"><span class="st-tag">Stata</span> Zadanie 2 · …</p>  <p class="st-intro">the data description</p>
    <div class="st-sstep">                         (one per task)
      <p class="st-stask"><span class="st-tn">Task 2a</span> the task word for word</p>
      <div class="ways"> By menu (ol.clicks, span.path, span.ui) · By command (pre.code + what each command does) </div>
      <pre class="echo">the Results window exactly as Stata 13 prints it</pre>
      <div class="st-graph"><svg …>the graph in Stata's s2color look</svg></div>
      <div class="interp"><p class="sol-t">Interpretation</p> questions with answers · the model interpretation · Watch out</div>
    </div> …
  </div>
  <script type="application/json" class="st-data">{ "id":"B3-st2", "title":…, "files":["data.xlsx"], "steps":[…] }</script>
</div>
```
With scripts the simulator replaces the static part: a step list (chips, ✓ when solved), the task with Check, Hint,
Solution (By menu, By command, output, graph), Continue from here and Reset, the Stata 13 window (menus and dialogs, Results,
Review, Variables, Command, Do-file Editor, Data Editor, Graph) and below it Interpretation (checked questions, the student's own
text kept in `localStorage`, the model interpretation). Progress "Stata: 3/14" goes into every `span.st-progress` of the
`section` (put it in the part header like `xl-progress`). A free Stata window for the tools book:
`<div class="st-free" id="stata-volne" data-files="data1.xlsx|data2.xlsx"></div>`.
The task around an exercise stays a normal `.task` (number, title, `ty` = Stata, Theory you need); its `<details>` solution may
be omitted when the exercise's steps carry the whole solution (the static version is the solution).

**Footer**: `<footer class="foot"><span>2026 · <span class="author">your-name</span> · personal study notes – not for distribution</span><span>Course name · winter semester</span></footer>`

## Not allowed in a book
Anything about the book itself (what is new or changed, update dates other than the cover's, "added", "pending",
plans), file names, paths, slide or page numbers, source lines, notes about the materials, AI or Claude, first person as
the writer, id codes as visible text, inline `style` attributes, CSS other than `book.css`, external fonts or files.
Removed from v2 and no longer styled: `.pill`, `.src`, `.ch-head`, `.chap-nav`, `.next`, `.box.new` ("what's new").
`check.js` tests the visible text against the patterns in `_system/NOTES.md`.
