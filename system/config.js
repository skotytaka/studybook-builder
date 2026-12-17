'use strict';
/* Settings shared by scan.js, check.js and links.js — read from _system/config.json (made at set-up).
 *   author       the name printed on every book (cover, footer, <meta name="author">); check.js requires it
 *   language     the books' language, BCP 47 (sorting of dictionaries and file lists): "sk", "cs", "en", "de" …
 *   toolsBook    file name of the shared tools book in Books/ (some checks are skipped for it)
 *   notSubjects  top-level folders that are not subjects (skipped by scan.js); add e.g. a copy of a program
 *   trackedExtra top-level folders that are not subjects but whose files are tracked as sources (past exams, notes) */
const fs = require('fs'), path = require('path');
const DEF = { author: '', language: 'en', toolsBook: 'Tools.html', notSubjects: ['Reference', 'Books', '_system'], trackedExtra: ['PastExams', 'Extra'] };
let C = {};
try { C = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8')); } catch (e) { /* defaults */ }
const cfg = Object.assign({}, DEF, C);
cfg.notSubjects = Array.from(new Set(DEF.notSubjects.concat(cfg.notSubjects || [])));
module.exports = cfg;
