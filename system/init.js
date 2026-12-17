#!/usr/bin/env node
'use strict';
/* Creates the folder layout of a StudyBook Builder installation (run once, from the folder that holds _system/):
 *   node _system/init.js --author "your-name" [--language sk]
 * Makes what is missing and never overwrites anything:
 *   Books/, Reference/, PastExams/, Extra/, _system/{tasks,backups,work}/, processed_files.txt, history_log.txt,
 *   _system/NOTES.md (from NOTES.template.md), _system/facts.md, _system/config.json (author, language),
 *   CLAUDE.md (from CLAUDE.template.md, if it is next to _system/ or in the repository's template/ folder).
 * Then it checks that the simulators are in place (_system/xlsim, _system/stsim). */
const fs = require('fs'), path = require('path');
const SYS = __dirname, ROOT = path.resolve(SYS, '..');
const args = process.argv.slice(2);
const arg = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const made = [];
const mk = d => { const p = path.join(ROOT, d); if (!fs.existsSync(p)) { fs.mkdirSync(p, { recursive: true }); made.push(d + '/'); } };
const put = (f, text) => { const p = path.join(ROOT, f); if (!fs.existsSync(p)) { fs.writeFileSync(p, text, 'utf8'); made.push(f); } };

['Books', 'Reference', 'PastExams', 'Extra', '_system/tasks', '_system/backups', '_system/work'].forEach(mk);
put('processed_files.txt', 'path\tsize\tmodified\tsha256\tprocessed\tstatus\tused_in\n');
put('history_log.txt', '');
put('_system/facts.md', '# Checked facts\n\n| fact | value | source | checked on | check again by |\n|---|---|---|---|---|\n');

const cfgFile = path.join(SYS, 'config.json');
let cfg = {}; try { cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8')); } catch (e) {}
if (arg('--author')) cfg.author = arg('--author');
if (arg('--language')) cfg.language = arg('--language');
fs.writeFileSync(cfgFile, JSON.stringify(Object.assign({ author: '', language: 'en', toolsBook: 'Tools.html', notSubjects: ['Reference', 'Books', '_system'], trackedExtra: ['PastExams', 'Extra'] }, cfg), null, 2) + '\n');

const notesT = path.join(SYS, 'NOTES.template.md');
if (fs.existsSync(notesT)) put('_system/NOTES.md', fs.readFileSync(notesT, 'utf8'));
for (const t of [path.join(ROOT, 'CLAUDE.template.md'), path.join(SYS, '..', 'template', 'CLAUDE.md'), path.join(SYS, 'CLAUDE.template.md')]) {
  if (fs.existsSync(t)) { put('CLAUDE.md', fs.readFileSync(t, 'utf8')); break; }
}

const have = f => fs.existsSync(path.join(SYS, f));
console.log(made.length ? 'Created: ' + made.join(', ') : 'Nothing to create — everything is in place.');
console.log('Author: ' + (cfg.author || '(none — set it with --author)') + ', language: ' + (cfg.language || 'sk'));
console.log('SheetLab, the Excel simulator (_system/xlsim): ' + (have('xlsim/src/xlsim-engine.js') ? 'OK' : 'missing — git clone https://github.com/skotytaka/sheetlab _system/xlsim'));
console.log('StatLab, the Stata simulator (_system/stsim): ' + (have('stsim/stsim-engine.js') ? 'OK' : 'missing (only needed for Stata courses) — git clone https://github.com/skotytaka/statlab _system/stsim'));
if (!fs.existsSync(path.join(ROOT, 'CLAUDE.md'))) console.log('Copy template/CLAUDE.md of the studybook-builder repository next to _system/ as CLAUDE.md and fill in its "About me" section.');
