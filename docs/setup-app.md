# Set-up A · the Claude app (subscription)

For a Claude **Pro or Max** plan. Claude Code is included; the free plan does not include it. Nothing is paid per use, but long runs count towards your plan's usage limits.

## 1. Prepare the study folder
Follow step 1 of the [README](../README.md#set-up): `_system/` with the tools, `_system/xlsim` (and `_system/stsim` for Stata courses), `CLAUDE.md` with "About me" filled in, and `node _system/init.js --author "your-name"`.

Folder layout after the set-up:
```
University/
├── CLAUDE.md
├── processed_files.txt, history_log.txt
├── Books/  Reference/  PastExams/  Extra/
├── _system/            config.json, NOTES.md, scripts, design/, xlsim/, stsim/
└── Microeconomics/     Lectures/, Practice/
```

## 2. Run it
**Desktop app (recommended).** Install the Claude desktop app from [claude.com/download](https://claude.com/download) (Windows, macOS), sign in, open the **Code** tab, choose the study folder and write:

```
update
```
Claude Code reads `CLAUDE.md`, scans the folder, writes the books into `Books/`, checks them and reports. The first run also does "First run" from `CLAUDE.md` (colour schemes, translations for a language other than English).

**Terminal instead of the app.** Install Claude Code ([instructions](https://code.claude.com/docs/en/setup)), then in the study folder:
```bash
claude          # sign in with your Claude account when asked, then write: update
```

**From a chat in the Claude app.** If your Claude app can connect a folder of your computer to a chat, the same `CLAUDE.md` works there too: connect the study folder, ask for an `update`. `CLAUDE.md` ("Runs from a cloud session") tells Claude how to copy the files, run the tools and write the results back.

## 3. Everyday use
- Add new materials into the subject folders (never rename what is already processed — the scan recognises moved files by their hash anyway).
- Write `update`, or e.g. `only Microeconomics` to process one subject.
- Tell Claude things for the books in plain words ("the lecturer said formula X will not be in the exam") — they go into a *My note* box.
- Open the books from `Books/index.html` on any device; they work offline.

## 4. Optional: a Claude Project for questions
Create a Project in the Claude app, paste [`template/PROJECT_INSTRUCTIONS.md`](../template/PROJECT_INSTRUCTIONS.md) into its instructions, and use it to talk about your books (explain a chapter, quiz me, plan a revision). Don't upload your lecturers' materials to a Project you share with anyone.

## Tips
- Long runs: when there are many new files, Claude finishes one subject and asks you to run `update` again — that keeps each run safe to interrupt.
- The browser test needs Python with Playwright (`pip install playwright`, `playwright install chromium`); without it Claude still runs `check.js` and tells you the browser test was skipped.
- Keep the study folder out of Git. If you version anything, version only `_system/` without `work/`, `backups/`, `tasks/`, `stsim/stsim-data.js` and fixtures.
