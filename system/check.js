#!/usr/bin/env node
'use strict';
/*
 * check — validate a work copy of a book before it is published.
 *
 *   node _system/check.js _system/work/<Book>.html
 *   node _system/check.js _system/work/<Book>.html --replaced "lecturer's correction in P02"
 *
 * Fails (exit 1) when:
 *   - the file does not end with </html>
 *   - BEGIN/END markers are not paired (or nested wrongly / duplicated)
 *   - an id is used twice
 *   - a link inside the book (#id), to another book (Name.html#id) or to Reference/ (../Reference/…#id)
 *     points to a missing file or id
 *   - the book loads anything from outside itself (script/link/img/iframe/… with src or href, CSS url(), @import)
 *   - JavaScript outside the XLSIM and CODEX blocks (scripts are only for the interactive exercises)
 *   - an interactive exercise has no static version: an Excel exercise (.xl-ex) without its static table and the
 *     solution <details> it names in data-solution; a code exercise (.cx) without the question and <details class="cx-ans">
 *   - an Excel exercise's JSON is invalid, or its model solution, run through the engine (_system/xlsim), does not
 *     reproduce the results Excel stored, or fails its own check on the original inputs or on generated variations
 *   - a code exercise has no answer (accept list / number / correct option)
 *   - a book with Excel exercises has no current XLSIM block (engine version and code identical to _system/xlsim),
 *     or a book without them has one; the same for code exercises and the CODEX block
 *   - compared with the published book: an id disappeared, chapters or glossary rows dropped, or the file shrank
 *     by more than 10 % — unless --replaced "<note>" explains it
 * Instructions v3 (28. 10. 2026) — the default; a book not yet moved to v3 is checked with --v2 (see below). Fails when:
 *   - the parts of the CHAPTERS block are not in the order A1, B1, C1, D1, A2 … (B optional), an A n has no C n or D n, a B/C/D has
 *     no A n, data-n or class (ch-a … ch-d) is wrong; an A n has no banner or no opening (div.ch-open with p.ch-lead and INCH-A n)
 *   - a row of a D n (<tr id="D3-slug">, five cells) has no row g-slug in the full dictionary (GLOSSARY) or its first four cells
 *     differ from it; a dictionary row belongs to no D n (books with D parts)
 *   - a task of _system/tasks/<Book>.tsv with status ok has no place (id) in the book
 *   - the CSS is not the current _system/design/book.css (BOOK-CSS 3.x), the author of config.json is missing (meta, cover, footer), an inline style
 *   - the visible text breaks "Never in a book": the patterns kept in _system/NOTES.md between <!-- BEGIN NEVER --> and
 *     <!-- END NEVER --> (one per line:  - fail|warn[,notools][,noquote] `/regex/flags` — label), a lecture/seminar number or a date in a
 *     chapter banner (.ch-kicker, .part-note), a component BOOK-CSS 3.0 dropped (box new, pill, src, ch-head, chap-nav, WHATSNEW),
 *     a box other than def, ex, warn, tip, sum, y1, ob, mine; an id code as visible text or as link text
 *   - a task that shows program output (div.ways, pre.echo) has no interpretation (div.interp)
 *   - Stata exercises (div.st-ex) — a provisional contract until STSIM is built: the book needs the STSIM block (the files of
 *     _system/stsim/ inlined, data-stsim-version = VERSION of stsim-engine.js), each exercise has script.st-data (valid JSON), div.ways
 *     and div.interp, and passes validateExercise(ex) / verifyModel(ex) of the engine (both return arrays of error strings)
 *   - a book with exercises lacks the current XLSIM, STSIM or CODEX block it needs, or has one it doesn't need
 * Warns: no tasks list for a book with B parts, navigation lines (NAV-X) missing, a task solution without an interpretation,
 * dictionaries not in alphabetical order, a definition (dfn) that does not link to its D row, first-person verbs.
 * --v2: a book not yet moved to v3 (no C/D parts): the rules of instructions v2 below apply (order A1, B1, A2 …, book_v2.css,
 * WHATSNEW …), nothing of v3. The book is moved by its upgrade (CLAUDE.md, "Move to v3"); after it, check without --v2.
 *
 * Instructions v2 (12. 10. 2026) — with --v2 also fails when:
 *   - the parts are not in the CHAPTERS block in the order A1, B1, A2, B2 … with data-n = n, or an A n has no B n
 *   - the book's CSS is not the current _system/design/book.css (the BOOK-CSS block), there is other CSS outside the
 *     XLSIM/CODEX blocks, or an element has an inline style attribute; <html> has no data-pal
 *   - the author (config.json) is missing from <meta name="author">, the cover or the footer
 *   - the visible text mentions AI, Claude or a model, speaks as the writer ("my solution", "I added" …) or labels
 *     something as added ("added", "not from the materials"); shows an id code (A2-4, B3-u10 …) as text, or a link's text
 *     is (or starts with) an id code or is only a number
 * --v1: for a book that is still in the form of instructions v1 (no CHAPTERS block) while the books are being moved one at a
 * time: the checks of section 10 (v2 order, design, author, wording) are skipped with a warning; everything else applies.
 * Warns (exit 0) about: hyperlinks to the web, chapters without data-sources, missing standard blocks, parts without
 * the navigation bars, theory parts without the chapter panel, formulas and glossary rows without an id, glossary rows
 * that don't link to an exact definition (only to a chapter), first-person verbs that may speak as the writer.
 */

const fs = require('fs');
const path = require('path');

const ROOT  = path.resolve(__dirname, '..');
const BOOKS = path.join(ROOT, 'Books');
const CFG   = require('./config.js');
const XDIR  = path.join(__dirname, 'xlsim', 'src');     // a clone of github.com/skotytaka/sheetlab in _system/xlsim
const SDIR  = path.join(__dirname, 'stsim');            // a clone of github.com/skotytaka/statlab in _system/stsim

const args = process.argv.slice(2);
const target = args.find(a => !a.startsWith('--'));
const ri = args.indexOf('--replaced');
const replaced = ri !== -1 ? (args[ri + 1] || 'yes') : null;
const allowV1 = args.includes('--v1');      // a book not yet moved to instructions v2 (see the header)
const allowV2 = args.includes('--v2');      // a book not yet moved to instructions v3 (see the header)
const modeV3 = !allowV2 && !allowV1;        // instructions v3 rules (the default)

if (!target) { console.error('usage: node _system/check.js <file.html> [--replaced "note"] [--v2 | --v1]'); process.exit(2); }
const file = path.resolve(target);
if (!fs.existsSync(file)) { console.error('check: file not found: ' + target); process.exit(2); }

const fails = [], warns = [];
const html = fs.readFileSync(file, 'utf8');
const size = Buffer.byteLength(html, 'utf8');
const isIndex = path.basename(file) === 'index.html';
const isTools = path.basename(file).normalize('NFC') === String(CFG.toolsBook).normalize('NFC');

/* 1 — closing tag */
if (!html.trimEnd().endsWith('</html>')) fails.push('the file does not end with </html>');

/* 2 — BEGIN/END markers */
const stack = [], opened = new Set();
for (const m of html.matchAll(/<!--\s*(BEGIN|END)\s+([A-Za-z0-9_-]+?)\s*-->/g)) {
  const [, kind, name] = m;
  if (kind === 'BEGIN') {
    if (opened.has(name)) fails.push(`marker BEGIN ${name} appears twice`);
    opened.add(name); stack.push(name);
  } else {
    const top = stack.pop();
    if (top !== name) fails.push(`marker END ${name} does not close BEGIN ${top ?? '(nothing)'}`);
  }
}
for (const n of stack) fails.push(`marker BEGIN ${n} is never closed`);
const block = name => { const m = html.match(new RegExp(`<!--\\s*BEGIN ${name}\\s*-->([\\s\\S]*?)<!--\\s*END ${name}\\s*-->`)); return m ? m[1] : null; };

/* parts of the file that are code, not content (ids and links inside scripts and the CSS — its comments show markup — don't count) */
const htmlNoScript = html.replace(/<script\b[\s\S]*?<\/script>/gi, m => ' '.repeat(m.length)).replace(/<style\b[\s\S]*?<\/style>/gi, m => ' '.repeat(m.length));

/* 3 — duplicate ids */
const ids = new Set(), dup = new Set();
for (const m of htmlNoScript.matchAll(/\sid="([^"]+)"/g)) { if (ids.has(m[1])) dup.add(m[1]); ids.add(m[1]); }
for (const d of dup) fails.push(`id "${d}" is used more than once`);

/* 4 — links */
const idsOf = (() => {
  const cache = new Map();
  return p => {
    if (cache.has(p)) return cache.get(p);
    let set = null;
    if (fs.existsSync(p)) {
      set = new Set();
      const t = fs.readFileSync(p, 'utf8').replace(/<script\b[\s\S]*?<\/script>/gi, '');
      for (const m of t.matchAll(/\sid="([^"]+)"/g)) set.add(m[1]);
    }
    cache.set(p, set);
    return set;
  };
})();
for (const m of htmlNoScript.matchAll(/<a\b[^>]*?\shref="([^"]+)"/g)) {
  const href = m[1];
  if (/^(mailto:|tel:|javascript:|data:)/i.test(href)) continue;
  if (/^(https?:)?\/\//i.test(href)) { warns.push(`link to the web: ${href}`); continue; }
  if (href.startsWith('#')) {
    const id = decodeURIComponent(href.slice(1));
    if (id && !ids.has(id)) fails.push(`internal link ${href} points nowhere`);
    continue;
  }
  const [rawFile, rawId] = href.split('#');
  const abs = path.resolve(BOOKS, decodeURIComponent(rawFile));   // links are relative to Books/
  const set = idsOf(abs);
  if (set === null) { fails.push(`link ${href} points to a file that does not exist (${path.relative(ROOT, abs)})`); continue; }
  if (rawId && !set.has(decodeURIComponent(rawId))) fails.push(`link ${href} points to a missing id in ${rawFile}`);
  else if (!rawId && /Reference\//.test(rawFile)) { /* a link to the whole Year 1 file is fine */ }
}

/* 5 — nothing may be loaded from outside the file */
for (const m of htmlNoScript.matchAll(/<(script|link|img|iframe|source|video|audio|embed|object|track)\b([^>]*)>/gi)) {
  const attrs = m[2];
  for (const a of attrs.matchAll(/\s(src|href|data|srcset|poster)\s*=\s*"([^"]*)"/gi)) {
    const v = a[2].trim();
    if (!v || /^data:/i.test(v) || v.startsWith('#')) continue;
    if (m[1].toLowerCase() === 'link' && !/rel="?(stylesheet|preload|import|icon|modulepreload)/i.test(attrs)) continue;
    fails.push(`loads an outside resource: <${m[1].toLowerCase()} ${a[1]}="${v.slice(0, 80)}">`);
  }
}
for (const m of html.matchAll(/<script\b[^>]*\ssrc\s*=\s*"([^"]+)"/gi)) fails.push(`loads an outside script: ${m[1]}`);
for (const m of html.matchAll(/url\(\s*['"]?(?!data:|#)([^'")]+)['"]?\s*\)/gi)) fails.push(`CSS loads an outside file: url(${m[1].slice(0, 60)})`);
for (const m of html.matchAll(/@import[^;]+/g)) fails.push(`@import in CSS: ${m[0].slice(0, 60)}`);

/* 6 — JavaScript only inside the XLSIM / STSIM / CODEX blocks */
const outsideBlocks = html.replace(/<!--\s*BEGIN (XLSIM|STSIM|CODEX)\s*-->[\s\S]*?<!--\s*END \1\s*-->/g, '');
for (const m of outsideBlocks.matchAll(/<script\b([^>]*)>/gi)) {
  if (/type\s*=\s*"application\/json"/i.test(m[1])) continue;
  fails.push('a <script> outside the XLSIM/STSIM/CODEX blocks — JavaScript is only for the interactive exercises');
}
if (/\son[a-z]+\s*=\s*"/i.test(htmlNoScript.replace(/<!--[\s\S]*?-->/g, ''))) fails.push('an inline event handler (on…="…") — not allowed');

/* 7 — interactive exercises */
let X = null;
const xlEx = [...htmlNoScript.matchAll(/<div class="xl-ex"[^>]*\sid="([^"]+)"/g)].map(m => m[1]);
const cxEx = [...htmlNoScript.matchAll(/<div class="cx"[^>]*\sid="([^"]+)"/g)].map(m => m[1]);
const nXlTags = (htmlNoScript.match(/class="xl-ex"/g) || []).length, nCxTags = (htmlNoScript.match(/class="cx"/g) || []).length;
if (nXlTags !== xlEx.length) fails.push('an Excel exercise (.xl-ex) has no id');
if (nCxTags !== cxEx.length) fails.push('a code exercise (.cx) has no id');
function exerciseChunk(id) {           // the exercise's element: from its opening tag to the matching </div>
  const start = html.indexOf(`id="${id}"`); if (start < 0) return null;
  const open = html.lastIndexOf('<div', start);
  let depth = 0, i = open;
  const re = /<div\b|<\/div>/g; re.lastIndex = open;
  let m;
  while ((m = re.exec(html))) { if (m[0] === '</div>') { depth--; if (depth === 0) return html.slice(open, m.index + 6); } else depth++; }
  return null;
}
if (xlEx.length) {
  try { X = require(path.join(XDIR, 'xlsim-engine.js')); } catch (e) { fails.push('cannot load the XLSIM engine from _system/xlsim/src (clone github.com/skotytaka/sheetlab into _system/xlsim): ' + e.message); }
}
for (const id of xlEx) {
  const chunk = exerciseChunk(id) || '';
  const sol = (chunk.match(/data-solution="([^"]+)"/) || [])[1];
  if (!/class="xl-static"[\s\S]*?<table/.test(chunk)) fails.push(`Excel exercise ${id} has no static table (.xl-static)`);
  if (!sol) fails.push(`Excel exercise ${id} does not name its solution (data-solution)`);
  else if (!new RegExp(`<details\\b[^>]*\\sid="${sol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`).test(html)) fails.push(`Excel exercise ${id}: the solution <details id="${sol}"> is missing`);
  const js = (chunk.match(/<script type="application\/json" class="xl-data">([\s\S]*?)<\/script>/) || [])[1];
  if (!js) { fails.push(`Excel exercise ${id} has no data (script.xl-data)`); continue; }
  let ex; try { ex = JSON.parse(js); } catch (e) { fails.push(`Excel exercise ${id}: data are not valid JSON (${e.message})`); continue; }
  if (ex.id !== id) fails.push(`Excel exercise ${id}: data id is "${ex.id}"`);
  const vErrs = X ? X.validateExercise(JSON.parse(JSON.stringify(ex))) : [];
  for (const e of vErrs) fails.push('Excel exercise ' + e);
  /* XLSIM 2.0: the static table (no scripts, print) is the one the engine makes from the data */
  if (X && !vErrs.length && /<!--\s*BEGIN CHAPTERS\s*-->/.test(html)) {
    const s0 = chunk.indexOf('<div class="xl-static">');
    if (s0 >= 0) {
      const re = /<div\b|<\/div>/g; re.lastIndex = s0; let depth = 0, m, s1 = -1;
      while ((m = re.exec(chunk))) { if (m[0] === '</div>') { if (--depth === 0) { s1 = m.index; break; } } else depth++; }
      const st = chunk.slice(s0 + '<div class="xl-static">'.length, s1).replace(/\n?<p class="xl-note">[\s\S]*?<\/p>\s*$/, '');
      if (s1 < 0 || st.trim() !== X.staticTable(ex).trim())
        fails.push(`Excel exercise ${id}: the static table is not the one its data give — run node _system/xlsim/blocks.js --static <book>`);
    }
  }
}
for (const id of cxEx) {
  const chunk = exerciseChunk(id) || '';
  if (!/class="cx-q"/.test(chunk)) fails.push(`code exercise ${id} has no question (.cx-q)`);
  const ans = chunk.match(/<details class="cx-ans">([\s\S]*?)<\/details>/);
  if (!ans || !ans[1].replace(/<summary>[\s\S]*?<\/summary>/, '').replace(/<[^>]+>/g, '').trim()) fails.push(`code exercise ${id} has no answer in <details class="cx-ans">`);
  const js = (chunk.match(/<script type="application\/json" class="cx-data">([\s\S]*?)<\/script>/) || [])[1];
  let d = null; try { d = JSON.parse(js); } catch (e) { fails.push(`code exercise ${id}: data missing or not valid JSON`); continue; }
  if (d.type === 'choice') {
    const n = ((chunk.match(/<ol class="cx-opts"[^>]*>([\s\S]*?)<\/ol>/) || [])[1] || '').split('<li').length - 1;
    if (!n) fails.push(`code exercise ${id}: choice without options (ol.cx-opts)`);
    else if (!(Number.isInteger(d.correct) && d.correct >= 0 && d.correct < n)) fails.push(`code exercise ${id}: correct option ${d.correct} is not one of the ${n} options`);
  } else if (d.type === 'input') {
    const okNum = d.num && typeof d.num.value === 'number';
    const okAcc = Array.isArray(d.accept) && d.accept.length && d.accept.every(a => typeof a === 'string' && a.trim());
    if (!okNum && !okAcc) fails.push(`code exercise ${id}: no accepted answer`);
  } else fails.push(`code exercise ${id}: unknown type "${d.type}"`);
}

/* 8 — XLSIM and CODEX blocks are present exactly when needed, and current */
const xb = block('XLSIM'), cb = block('CODEX');
const readX = f => { try { return fs.readFileSync(path.join(XDIR, f), 'utf8'); } catch (e) { return null; } };
if (xlEx.length && !xb) fails.push('the book has Excel exercises but no XLSIM block');
if (!xlEx.length && xb) fails.push('the book has an XLSIM block but no Excel exercises');
if (xb) {
  const ver = (xb.match(/data-xlsim-version="([^"]+)"/) || [])[1];
  const cur = X ? X.VERSION : null;
  if (!ver) fails.push('the XLSIM block does not state the engine version');
  else if (cur && ver !== cur) fails.push(`the XLSIM block has engine ${ver}, current is ${cur} — refresh it (node _system/xlsim/blocks.js --update <book>)`);
  for (const f of ['xlsim-engine.js', 'xlsim-fninfo.js', 'xlsim-ui.js', 'xlsim.css']) {
    const src = readX(f);
    if (src && !xb.includes(src)) fails.push(`the XLSIM block is not current (${f} differs) — refresh it`);
  }
}
/* STSIM (Stata simulator) — provisional contract until _system/stsim/ is built (CLAUDE.md, "Stata — STSIM") */
const stEx = [...htmlNoScript.matchAll(/<div class="st-ex"[^>]*\sid="([^"]+)"/g)].map(m => m[1]);
const sb = block('STSIM');
let S = null;
if (stEx.length && !modeV3) fails.push('Stata exercises (div.st-ex) belong to instructions v3 — check without --v2');
if (stEx.length && !sb) fails.push('the book has Stata exercises (div.st-ex) but no STSIM block');
if (!stEx.length && sb) fails.push('the book has an STSIM block but no Stata exercises');
if (stEx.length) {
  const eng = path.join(SDIR, 'stsim-engine.js');
  if (!fs.existsSync(eng)) fails.push('Stata exercises need the STSIM engine (_system/stsim/stsim-engine.js), which is not built yet');
  else { try { S = require(eng); } catch (e) { fails.push('cannot load the STSIM engine: ' + e.message); } }
}
if (sb) {
  const ver = (sb.match(/data-stsim-version="([^"]+)"/) || [])[1];
  if (!ver) fails.push('the STSIM block does not state the engine version (data-stsim-version)');
  else if (S && S.VERSION && ver !== S.VERSION) fails.push(`the STSIM block has engine ${ver}, current is ${S.VERSION} — refresh it`);
  for (const f of ['stsim-engine.js', 'stsim-ui.js', 'stsim.css', 'stsim-data.js']) {
    let src = null; try { src = fs.readFileSync(path.join(SDIR, f), 'utf8'); } catch (e) {}
    if (src && !sb.includes(src)) fails.push(`the STSIM block is not current (${f} differs) — refresh it`);
  }
}
for (const id of stEx) {
  const chunk = exerciseChunk(id) || '';
  const js = (chunk.match(/<script type="application\/json" class="st-data">([\s\S]*?)<\/script>/) || [])[1];
  if (!js) { fails.push(`Stata exercise ${id} has no data (script.st-data)`); continue; }
  let ex; try { ex = JSON.parse(js); } catch (e) { fails.push(`Stata exercise ${id}: data are not valid JSON (${e.message})`); continue; }
  if (ex.id !== id) fails.push(`Stata exercise ${id}: data id is "${ex.id}"`);
  if (!/class="ways"/.test(chunk)) fails.push(`Stata exercise ${id} has no static version (div.ways: By menu, By command)`);
  if (!/class="interp"/.test(chunk)) fails.push(`Stata exercise ${id} has no interpretation (div.interp)`);
  if (S && typeof S.validateExercise === 'function') for (const e of S.validateExercise(JSON.parse(JSON.stringify(ex))) || []) fails.push(`Stata exercise ${id}: ${e}`);
  if (S && typeof S.verifyModel === 'function') for (const e of S.verifyModel(JSON.parse(JSON.stringify(ex))) || []) fails.push(`Stata exercise ${id}: ${e}`);
}
if (cxEx.length && !cb) fails.push('the book has code exercises but no CODEX block');
if (!cxEx.length && cb) fails.push('the book has a CODEX block but no code exercises');
if (cb) for (const f of ['codex.js', 'codex.css']) { const src = readX(f); if (src && !cb.includes(src)) fails.push(`the CODEX block is not current (${f} differs) — refresh it`); }

/* 9 — comparison with the published book */
const isChapter = n => /^[ABCD]\d+$/.test(n) || /^[a-z][a-z0-9-]*$/.test(n);
const chapters = [...opened].filter(isChapter);
const glossaryRows = (() => { const g = block('GLOSSARY'); return g ? [...g.matchAll(/<tr[^>]*>[\s\S]*?<td/g)].length : 0; })();
const published = path.join(BOOKS, path.basename(file));
let prev = null;
if (fs.existsSync(published) && path.resolve(published) !== file) {
  const p = fs.readFileSync(published, 'utf8');
  const pOpened = [...p.matchAll(/<!--\s*BEGIN\s+([A-Za-z0-9_-]+?)\s*-->/g)].map(m => m[1]);
  const pg = p.match(/<!--\s*BEGIN GLOSSARY\s*-->([\s\S]*?)<!--\s*END GLOSSARY\s*-->/);
  const pIds = new Set([...p.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<style\b[\s\S]*?<\/style>/gi, '').matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));   // as for this book: ids in scripts and in the CSS (its comments show markup) don't count
  prev = {
    lostIds: [...pIds].filter(i => !ids.has(i)),
    size: Buffer.byteLength(p, 'utf8'),
    chapters: pOpened.filter(isChapter).length,
    glossaryRows: pg ? [...pg[1].matchAll(/<tr[^>]*>[\s\S]*?<td/g)].length : 0
  };
  const drop = [];
  if (prev.lostIds.length) drop.push(`${prev.lostIds.length} id(s) of the published book disappeared: ${prev.lostIds.slice(0, 12).join(', ')}${prev.lostIds.length > 12 ? ' …' : ''}`);
  if (chapters.length < prev.chapters) drop.push(`chapters ${prev.chapters} -> ${chapters.length}`);
  if (glossaryRows < prev.glossaryRows) drop.push(`glossary rows ${prev.glossaryRows} -> ${glossaryRows}`);
  if (size < prev.size * 0.9) drop.push(`size ${prev.size} -> ${size} B (-${(100 - size / prev.size * 100).toFixed(1)} %)`);
  if (drop.length) {
    if (replaced) warns.push(`content shrank, allowed by --replaced "${replaced}": ${drop.join('; ')}`);
    else drop.forEach(d => fails.push(`content lost against the published book: ${d}`));
  }
}

/* 10 — order of the parts, design, author, wording (v3 by default, v2 with --v2) */
const visible = (() => {                   // the text a reader sees (no scripts, styles, comments, tags)
  let t = html.replace(/<script\b[\s\S]*?<\/script>/gi, ' ').replace(/<style\b[\s\S]*?<\/style>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ');
  t = t.replace(/<annotation\b[\s\S]*?<\/annotation>/gi, ' ').replace(/<(code|pre)\b[\s\S]*?<\/\1>/gi, ' ');
  return t.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ');
})();
const visibleNoMine = (() => {                // the visible text without the "My note" boxes
  let t = html.replace(/<div class="box mine"[^>]*>[\s\S]*?<\/div>/g, ' ');
  t = t.replace(/<script\b[\s\S]*?<\/script>/gi, ' ').replace(/<style\b[\s\S]*?<\/style>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ');
  t = t.replace(/<annotation\b[\s\S]*?<\/annotation>/gi, ' ').replace(/<(code|pre)\b[\s\S]*?<\/\1>/gi, ' ');
  return t.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ');
})();
function neverPatterns() {                    // the "Never in a book" patterns of NOTES.md: - fail|warn[,notools][,noquote] `/regex/flags` — label
  let t; try { t = fs.readFileSync(path.join(__dirname, 'NOTES.md'), 'utf8'); } catch (e) { return null; }
  const m = t.match(/<!--\s*BEGIN NEVER\s*-->([\s\S]*?)<!--\s*END NEVER\s*-->/);
  if (!m) return null;
  const out = [];
  for (const line of m[1].split(/\r?\n/)) {
    const x = line.match(/^- (fail|warn)((?:,[a-z]+)*) `\/(.+)\/([a-z]*)` — (.+)$/);
    if (!x) { if (/^- /.test(line)) fails.push('NOTES.md, NEVER block: cannot read the line: ' + line.slice(0, 80)); continue; }
    const opts = x[2].split(',').filter(Boolean);
    try { out.push({ level: x[1], notools: opts.includes('notools'), noquote: opts.includes('noquote'), re: new RegExp(x[3], x[4]), label: x[5].trim() }); }
    catch (e) { fails.push('NOTES.md, NEVER block: bad regex in: ' + line.slice(0, 80)); }
  }
  return out;
}
let tasksChecked = 0;
const isV1 = !isIndex && !/<!--\s*BEGIN CHAPTERS\s*-->/.test(html);
if (isV1 && allowV1) warns.push('book in the form of instructions v1 (no CHAPTERS block): the v2 checks are skipped until the book is moved (CLAUDE.md, "Move to instructions v2")');
if (allowV1 && !isV1 && !isIndex) fails.push('--v1 is only for books not yet moved to instructions v2; this one has a CHAPTERS block');
const hasCD = /<section\s+id="[CD]\d+"/.test(block('CHAPTERS') || '');
if (modeV3 && !isIndex && !isTools && !isV1 && !hasCD) fails.push('the book has no C/D parts — it is still in the form of instructions v2 (check it with --v2 until its upgrade to v3)');
if (allowV2 && hasCD && !isIndex) fails.push('--v2 is only for books not yet moved to v3; this one has C/D parts');
if (!isIndex && !(isV1 && allowV1)) {
  const v2 = !isV1;
  if (!v2) fails.push(modeV3 ? 'no CHAPTERS block — the parts must be in one block in the order A1, B1, C1, D1, A2 … (instructions v3)' : 'no CHAPTERS block — the parts must be in one block in the order A1, B1, A2, B2 … (instructions v2; a book not yet moved: --v1)');
  const chBlock = block('CHAPTERS') || '';
  if (!isTools && v2 && modeV3) {
    const order = [...chBlock.matchAll(/<section\s+id="([ABCD])(\d+)"([^>]*)>/g)].map(m => ({ p: m[1], n: +m[2], attrs: m[3] }));
    const nums = [...new Set(order.map(o => o.n))].sort((a, b) => a - b);
    const want = [];
    nums.forEach(n => { const has = k => order.some(o => o.p === k && o.n === n); ['A', 'B', 'C', 'D'].forEach(k => { if (has(k)) want.push(k + n); }); });
    const got = order.map(o => o.p + o.n);
    if (got.join(',') !== want.join(',')) fails.push(`parts are not in the order A1, B1, C1, D1, A2 …: ${got.join(', ')}`);
    for (const n of nums) {
      const has = k => order.some(o => o.p === k && o.n === n);
      if (!has('A')) fails.push(`chapter ${n} has parts but no A${n}`);
      else { if (!has('C')) fails.push(`A${n} has no C${n} (Practice)`); if (!has('D')) fails.push(`A${n} has no D${n} (Dictionary)`); }
    }
    for (const o of order) {
      const dn = (o.attrs.match(/data-n="(\d+)"/) || [])[1];
      if (+dn !== o.n) fails.push(`part ${o.p}${o.n} has data-n="${dn || ''}" (must be ${o.n})`);
      const cls = (o.attrs.match(/class="([^"]*)"/) || [, ''])[1];
      if (!new RegExp('\\bch-' + o.p.toLowerCase() + '\\b').test(cls)) fails.push(`part ${o.p}${o.n} needs class="ch-${o.p.toLowerCase()}"`);
      const body = block(o.p + o.n) || '';
      if (o.p === 'A') {
        if (!/<header class="ch-banner">[\s\S]*?<h3\b/.test(body)) fails.push(`A${o.n} has no chapter banner (header.ch-banner with h3)`);
        if (!/<div class="ch-open">/.test(body)) fails.push(`A${o.n} has no chapter opening (div.ch-open: what it teaches, You need, sections)`);
        else { if (!/class="ch-lead"/.test(body)) warns.push(`A${o.n}: the opening has no p.ch-lead (what the chapter teaches)`); if (!opened.has('INCH-A' + o.n)) warns.push(`A${o.n}: no INCH-A${o.n} marker in the opening`); }
        if (!/<div class="box sum"/.test(body)) warns.push(`A${o.n} has no Zhrnutie (box sum)`);
      } else if (!new RegExp('<header class="part part-' + o.p.toLowerCase() + '"').test(body)) warns.push(`${o.p}${o.n} has no part header (header.part.part-${o.p.toLowerCase()})`);
      if (!opened.has('NAV-' + o.p + o.n)) warns.push(`part ${o.p}${o.n} has no navigation line (NAV-${o.p}${o.n} markers at its end)`);
    }
  } else if (!isTools && v2) {
    const order = [...chBlock.matchAll(/<section\s+id="([AB])(\d+)"([^>]*)>/g)].map(m => ({ p: m[1], n: +m[2], attrs: m[3] }));
    const want = [];
    const nums = [...new Set(order.map(o => o.n))].sort((a, b) => a - b);
    nums.forEach(n => { want.push('A' + n); want.push('B' + n); });
    const got = order.map(o => o.p + o.n);
    if (got.join(',') !== want.join(',')) fails.push(`parts are not in the order A1, B1, A2, B2 …: ${got.join(', ')}`);
    for (const o of order) {
      const dn = (o.attrs.match(/data-n="(\d+)"/) || [])[1];
      if (+dn !== o.n) fails.push(`part ${o.p}${o.n} has data-n="${dn || ''}" (must be ${o.n})`);
      const cls = (o.attrs.match(/class="([^"]*)"/) || [, ''])[1];
      if (!new RegExp('\\bch-' + o.p.toLowerCase() + '\\b').test(cls)) fails.push(`part ${o.p}${o.n} needs class="ch-${o.p.toLowerCase()}"`);
    }
  }
  /* design: the current book.css, nothing else */
  const cssFile = modeV3 ? 'book.css' : (fs.existsSync(path.join(__dirname, 'design', 'book_v2.css')) ? 'book_v2.css' : 'book.css');   // v2 books carry BOOK-CSS 2.0 until their upgrade
  const designCss = (() => { try { return fs.readFileSync(path.join(__dirname, 'design', cssFile), 'utf8'); } catch (e) { return null; } })();
  const styles = [...html.replace(/<!--\s*BEGIN (XLSIM|STSIM|CODEX)\s*-->[\s\S]*?<!--\s*END \1\s*-->/g, '').matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m => m[1]);
  const ver = designCss && (designCss.match(/BEGIN BOOK-CSS (\S+)/) || [])[1];
  if (!designCss) fails.push('cannot read _system/design/' + cssFile);
  else if (styles.length !== 1 || styles[0].trim() !== designCss.trim()) fails.push(`the book's CSS is not the current ${cssFile} (BOOK-CSS ${ver}) — inline it unchanged, with no other <style>`);
  if (/<html\b[^>]*\sdata-pal="[a-z0-9]+"/.test(html) === false) fails.push('<html> has no data-pal (the book\'s colour scheme)');
  const inl = (htmlNoScript.replace(/<!--\s*BEGIN (XLSIM|STSIM|CODEX)\s*-->[\s\S]*?<!--\s*END \1\s*-->/g, '').match(/<[a-zA-Z][^>]*\sstyle\s*=\s*"/g) || []).length;
  if (inl) fails.push(`${inl} element(s) with an inline style attribute — use the components of book.css`);
  /* author */
  const AUTHOR = String(CFG.author || '').trim(), reA = AUTHOR.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!AUTHOR) warns.push('no author in _system/config.json — the books are not checked for the name');
  else {
    if (!new RegExp('<meta\\s+name="author"\\s+content="' + reA + '"\\s*\\/?>').test(html)) fails.push(`<meta name="author" content="${AUTHOR}"> is missing`);
    if (!new RegExp(reA).test(block('HEADER') || '')) fails.push(`${AUTHOR} is missing from the cover (HEADER)`);
    if (!new RegExp(reA).test(block('FOOTER') || '')) fails.push(`${AUTHOR} is missing from the footer (FOOTER)`);
  }
  /* wording */
  const forbidden = [/\bClaude\w*/, /\bAI\b/, /umel(á|ej|ou) inteligenci/i, /jazykov(ý|ého|ým) model/i, /\bdoplnil[a]?\b/i, /\bdoplnené\b/i, /nie je z materiálov/i,
    /\bmôj doplnok/i, /\bmoje (riešenie|doplnenie|výsledky|vysvetlenie)/i, /\bMoje\b/, /\bsú moje\b/i, /\bje moj[ea]\b/i, /\bmoja pomôcka/i, /vypočítané mnou/i, /\bdoplním\b/i, /\bdopĺňam\b/i];
  if (!modeV3) for (const re of forbidden) { const m = visible.match(re); if (m) fails.push(`visible text: "${visible.slice(Math.max(0, m.index - 50), m.index + 50).trim()}" — no mention of AI/Claude, no first person, no "added" labels`); }
  if (modeV3) {
    const never = neverPatterns();
    if (!never || !never.length) fails.push('_system/NOTES.md has no NEVER block with the "Never in a book" patterns (<!-- BEGIN NEVER --> … <!-- END NEVER -->) — restore it');
    else {
      const prose = visibleNoMine;                       // the "My note" boxes keep the student's own words
      for (const pt of never) {
        if (pt.notools && isTools) continue;
        const text = pt.noquote ? prose.replace(/„[^“”]*[“”]/g, ' ') : prose;
        const m = text.match(pt.re);
        if (m) (pt.level === 'fail' ? fails : warns).push(`visible text: "${text.slice(Math.max(0, m.index - 50), m.index + 50).trim()}" — ${pt.label}`);
      }
    }
  }
  const firstPerson = CFG.language !== 'sk' ? /(?!)/ : /\b(uvádzam|počítam|predpokladám|považujem|odporúčam|navrhujem|zaokrúhľujem|používam|vychádzam|prepisujem|pridávam|beriem|volím|nechávam|ponechávam|opravujem|ukazujem|označujem|rátam|myslím|neviem|som (ich|ho|ju|to)? ?(použil|dopočítal|doplnil|zvolil|opravil|prepísal))\b/i;
  { const m = visible.match(firstPerson); if (m) warns.push(`maybe first person: "${visible.slice(Math.max(0, m.index - 50), m.index + 50).trim()}"`); }
  const codeTxt = visible.match(/(^|[\s(,;:–—])((?:[AB]\d{1,2})-(?:[a-z]+\d*[a-z]?|\d+[a-z]?)(?:-[\w]+)*)(?=[\s).,;:–—]|$)/);
  if (codeTxt) fails.push(`an id code as visible text: "${visible.slice(Math.max(0, codeTxt.index - 40), codeTxt.index + 50).trim()}"`);
  let codeLinks = 0, ex1 = '';
  for (const m of htmlNoScript.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)) {
    const t = m[1].replace(/<[^>]+>/g, '').trim();
    if (/^(?:[AB]\d{1,2})(?:-[\w-]+)?(?=$|\s|·|:|,)/.test(t)) { codeLinks++; if (!ex1) ex1 = t.slice(0, 60); }
  }
  if (codeLinks) fails.push(`${codeLinks} link(s) whose text is an id code (e.g. "${ex1}") — link texts are words`);
  let numLinks = 0, exN = '';
  for (const m of htmlNoScript.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)) {
    const t = m[1].replace(/<[^>]+>/g, '').trim();
    if (t && /^[\d\s.,–—-]+$/.test(t)) { numLinks++; if (!exN) exN = t; }
  }
  if (numLinks) fails.push(`${numLinks} link(s) whose text is only a number (e.g. "${exN}") — link texts are words`);
  const bare = visible.match(/\(([AB]\d{1,2})\)/);
  if (bare) warns.push(`a chapter code in brackets as visible text: "${visible.slice(Math.max(0, bare.index - 50), bare.index + 30).trim()}"`);
}

/* 10b — instructions v3: removed components, boxes, banners, dictionaries, task list, interpretations */
if (modeV3 && !isIndex && !isV1) {
  /* components BOOK-CSS 3.0 dropped, and boxes other than the eight */
  const noScriptNoBlocks = htmlNoScript.replace(/<!--\s*BEGIN (XLSIM|STSIM|CODEX)\s*-->[\s\S]*?<!--\s*END \1\s*-->/g, '');
  for (const [re, what] of [[/class="[^"]*(?<![\w-])pill(?![\w-])/, 'a "nové" mark (.pill)'], [/class="[^"]*(?<![\w-])src(?![\w-])/, 'a source line (.src)'],
      [/class="[^"]*(?<![\w-])ch-head(?![\w-])/, 'the chapter panel (.ch-head — "Nadväzuje na", "Využíva sa v"); use .ch-open'], [/class="[^"]*(?<![\w-])chap-nav(?![\w-])/, 'the old navigation bars (.chap-nav); use .part-nav at the end of the part'],
      [/class="box new"/, 'the box "Čo je nové"'], [/id="co-je-nove"/, 'the "Čo je nové" block']]) {
    const m = noScriptNoBlocks.match(re); if (m) fails.push(`removed in BOOK-CSS 3.0 / instructions v3: ${what}`);
  }
  if (opened.has('WHATSNEW')) fails.push('a WHATSNEW block — a book never says what is new (log and report only)');
  const OKBOX = new Set(['def', 'ex', 'warn', 'tip', 'sum', 'y1', 'ob', 'mine']);
  for (const m of noScriptNoBlocks.matchAll(/class="box(?:\s+([^"]*))?"/g)) {
    const kinds = (m[1] || '').split(/\s+/).filter(Boolean);
    if (!kinds.length || !kinds.some(k => OKBOX.has(k))) fails.push(`a box that is not one of Definition, Example, Watch out, Tip, Summary, From earlier years, Other book, My note: class="${m[0].slice(7, -1)}"`);
    else for (const k of kinds) if (!OKBOX.has(k)) fails.push(`unknown box kind "${k}" in class="${m[0].slice(7, -1)}"`);
  }
  /* banners: no lecture or seminar numbers, no dates */
  for (const m of noScriptNoBlocks.matchAll(/<(?:p class="ch-kicker"|span class="part-note")[^>]*>([\s\S]*?)<\/(?:p|span)>/g)) {
    const t = m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (/prednáš|seminár|cvičen|\b(lecture|seminar|week)\s*\d|\b\d{1,2}\.\s?\d{1,2}\.(\s?\d{2,4})?/i.test(t)) fails.push(`a banner names a lecture, seminar or date: "${t.slice(0, 80)}" — banners say only "Chapter n"`);
  }
  /* tasks: interpretation of program output */
  const taskIds = [...noScriptNoBlocks.matchAll(/<div class="task"[^>]*\sid="([^"]+)"/g)].map(m => m[1]);
  const noInterp = [];
  for (const id of taskIds) {
    const chunk = exerciseChunk(id) || '';
    const sol = /<details\b[^>]*\sid="[^"]*-sol"/.test(chunk);
    const hasInterp = /class="interp"/.test(chunk);
    if (!isTools && /class="ways"|class="echo"/.test(chunk) && !hasInterp) fails.push(`task ${id} shows program output (By menu / By command) but has no interpretation (div.interp)`);
    else if (sol && !hasInterp && /class="sol-ans"|<table|<math|<pre/.test(chunk)) noInterp.push(id);      // a solution with a result
  }
  if (noInterp.length && !isTools) warns.push(`${noInterp.length} task solution(s) without an interpretation (div.interp) — every result means something: ${noInterp.slice(0, 8).join(', ')}${noInterp.length > 8 ? ' …' : ''}`);
  /* dictionaries: every D n row has its row in the full dictionary, and the other way round */
  const plain = h => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
  const rowsOf = frag => [...frag.matchAll(/<tr([^>]*)>([\s\S]*?)<\/tr>/g)].filter(r => /<td/.test(r[2])).map(r => ({
    id: (r[1].match(/\sid="([^"]+)"/) || [])[1] || null, cells: [...r[2].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map(c => c[1]) }));
  const dParts = [...opened].filter(n => /^D\d+$/.test(n));
  const gb2 = block('GLOSSARY');
  if (dParts.length && !gb2) fails.push('the book has dictionaries (D n) but no GLOSSARY block (full dictionary)');
  if (dParts.length && gb2) {
    const g = new Map(); for (const r of rowsOf(gb2)) { if (!r.id || !/^g-/.test(r.id)) fails.push(`a row of the full dictionary has no id g-… (${plain(r.cells[0] || '').slice(0, 40)})`); else g.set(r.id.slice(2), r); }
    const covered = new Set();
    const sk = new Intl.Collator(CFG.language);
    for (const dn of dParts) {
      const rows = rowsOf(block(dn) || '');
      if (!rows.length) fails.push(`${dn} has no dictionary rows (table with <tr id="${dn}-slug">)`);
      let prevTerm = null;
      for (const r of rows) {
        const m = r.id && r.id.match(new RegExp('^' + dn + '-(.+)$'));
        if (!m) { fails.push(`${dn}: a row has no id ${dn}-slug (${plain(r.cells[0] || '').slice(0, 40)})`); continue; }
        if (r.cells.length < 5) { fails.push(`${dn}: row ${r.id} has ${r.cells.length} cells (term | other languages | explanation | where)`); continue; }
        if (!/href="#[^"]+"/.test(r.cells[4])) warns.push(`${dn}: row ${r.id} links nowhere (the last cell links to where the term is explained)`);
        const gr = g.get(m[1]);
        if (!gr) { fails.push(`${dn}: row ${r.id} is missing from the full dictionary (no row g-${m[1]})`); continue; }
        covered.add(m[1]);
        const cols = ['term', 'second column', 'third column', 'explanation'];
        for (let i = 0; i < 4; i++) if (plain(r.cells[i]) !== plain(gr.cells[i] || '')) fails.push(`${dn}: ${cols[i]} of "${plain(r.cells[0])}" differs from the full dictionary ("${plain(r.cells[i]).slice(0, 40)}" vs "${plain(gr.cells[i] || '').slice(0, 40)}")`);
        const term = plain(r.cells[0]);
        if (prevTerm !== null && sk.compare(prevTerm, term) > 0) warns.push(`${dn}: "${term}" is not in alphabetical order (after "${prevTerm}")`);
        prevTerm = term;
      }
    }
    for (const k of g.keys()) if (!covered.has(k)) fails.push(`full dictionary: g-${k} ("${plain(g.get(k).cells[0] || '')}") is in no chapter dictionary (D n)`);
    let prevG = null;
    for (const r of g.values()) { const term = plain(r.cells[0] || ''); if (prevG !== null && sk.compare(prevG, term) > 0) { warns.push(`full dictionary: "${term}" is not in alphabetical order (after "${prevG}")`); break; } prevG = term; }
    for (const m of htmlNoScript.matchAll(/<dfn\b[^>]*>\s*<a\b[^>]*\shref="#([^"]+)"/g)) if (!/^D\d+-/.test(m[1])) { warns.push(`a definition (dfn) links to #${m[1]}, not to its row in the chapter dictionary (D n)`); break; }
  }
  /* the task list of the book */
  const bookName = path.basename(file).normalize('NFC').replace(/\.html$/, '');
  const tsv = path.join(__dirname, 'tasks', bookName + '.tsv');
  const hasSeminar = [...opened].some(n => /^B\d+$/.test(n));
  if (!fs.existsSync(tsv)) { if (hasSeminar && !isTools) warns.push(`no task list _system/tasks/${bookName}.tsv although the book has seminar parts (B n)`); }
  else {
    let n = 0, incomplete = 0;
    for (const [i, line] of fs.readFileSync(tsv, 'utf8').split(/\r?\n/).entries()) {
      if (!line.trim() || (i === 0 && /^file\t/i.test(line))) continue;
      const f = line.split('\t');
      if (f.length < 6) { fails.push(`tasks/${bookName}.tsv line ${i + 1}: expected file, task, first words, chapter, id, status`); continue; }
      const status = f[5].trim();
      if (status === 'incomplete') { incomplete++; continue; }
      if (status !== 'ok') { fails.push(`tasks/${bookName}.tsv line ${i + 1}: status "${status}" (ok or incomplete)`); continue; }
      n++;
      for (const id of f[4].split(/[\s,;]+/).filter(Boolean)) if (!ids.has(id)) fails.push(`task ${f[1].trim()} of "${f[0].trim()}" has no place in the book (id ${id} missing; chapter ${f[3].trim()})`);
    }
    if (incomplete) warns.push(`${incomplete} task(s) in tasks/${bookName}.tsv are incomplete (waiting for the missing text)`);
    tasksChecked = n;
  }
}

/* 11 — soft checks */
if (!isIndex) {
  for (const m of htmlNoScript.matchAll(/<section\s+id="([ABCD]\d+)"([^>]*)>/g))
    if (!/data-sources=/.test(m[2])) warns.push(`section ${m[1]} has no data-sources attribute`);
  const need = modeV3 ? ['HEADER', 'TOC', 'CHAPTERS', 'GLOSSARY', 'SOURCES', 'FOOTER'] : ['HEADER', 'WHATSNEW', 'TOC', 'CHAPTERS', 'GLOSSARY', 'SOURCES', 'FOOTER'];
  for (const n of need) if (!opened.has(n)) warns.push(`block ${n} is missing`);
  if (modeV3 && !isTools && !opened.has('COURSE')) warns.push('block COURSE (O predmete) is missing — fine only when there is no course info');
  if (modeV3 && !isTools && /<div class="formula"/.test(htmlNoScript) && !opened.has('FORMULAS')) warns.push('the book has formulas but no FORMULAS block (Vzorce)');
  /* links and navigation (instructions, "Links and navigation") */
  if (!modeV3) for (const c of chapters) {
    const body = block(c) || '';
    if (!opened.has(`NAV-${c}-T`) || !opened.has(`NAV-${c}-B`)) warns.push(`part ${c} has no navigation bars (NAV-${c}-T/B markers)`);
    if (!/^B\d+$/.test(c) && !/<div class="ch-head">/.test(body)) warns.push(`chapter ${c} has no chapter panel (div.ch-head)`);
  }
  if (modeV3 && isTools) for (const c of chapters) if (!opened.has(`NAV-${c}`)) warns.push(`chapter ${c} has no navigation line (NAV-${c} markers at its end)`);
  const nf = (htmlNoScript.match(/<div class="formula"(?![^>]*\sid=)[^>]*>/g) || []).length;
  if (nf) warns.push(`${nf} formula(s) without an id`);
  const gb = block('GLOSSARY');
  if (gb) {
    const rows = [...gb.matchAll(/<tr([^>]*)>([\s\S]*?)<\/tr>/g)].filter(r => /<td/.test(r[2]));
    const noId = rows.filter(r => !/\sid="g-/.test(r[1])).length;
    const chapOnly = rows.filter(r => { const last = (r[2].match(/<td\b[^>]*>((?:(?!<td)[\s\S])*?)<\/td>\s*$/) || [, ''])[1];
      const hrefs = [...last.matchAll(/href="#([^"]+)"/g)].map(m => m[1]); return hrefs.length && hrefs.every(h => /^([ABCD]\d+|[a-z]+)$/.test(h)); }).length;
    if (noId) warns.push(`${noId} glossary row(s) without an id (g-…)`);
    if (chapOnly) warns.push(`${chapOnly} glossary row(s) link only to a chapter, not to the exact definition`);
  }
}

/* ---------- report ---------- */
console.log(`check  ${path.relative(ROOT, file)}  (${size} B, ${chapters.length} chapters, ${glossaryRows} glossary rows, ` +
            `${xlEx.length} Excel + ${stEx.length} Stata + ${cxEx.length} code exercises` + (modeV3 ? `, ${tasksChecked} listed tasks` : ', v2 rules') +
            (prev ? `; published: ${prev.size} B, ${prev.chapters} chapters, ${prev.glossaryRows} rows)` : ')'));
warns.forEach(w => console.log('  warn  ' + w));
fails.forEach(f => console.log('  FAIL  ' + f));
console.log(fails.length ? `\n=> ${fails.length} problem(s) — do not publish` : `\n=> OK to publish${warns.length ? ` (${warns.length} warning(s))` : ''}`);
process.exit(fails.length ? 1 : 0);
