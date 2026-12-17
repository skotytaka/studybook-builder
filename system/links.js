#!/usr/bin/env node
'use strict';
/*
 * links — keeps the navigation of the books in sync and rebuilds the link index.
 *
 *   node _system/links.js _system/work/<Book>.html [...]   refresh the generated parts of these work copies,
 *                                                           then rebuild _system/link_index.txt (Books/*.html,
 *                                                           with the given work copies in place of their published versions)
 *   node _system/links.js --index                          only rebuild _system/link_index.txt from Books/*.html
 *   node _system/links.js --check <file.html>              print what would change, write nothing
 *
 * Instructions v3 (28. 10. 2026): chapters are read in the order A1, B1, C1, D1, A2 … (A n = Theory, B n = Seminar, C n = Practice,
 * D n = Dictionary; B n is optional); every label is in words ("Chapter 2 · Practice"), never an id code. A book is v3 when it has
 * C/D parts or NAV-X markers. Generated parts of a v3 book, each between its own markers:
 *   NAV-X               the navigation line at the END of every part: previous part · Contents · next part (the last part
 *                       points on to the full dictionary, #slovnicek)
 *   INCH-X              (in A n and in a tools-book chapter, inside the chapter opening .ch-open) "In this chapter": the sections
 *                       of A n (h4 with an id) and "Next": the other parts of the chapter (Seminar, Practice, Dictionary)
 * There is no "Used in" in v3. The "You need" line of the chapter opening is written by hand.
 *
 * Instructions v2 (12. 10. 2026) — still produced for a book that is not yet moved to v3 (no C/D parts, no NAV-X markers):
 * chapters are read in the order A1, B1, A2, B2 …;
 * every label is in words ("Chapter 2 · Practice"), never an id code. Generated parts, each between its own markers:
 *   NAV-X-T / NAV-X-B   navigation bar at the top and bottom of every part: previous part, contents, next part
 *   INCH-X              (in A n only) "V tejto kapitole": the sections of A n (h4 with an id) and, after "Prax:", the
 *                       blocks of B n (questions, seminar tasks, more tasks, exam questions …)
 *   USED-X              (in A n only) "Used in": the later parts of the book (not its own B n) whose text links into
 *                       A n, with the tasks/questions (.task, .xl-ex, .cx) or sections that contain those links
 * Tools-book chapters (excel, stata …) get NAV, INCH (their sections) and USED the same way.
 * The "Builds on" list itself is written by hand (it says what is needed from where).
 * Empty INCH/USED blocks stay empty (the line is left out, as the instructions require).
 *
 * link_index.txt: one line per id in every book — book, id, type, title — so link targets can be found
 * without reading whole books. Types: chapter, section, definition, formula, example, task, exercise,
 * glossary, formula-sheet, figure, table, block, other.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BOOKS = path.join(ROOT, 'Books');
const INDEX = path.join(__dirname, 'link_index.txt');

/* ---------- a small HTML walker (enough for the books, which we write ourselves) ---------- */
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style']);
const decode = s => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16)));
const textOf = s => decode(s.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<style\b[\s\S]*?<\/style>/gi, '')
  .replace(/<annotation\b[\s\S]*?<\/annotation>/gi, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const attr = (a, name) => { const m = a.match(new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`, 'i')); return m ? m[1] : null; };

/* every element that has an id: {id, tag, cls, attrs, start, openEnd, end} (end = index after the closing tag) */
function elementsWithId(html) {
  const out = [], stack = [];
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  let m;
  while ((m = re.exec(html))) {
    if (m[0].startsWith('<!--')) continue;
    const closing = m[1] === '/', tag = m[2].toLowerCase(), attrs = m[3] || '';
    if (!closing) {
      const selfClose = /\/\s*$/.test(attrs) || VOID.has(tag);
      const el = { tag, attrs, id: attr(attrs, 'id'), cls: attr(attrs, 'class') || '', start: m.index, openEnd: re.lastIndex, end: null };
      if (selfClose) { el.end = re.lastIndex; if (el.id) out.push(el); continue; }
      stack.push(el);
      if (RAW.has(tag)) {                       // skip raw text up to the closing tag
        const close = html.toLowerCase().indexOf('</' + tag, re.lastIndex);
        if (close < 0) break;
        re.lastIndex = close;
      }
    } else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tag === tag) {
          const el = stack[i]; el.end = re.lastIndex; el.innerEnd = m.index;
          stack.length = i;
          if (el.id) out.push(el);
          break;
        }
      }
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/* ---------- chapters ---------- */
function chaptersOf(html) {
  const chs = [];
  const re = /<!--\s*BEGIN\s+([A-Za-z0-9_-]+)\s*-->/g;
  let m;
  while ((m = re.exec(html))) {
    const name = m[1];
    if (!(/^[ABCD]\d+$/.test(name) || /^[a-z][a-z0-9-]*$/.test(name))) continue;
    const endTag = `<!-- END ${name} -->`;
    const end = html.indexOf(endTag, re.lastIndex);
    if (end < 0) continue;
    const body = html.slice(m.index, end + endTag.length);
    const sec = body.match(new RegExp(`<section\\s+id="${name}"([^>]*)>`));
    if (!sec || !/class="[^"]*\b(ch-a|ch-b|ch-c|ch-d|ch-t|chapter)\b/.test(sec[1])) continue;
    const h3 = body.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/);
    const title = h3 ? textOf(h3[1]) : '';
    const m2 = name.match(/^([ABCD])(\d+)$/);
    chs.push({ name, start: m.index, end: end + endTag.length, title, part: m2 ? m2[1] : null, n: m2 ? +m2[2] : null });
  }
  for (const c of chs) if (c.part && c.part !== 'A' && !c.title) { const a = chs.find(x => x.part === 'A' && x.n === c.n); c.title = a ? a.title : ''; }
  return chs;
}
/* "Chapter 2 · Practice" — the label of a part in words (v3: Theory, Seminar, Practice, Dictionary; v2: Theory, Practice) */
let V3 = false;                                   // set by refresh()
const PART_V3 = { A: 'Theory', B: 'Seminar', C: 'Practice', D: 'Dictionary' };
const partLabel = c => c.part ? `Chapter ${c.n} · ${V3 ? PART_V3[c.part] : (c.part === 'A' ? 'Theory' : 'Practice')}` : c.title;
const isV3Book = (html, chs) => chs.some(c => c.part === 'C' || c.part === 'D') || chs.some(c => new RegExp(`<!--\\s*BEGIN NAV-${c.name}\\s*-->`).test(html));

/* remove the generated blocks (their links must not count as uses) */
const stripGenerated = s => s.replace(/<!--\s*BEGIN (NAV|INCH|USED)-[^>]*?-->[\s\S]*?<!--\s*END \1-[^>]*?-->/g, '');

function setBlock(html, name, inner) {
  const re = new RegExp(`(<!--\\s*BEGIN ${name}\\s*-->)[\\s\\S]*?(<!--\\s*END ${name}\\s*-->)`);
  if (!re.test(html)) return { html, found: false };
  return { html: html.replace(re, (m, a, b) => a + inner + b), found: true };
}

const shortTitle = (t, n = 46) => t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t;

function navHtml(ch, chs, pos) {
  const i = chs.indexOf(ch), prev = chs[i - 1], next = chs[i + 1];
  const tt = c => c.title ? ` title="${esc(c.title)}"` : '';
  return `<nav class="chap-nav${pos === 'B' ? ' bottom' : ''}" aria-label="Book navigation">` +
    `<span class="nv-prev">${prev ? `<a href="#${prev.name}"${tt(prev)}>← ${esc(shortTitle(partLabel(prev)))}</a>` : ''}</span>` +
    `<span class="nv-mid"><a href="#obsah">Contents</a></span>` +
    `<span class="nv-next">${next ? `<a href="#${next.name}"${tt(next)}>${esc(shortTitle(partLabel(next)))} →</a>` : ''}</span></nav>`;
}

/* v3: the navigation line at the end of a part */
function navHtmlV3(ch, chs, hasDict) {
  const i = chs.indexOf(ch), prev = chs[i - 1], next = chs[i + 1];
  const tt = c => c.title ? ` title="${esc(c.title)}"` : '';
  const nextHtml = next ? `<a href="#${next.name}"${tt(next)}>${esc(shortTitle(partLabel(next)))} →</a>`
    : (hasDict ? `<a href="#slovnicek">Full dictionary →</a>` : '');
  return `<nav class="part-nav" aria-label="Book navigation">` +
    `<span class="nv-prev">${prev ? `<a href="#${prev.name}"${tt(prev)}>← ${esc(shortTitle(partLabel(prev)))}</a>` : ''}</span>` +
    `<span class="nv-mid"><a href="#obsah">Contents</a></span>` +
    `<span class="nv-next">${nextHtml}</span></nav>`;
}
/* v3: "In this chapter" (sections of A n) and "Next" (the other parts of the chapter) inside .ch-open */
function inchHtmlV3(chHtml, ch, chs) {
  const items = [];
  for (const m of stripGenerated(chHtml).matchAll(/<h4\b[^>]*\sid="([^"]+)"[^>]*>([\s\S]*?)<\/h4>/g)) items.push(`<a href="#${m[1]}">${esc(textOf(m[2]))}</a>`);
  const more = ch.part === 'A' ? chs.filter(c => c.n === ch.n && c.part !== 'A').map(c => `<a href="#${c.name}">${esc(PART_V3[c.part])}</a>`) : [];
  return (items.length ? `<p class="inch"><span class="ch-lab">In this chapter</span>${items.join(' · ')}</p>` : '') +
         (more.length ? `<p class="inch"><span class="ch-lab">Next</span>${more.join(' · ')}</p>` : '');
}

const B_BLOCKS = { q: 'questions', sem: 'seminar tasks', dalsie: 'more tasks', skuska: 'exam questions' };
function inchHtml(chHtml, practiceHtml, practiceName) {
  const items = [];
  const clean = stripGenerated(chHtml).replace(/<div class="ch-head">[\s\S]*?<\/dl>\s*<\/div>/, '');
  for (const m of clean.matchAll(/<h4\b[^>]*\sid="([^"]+)"[^>]*>([\s\S]*?)<\/h4>/g)) items.push(`<a href="#${m[1]}">${esc(textOf(m[2]))}</a>`);
  let prax = '';
  if (practiceHtml) {
    const bl = [];
    for (const m of stripGenerated(practiceHtml).matchAll(/<h4\b[^>]*\sid="([^"]+)"[^>]*>([\s\S]*?)<\/h4>/g)) {
      const suf = m[1].slice(practiceName.length + 1);
      bl.push(`<a href="#${m[1]}">${esc(B_BLOCKS[suf] || textOf(m[2]).toLowerCase())}</a>`);
    }
    prax = bl.length ? `${items.length ? ' · ' : ''}Prax: ${bl.join(', ')}` : '';
  }
  return items.length || prax ? `<dt>V tejto kapitole</dt><dd class="inch">${items.join(' · ')}${prax}</dd>` : '';
}

/* title of a task (span.tt), used when two tasks of one part have the same number */
function unitTitle(el, html) {
  const tt = html.slice(el.openEnd, el.innerEnd ?? el.end).match(/<span class="tt">([\s\S]*?)<\/span>/);
  return tt ? textOf(tt[1]) : '';
}

/* label of a unit (task, exercise, section) that contains a link */
function unitLabel(el, html) {
  const inner = html.slice(el.openEnd, el.innerEnd ?? el.end);
  if (/\btask\b/.test(el.cls)) {
    const dl = attr(el.attrs, 'data-label');
    if (dl) return dl;
    const tn = inner.match(/<span class="tn">([\s\S]*?)<\/span>/);
    if (tn) {
      const t = textOf(tn[1]).replace(/[.:]\s*$/, '');
      if (/^S\d+$/.test(t)) return 'exam question ' + t.slice(1);        // tn S1, S2 … = exam questions
      if (/^D\d+$/.test(t)) return 'extra task ' + t.slice(1);            // tn D1, D2 … = extra tasks
      return t;
    }
    const m = el.id.match(/-u(\d+[a-z]?)$/); return m ? 'task ' + m[1] : el.id;
  }
  if (/\bxl-ex\b/.test(el.cls)) return 'spreadsheet';
  if (/\bcx\b/.test(el.cls)) { const tn = inner.match(/<span class="tn">([\s\S]*?)<\/span>/); return tn && /^\d+$/.test(textOf(tn[1])) ? 'question ' + textOf(tn[1]) : 'question'; }
  if (el.tag === 'h4') return textOf(inner);
  return el.id;
}

function usedHtml(ch, chs, html, idsByChapter, els) {
  const mine = idsByChapter.get(ch.name);
  const i = chs.indexOf(ch);
  const rows = [];
  for (const y of chs.slice(i + 1)) {
    if (ch.part === 'A' && y.part === 'B' && y.n === ch.n) continue;          // its own practice part
    const yEls = els.filter(e => e.start >= y.start && e.end <= y.end);
    const units = yEls.filter(e => /\b(task|xl-ex|cx)\b/.test(e.cls) && /^(div|section|li)$/.test(e.tag));
    const sections = yEls.filter(e => e.tag === 'h4');
    const body = html.slice(y.start, y.end);
    const gen = [];   // ranges of generated blocks inside y (to skip)
    for (const g of body.matchAll(/<!--\s*BEGIN (NAV|INCH|USED)-[^>]*?-->[\s\S]*?<!--\s*END \1-[^>]*?-->/g)) gen.push([y.start + g.index, y.start + g.index + g[0].length]);
    const hits = new Map();   // label key -> {href, label}
    let headerUse = false;
    for (const m of body.matchAll(/<a\b[^>]*\shref="#([^"]+)"/g)) {
      const at = y.start + m.index;
      if (gen.some(([a, b]) => at >= a && at < b)) continue;
      const id = decodeURIComponent(m[1]);
      if (!mine.has(id)) continue;
      const unit = units.filter(u => u.start <= at && at < u.end).pop();
      if (unit) { hits.set(unit.id, { href: unit.id, label: unitLabel(unit, html), title: unitTitle(unit, html) }); continue; }
      const head = html.slice(y.start, at).lastIndexOf('<div class="ch-head">');
      const headEnd = head >= 0 ? html.indexOf('</dl>', y.start + head) : -1;
      if (head >= 0 && at < headEnd) { headerUse = true; continue; }
      const sec = sections.filter(s => s.start <= at).pop();
      if (sec) hits.set(sec.id, { href: sec.id, label: unitLabel(sec, html) });
      else headerUse = true;
    }
    if (!hits.size && !headerUse) continue;
    const label = y.part ? `${partLabel(y)} · ${y.title}` : y.title;
    const vals = [...hits.values()], seen = new Map();
    vals.forEach(h => seen.set(h.label, (seen.get(h.label) || 0) + 1));
    vals.forEach(h => { if (seen.get(h.label) > 1 && h.title) h.label += ' · ' + h.title; });   // "Task 1" twice -> add the titles
    const parts = vals.map(h => `<a href="#${h.href}">${esc(shortTitle(h.label, 60))}</a>`);
    rows.push(`<li><a href="#${y.name}">${esc(label)}</a>${parts.length ? ' <span class="why">— ' + parts.join(', ') + '</span>' : ''}</li>`);
  }
  return rows.length ? `<dt>Used in</dt><dd><ul>${rows.join('')}</ul></dd>` : '';
}

function refresh(html) {
  const chs = chaptersOf(html);
  V3 = isV3Book(html, chs);
  const changes = [];
  const original = html;
  const blockOf = (s, name) => { const m = s.match(new RegExp(`<!--\\s*BEGIN ${name}\\s*-->([\\s\\S]*?)<!--\\s*END ${name}\\s*-->`)); return m ? m[1] : null; };
  for (let pass = 0; pass < 2; pass++) {          // second pass: positions shift after the first replacements
    const cur = chaptersOf(html);
    const els = elementsWithId(html);
    const idsByChapter = new Map(cur.map(c => [c.name, new Set(els.filter(e => e.start >= c.start && e.end <= c.end).map(e => e.id))]));
    // compute everything on the current text, then apply from the end so indexes stay valid
    const plan = [];
    for (const ch of cur) {
      const chHtml = html.slice(ch.start, ch.end);
      if (V3) {                                              // instructions v3: one line at the end of every part, no USED
        plan.push([`NAV-${ch.name}`, navHtmlV3(ch, cur, /\sid="slovnicek"/.test(html)), true]);
        if (ch.part === 'A' || !ch.part) plan.push([`INCH-${ch.name}`, inchHtmlV3(chHtml, ch, cur), true]);
        continue;
      }
      plan.push([`NAV-${ch.name}-T`, navHtml(ch, cur, 'T'), true]);
      plan.push([`NAV-${ch.name}-B`, navHtml(ch, cur, 'B'), true]);
      if (ch.part === 'B') continue;                              // a practice part has no chapter panel
      const pr = ch.part === 'A' ? cur.find(c => c.part === 'B' && c.n === ch.n) : null;
      plan.push([`INCH-${ch.name}`, inchHtml(chHtml, pr ? html.slice(pr.start, pr.end) : null, pr ? pr.name : null), true]);
      plan.push([`USED-${ch.name}`, usedHtml(ch, cur, html, idsByChapter, els), true]);
    }
    for (const [name, inner] of plan) {
      const r = setBlock(html, name, inner);
      html = r.html;
      if (pass === 1 && r.found && blockOf(original, name) !== inner) changes.push(name);
      if (pass === 0 && !r.found) changes.push(`missing marker ${name}`);
    }
  }
  return { html, chapters: chs.map(c => c.name), changes, v3: V3 };
}

/* ---------- the index ---------- */
function typeOf(el, inner) {
  const c = ' ' + el.cls + ' ', id = el.id;
  if (el.tag === 'section' && / (chapter|ch-a|ch-b|ch-c|ch-d|ch-t) /.test(c)) return 'chapter';
  if ((/^g-/.test(id) || /^D\d+-/.test(id)) && el.tag === 'tr') return 'glossary';
  if (/^vz-/.test(id) || (el.tag === 'tr' && /-f\d+$/.test(id))) return 'formula-sheet';
  if (el.tag === 'dfn' || /-def-/.test(id) || / def /.test(c)) return 'definition';
  if (/ formula /.test(c) || /-f\d+[a-z]?$/.test(id)) return 'formula';
  if (/ task /.test(c) || /-u\d+[a-z]?$/.test(id)) return 'task';
  if (/ (xl-ex|cx) /.test(c)) return 'exercise';
  if (/ ex /.test(c) || /-pr\d+[a-z]?$/.test(id)) return 'example';
  if (/^h[2-6]$/.test(el.tag)) return 'section';
  if (el.tag === 'figure') return 'figure';
  if (el.tag === 'table' || / tbl /.test(c)) return 'table';
  if (el.tag === 'section' || el.tag === 'nav' || el.tag === 'header') return 'block';
  return 'other';
}
function titleOf(el, inner, type) {
  let t = '';
  if (type === 'chapter') t = (inner.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/) || inner.match(/<span class="part-note">([\s\S]*?)<\/span>/) || [, ''])[1];
  else if (type === 'glossary') t = (inner.match(/<td\b[^>]*>([\s\S]*?)<\/td>/) || [, ''])[1];
  else if (type === 'task') t = (inner.match(/<span class="tt">([\s\S]*?)<\/span>/) || inner.match(/<p class="task-q"[^>]*>([\s\S]*?)<\/p>/) || [, inner.slice(0, 400)])[1];
  else if (/box/.test(el.cls)) t = (inner.match(/<p class="box-t"[^>]*>([\s\S]*?)<\/p>/) || [, inner.slice(0, 300)])[1];
  else if (type === 'figure') t = (inner.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/) || [, ''])[1];
  else if (type === 'exercise') t = (inner.match(/<p class="(?:xl-head|cx-q)"[^>]*>([\s\S]*?)<\/p>/) || [, ''])[1];
  else if (type === 'block') t = (inner.match(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/) || [, ''])[1];
  else t = inner.slice(0, 600);
  const dt = attr(el.attrs, 'data-title');
  t = dt || textOf(t);
  return t.length > 110 ? t.slice(0, 109).replace(/\s+\S*$/, '') + '…' : t;
}
function indexLines(file, html) {
  const book = path.basename(file).normalize('NFC');
  const lines = [];
  for (const el of elementsWithId(html)) {
    if (/^(script|style|svg|math)$/.test(el.tag)) continue;
    const inner = html.slice(el.openEnd, el.innerEnd ?? el.end);
    const type = typeOf(el, inner);
    lines.push([book, el.id, type, titleOf(el, inner, type)].join('\t'));
  }
  return lines;
}
function rebuildIndex(override = new Map()) {
  const files = fs.readdirSync(BOOKS).filter(f => f.endsWith('.html') && f !== 'index.html').sort((a, b) => a.localeCompare(b, require('./config.js').language));
  const out = ['# link_index.txt — every id in every book (Books/*.html)',
    `# built: ${stamp()}   node _system/links.js — do not edit by hand`,
    '# book<TAB>id<TAB>type<TAB>title   (typy: chapter, section, definition, formula, example, task, exercise, glossary, formula-sheet, figure, table, block, other)'];
  let n = 0;
  for (const f of files) {
    const key = f.normalize('NFC');
    const html = override.has(key) ? override.get(key) : fs.readFileSync(path.join(BOOKS, f), 'utf8');
    const l = indexLines(f, html); n += l.length; out.push(...l);
  }
  fs.writeFileSync(INDEX, out.join('\n') + '\n', 'utf8');
  return { books: files.length, ids: n };
}
function stamp() {
  const d = new Date(), p = x => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

module.exports = { elementsWithId, chaptersOf, refresh, indexLines, textOf, typeOf };

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args[0] === '--index') {
    const r = rebuildIndex();
    console.log(`links  index rebuilt: ${r.books} books, ${r.ids} ids -> ${path.relative(ROOT, INDEX)}`);
    process.exit(0);
  }
  const dry = args.includes('--check');
  const files = args.filter(a => !a.startsWith('--'));
  if (!files.length) { console.error('usage: node _system/links.js <book.html> [...] | --index | --check <book.html>'); process.exit(2); }
  const override = new Map();
  let problems = 0;
  for (const f of files) {
    const file = path.resolve(f);
    const html = fs.readFileSync(file, 'utf8');
    const r = refresh(html);
    const missing = r.changes.filter(c => c.startsWith('missing'));
    problems += missing.length;
    console.log(`links  ${path.relative(ROOT, file)} [${r.v3 ? 'v3' : 'v2'}]: ${r.chapters.length} chapters (${r.chapters.join(', ')}); ` +
      `${r.changes.filter(c => !c.startsWith('missing')).length} generated block(s) changed`);
    missing.forEach(m => console.log('  warn  ' + m));
    if (!dry && r.html !== html) fs.writeFileSync(file, r.html, 'utf8');
    override.set(path.basename(file).normalize('NFC'), r.html);
  }
  if (!dry) {
    const r = rebuildIndex(override);
    console.log(`links  index rebuilt: ${r.books} books, ${r.ids} ids (work copies included) -> ${path.relative(ROOT, INDEX)}`);
  }
  process.exit(0);
}
