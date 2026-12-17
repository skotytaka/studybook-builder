# NOTES — how this installation works

Kept by Claude Code (see CLAUDE.md, "Records"). Short and true: rewrite what changed, delete what no longer holds;
history belongs in history_log.txt.

## Subjects
(one line per subject folder: name, colour scheme `data-pal`, lecturer's notation, exam rules worth remembering)

## Scripts
- `node _system/scan.js [--touch] [--json]` — inventory of the source files (NEW, CHANGED, MOVED, DUPLICATE, MISSING).
- `node _system/links.js <work copy>` — refreshes the generated navigation and rebuilds `_system/link_index.txt`; `--index` only the index.
- `node _system/check.js <work copy> [--replaced "note"]` — the checks of CLAUDE.md "check" (rules in the script's header).
- `python3 _system/kit/pwtest.py <book.html> [--pdf]` — the Chromium test (needs `pip install playwright` and `playwright install chromium`).
- `node _system/xlsim/src/blocks.js --update <book>` — inserts/refreshes the XLSIM, STSIM and CODEX blocks.
- `node _system/stsim/book.js --check <book>` — verifies the Stata exercises of a book.
- `python3 _system/stsim/build/make_data.py _system/stsim/stsim-data.js <workbook.xlsx> …` — embeds the workbooks a Stata course imports.
- `node _system/design/build_sample_v3.js` — rebuilds the sample book (`check.js` must accept it after every change of CSS or scripts).

## Never in a book — patterns for check.js
One per line: `- fail|warn[,notools][,noquote] \`/regex/flags\` — label`. Matched against the visible text (not scripts, styles,
`code`/`pre`, or the "My note" boxes). Use `(?<!\p{L})` … `(?!\p{L})` with the `u` flag instead of `\b` next to accented letters.
These patterns are for English books; for another language add translated patterns (keep the English ones).

<!-- BEGIN NEVER -->
- fail `/(?<!\p{L})Claude\w*/u` — a mention of Claude
- fail `/(?<![\p{L}\d])AI(?![\p{L}\d])/u` — a mention of AI
- fail `/artificial intelligence|language model|chatbot/iu` — a mention of AI
- fail,noquote `/(?<!\p{L})(my|mine|I've|I'm)(?!\p{L})/iu` — the writer speaks in the first person
- warn,noquote `/(?<![\p{L}-])I(?![\p{L}-])/u` — maybe the writer in the first person (or a Roman numeral, e.g. Type I error)
- fail `/(?<!\p{L})(I (calculated|computed|added|checked|chose|corrected|used|assumed|rounded))(?!\p{L})/iu` — the writer speaks in the first person
- fail `/what'?s new|recently added|newly added/iu` — "what's new"
- fail `/(?<!\p{L})(will be added|to be added|coming soon|in the next update|not yet processed|TODO|TBD|FIXME)(?!\p{L})/iu` — what changed, what is coming
- fail `/(?<!\p{L})(this book (was|is) (generated|created|made)|(generated|created) automatically|automatically (generated|created))/iu` — a note on how the book was made
- fail,notools `/[\p{L}\d_-]+\.(pdf|xlsx?|docx?|pptx?|dta|zip|csv|jpe?g|png)(?![\p{L}\d])/iu` — a file name
- fail `/(?<!\p{L})(Lectures|Practice|Seminars)\/\S+/iu` — a path
- fail `/(?<!\p{L})(slide|slides|page|pages|p\.|pp\.)\s*\d+/iu` — a slide or page reference
- fail `/(?<!\p{L})Sources?:\s*(lecture|seminar|exercise|collection|material|file|workbook|slide)/iu` — a source line naming course material
- fail `/(?<!\p{L})(cut[- ]off (text|task|photo)|illegible|(missing|lost) (page|pages|slide|slides)|last year'?s (lecture|slides))(?!\p{L})/iu` — a remark about the materials (belongs in the report)
- warn `/(?<!\p{L})(lecture|seminar|tutorial)\s+\d{1,2}(?![\d.,])/iu` — a lecture or seminar number in the text
<!-- END NEVER -->

## Conventions
- Part markers `<!-- BEGIN A3 --> … <!-- END A3 -->` for A, B, C, D of every chapter; blocks HEADER, COURSE, TOC, CHAPTERS, GLOSSARY,
  FORMULAS, SOURCES, FOOTER, XLSIM, STSIM, CODEX. Markup of every component: `_system/design/README.md`.
- Ids: parts `A3 B3 C3 D3`; sections `A3-2`; definition `A3-def-<slug>`; formula `A3-f1`; example `A3-pr1`; tasks `B3-u1`, `C3-u1`;
  exercises `B3-xl1` (Excel), `B3-st1` (Stata), `B3-cx1` (checked question); dictionary rows `D3-<slug>` and `g-<slug>`.

## Per-book notes

## Open questions for me
