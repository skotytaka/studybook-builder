#!/usr/bin/env node
'use strict';
/* Builds the v3 design sample:  node _system/design/build_sample_v3.js
 *   sample-v3.html ← sample-v3-src.html with {{BOOK_CSS}} = book.css (BOOK-CSS 3.0).
 * The sample is a small, complete v3 book (cover, O predmete, Obsah, chapter 1 with A, B, C, D, chapter 2 without B,
 * full dictionary, formulas, sources, footer): it shows every component and is the fixture that
 * `node _system/links.js` and `node _system/check.js` must accept. The build also inserts the CODEX block and the
 * generated navigation (links.js refresh), so one command makes the whole sample. Test it with
 *   node _system/check.js _system/design/sample-v3.html     (expected: OK, one warning — no task list)
 * The v2 samples (sample.html, sample-excel.html, sample-odpisy.html) are built by build_sample.js with book_v2.css. */
const fs = require('fs'), path = require('path');
const D = __dirname;
const css = fs.readFileSync(path.join(D, 'book.css'), 'utf8');
if (!/^\/\* BEGIN BOOK-CSS 3\.\d+ \*\//.test(css) || !/\/\* END BOOK-CSS \*\/\s*$/.test(css)) throw new Error('book.css must be BOOK-CSS 3.x');
const B = require(path.join(D, '..', 'xlsim', 'src', 'blocks.js'));
let html = fs.readFileSync(path.join(D, 'sample-v3-src.html'), 'utf8').split('{{BOOK_CSS}}').join(css);
if (/\{\{[A-Z_]+\}\}/.test(html)) throw new Error('unfilled placeholder');
const author = require(path.join(D, '..', 'config.js')).author;              // the name of _system/config.json
if (author) html = html.split('your-name').join(author.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
if (/class="cx"/.test(html)) html = B.setBlock(html, 'CODEX', B.codexBlock());          // the checked question of the sample
html = require(path.join(D, '..', 'links.js')).refresh(html).html;                     // the generated navigation (NAV-X, INCH-X)
fs.writeFileSync(path.join(D, 'sample-v3.html'), html, 'utf8');
console.log(`sample-v3.html written (${Math.round(html.length / 1024)} KB), BOOK-CSS ${/BEGIN BOOK-CSS (\S+)/.exec(css)[1]}`);
