#!/usr/bin/env node
'use strict';
/*
 * scan — inventory of the source materials in University/
 *
 *   node _system/scan.js            report only
 *   node _system/scan.js --touch    report + refresh size/modified in processed_files.txt
 *                                   for files whose content did not change
 *   node _system/scan.js --json     machine readable output
 *
 * Reports: NEW, CHANGED, MOVED, DUPLICATE, MISSING, and changes in Reference/.
 * Ignored: ~$*, *.tmp, .DS_Store, desktop.ini, Thumbs.db, .keep, .gitkeep, .Rhistory,
 *          and the folders __pycache__/, .ipynb_checkpoints/ (and any folder starting with '.').
 * Not subject folders (skipped whole): Reference/, Books/, _system/ and the folders listed in _system/config.json "notSubjects".
 * Not subjects but tracked like source files (NEW/CHANGED/…): the folders in config.json "trackedExtra" (past exams, notes).
 * Paths are relative to University/, use "/" and are normalised to Unicode NFC.
 * Hashing (SHA-256) is done only for new paths and for files whose size or
 * modified time differs from the index — everything else is trusted.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT    = path.resolve(__dirname, '..');
const INDEX   = path.join(ROOT, 'processed_files.txt');
const REFIDX  = path.join(__dirname, 'reference_index.txt');
const CFG = require('./config.js');
const SKIP_TOP = new Set(CFG.notSubjects);        // not subjects (config.json)
const EXTRA_TOP = new Set(CFG.trackedExtra);       // not subjects, but their files are tracked in processed_files.txt
const IGNORE_NAMES = new Set(['.DS_Store', 'desktop.ini', 'Thumbs.db', '.keep', '.gitkeep', '.Rhistory']);
const IGNORE_DIRS  = new Set(['__pycache__', '.ipynb_checkpoints']);   // folders starting with '.' are skipped anyway
const TOP_FILES_OK = new Set(['processed_files.txt', 'history_log.txt', 'CLAUDE.md', '.gitignore']);

const args  = process.argv.slice(2);
const TOUCH = args.includes('--touch');
const JSONO = args.includes('--json');

const nfc = s => s.normalize('NFC');
const rel = p => nfc(path.relative(ROOT, p).split(path.sep).join('/'));
const stamp = ms => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const ignoredName = n => n.startsWith('~$') || n.endsWith('.tmp') || IGNORE_NAMES.has(n);
const sha256 = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

function walk(dir, out) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); }
  catch (e) { return out; }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { if (!e.name.startsWith('.') && !IGNORE_DIRS.has(e.name)) walk(full, out); }
    else if (e.isFile() && !ignoredName(e.name)) {
      const st = fs.statSync(full);
      out.push({ path: rel(full), size: st.size, modified: stamp(st.mtimeMs), full });
    }
  }
  return out;
}

/* ---------- the index ---------- */
const COLS = ['path', 'size', 'modified', 'sha256', 'processed', 'status', 'used_in'];
function readIndex() {
  const rows = new Map();
  let header = COLS.join('\t');
  if (!fs.existsSync(INDEX)) return { rows, header };
  const lines = fs.readFileSync(INDEX, 'utf8').split(/\r?\n/);
  if (lines.length && lines[0].startsWith('path')) header = lines.shift();
  for (const line of lines) {
    if (!line.trim()) continue;
    const f = line.split('\t');
    const r = {};
    COLS.forEach((c, i) => r[c] = (f[i] || ''));
    r.path = nfc(r.path);
    r.size = Number(r.size) || 0;
    rows.set(r.path, r);
  }
  return { rows, header };
}
function writeIndex(header, rows) {
  const body = [...rows.values()]
    .sort((a, b) => a.path.localeCompare(b.path, CFG.language))
    .map(r => COLS.map(c => String(r[c] ?? '')).join('\t'));
  fs.writeFileSync(INDEX, [header, ...body].join('\n') + '\n', 'utf8');
}

/* ---------- current files ---------- */
const subjects = fs.readdirSync(ROOT, { withFileTypes: true })
  .filter(e => e.isDirectory() && !e.name.startsWith('.') && !SKIP_TOP.has(e.name) && !EXTRA_TOP.has(nfc(e.name)))
  .map(e => nfc(e.name)).sort((a, b) => a.localeCompare(b, CFG.language));
const extras = fs.readdirSync(ROOT, { withFileTypes: true })
  .filter(e => e.isDirectory() && EXTRA_TOP.has(nfc(e.name))).map(e => e.name);

const current = [];
for (const s of subjects) walk(path.join(ROOT, s), current);
for (const s of extras) walk(path.join(ROOT, s), current);
current.sort((a, b) => a.path.localeCompare(b.path, CFG.language));

const strayTop = fs.readdirSync(ROOT, { withFileTypes: true })
  .filter(e => e.isFile() && !ignoredName(e.name) && !TOP_FILES_OK.has(e.name))
  .map(e => nfc(e.name));

/* ---------- classify ---------- */
const { rows, header } = readIndex();
const byHash = new Map();                       // sha -> indexed path
for (const r of rows.values()) if (r.sha256) byHash.set(r.sha256, r.path);

const NEW = [], CHANGED = [], MOVED = [], DUPLICATE = [], UNCHANGED = [], TOUCHED = [];
const seenHash = new Map();                     // sha -> first current path
const seenPaths = new Set();

for (const f of current) {
  seenPaths.add(f.path);
  const idx = rows.get(f.path);
  if (idx && idx.size === f.size && idx.modified === f.modified && idx.sha256) {
    UNCHANGED.push(f); seenHash.set(idx.sha256, f.path); continue;
  }
  f.sha256 = sha256(f.full);
  if (seenHash.has(f.sha256)) { f.duplicateOf = seenHash.get(f.sha256); DUPLICATE.push(f); continue; }
  seenHash.set(f.sha256, f.path);
  if (idx) {
    if (idx.sha256 === f.sha256) { UNCHANGED.push(f); TOUCHED.push(f); }
    else { f.was = idx.sha256; CHANGED.push(f); }
  } else {
    const old = byHash.get(f.sha256);
    if (old && !current.some(c => c.path === old)) { f.from = old; MOVED.push(f); }
    else if (old) { f.duplicateOf = old; DUPLICATE.push(f); }
    else NEW.push(f);
  }
}
const movedFrom = new Set(MOVED.map(m => m.from));
const MISSING = [...rows.keys()].filter(p => !seenPaths.has(p) && !movedFrom.has(p));

/* ---------- Reference/ ---------- */
const refDir = path.join(ROOT, 'Reference');
const refNow = fs.existsSync(refDir) ? walk(refDir, []) : [];
const refKnown = new Map();
if (fs.existsSync(REFIDX)) {
  for (const line of fs.readFileSync(REFIDX, 'utf8').split(/\r?\n/)) {
    if (line.startsWith('FILE\t')) {
      const f = line.split('\t');
      refKnown.set(nfc(f[1]), f[2]);
    }
  }
}
const REF = [];
for (const f of refNow) {
  const known = refKnown.get(f.path);
  const sha = sha256(f.full);
  if (!known) REF.push({ path: f.path, state: 'NEW', sha });
  else if (known !== sha) REF.push({ path: f.path, state: 'CHANGED', sha });
}
for (const p of refKnown.keys()) if (!refNow.some(f => f.path === p)) REF.push({ path: p, state: 'MISSING' });

/* ---------- apply --touch ---------- */
if (TOUCH && TOUCHED.length) {
  for (const f of TOUCHED) {
    const r = rows.get(f.path);
    r.size = f.size; r.modified = f.modified;
  }
  writeIndex(header, rows);
}

/* ---------- report ---------- */
const result = {
  scanned: current.length, subjects, new: NEW, changed: CHANGED, moved: MOVED,
  duplicate: DUPLICATE, missing: MISSING, unchanged: UNCHANGED.length,
  reference: REF, strayTopLevelFiles: strayTop, touched: TOUCH ? TOUCHED.map(f => f.path) : []
};
if (JSONO) { console.log(JSON.stringify(result, null, 2)); process.exit(0); }

const list = (title, arr, fmt) => {
  console.log(`${title} (${arr.length})`);
  if (!arr.length) console.log('  –');
  else arr.forEach(x => console.log('  ' + fmt(x)));
};
console.log(`scan  ${new Date().toISOString().slice(0, 16).replace('T', ' ')}  root: ${ROOT}`);
console.log(`subjects: ${subjects.length}  files found: ${current.length}  unchanged: ${UNCHANGED.length}\n`);
list('NEW', NEW, f => `${f.path}  (${f.size} B, ${f.modified})`);
list('CHANGED', CHANGED, f => `${f.path}  (${f.size} B, ${f.modified})`);
list('MOVED', MOVED, f => `${f.from}  ->  ${f.path}`);
list('DUPLICATE', DUPLICATE, f => `${f.path}  = ${f.duplicateOf}`);
list('MISSING', MISSING, p => p);
list('REFERENCE', REF, r => `${r.state}  ${r.path}`);
if (strayTop.length) list('TOP-LEVEL FILES (not in any subject folder)', strayTop, p => p);
if (TOUCH && TOUCHED.length) console.log(`\nindex: refreshed size/time for ${TOUCHED.length} unchanged file(s)`);
const work = NEW.length + CHANGED.length + MOVED.length + REF.length;
console.log(`\n=> ${work ? work + ' item(s) to process' : 'nothing new or changed'}`);
