# StudyBook Builder

Turn your own course materials (lecture slides, seminar tasks, spreadsheets, data, Stata do-files) into **one interactive HTML textbook per subject** — and keep it up to date through the semester. Claude Code reads the new files in your study folder, writes the chapters, solves every seminar task, adds practice questions and a dictionary, checks everything with scripts and a browser test, and logs what it did.

**Live examples**

| | |
|---|---|
| 📘 [Sample book](https://skotytaka.github.io/studybook-builder/) | a small book with every component: theory, seminar, practice, dictionary, formulas, a checked question |
| 📊 [SheetLab – spreadsheet exercises in the browser](https://skotytaka.github.io/sheetlab/) | the spreadsheet exercises used in the books ([repository](https://github.com/skotytaka/sheetlab)) |
| 📈 [StatLab – statistics commands in the browser](https://skotytaka.github.io/statlab/) | Stata-style command exercises with interpretation ([repository](https://github.com/skotytaka/statlab)) |

> **For personal study only.** The books contain your lecturers' work. Make them for yourself; don't share or publish them. See [LEGAL.md](LEGAL.md).

## What a book looks like
Every chapter has four parts:

| Part | Content |
|---|---|
| **A · Theory** | the whole lecture as a textbook chapter: exam-ready definitions, every formula explained, worked examples, typical mistakes, summary |
| **B · Seminar** | every seminar task word for word with its tables, fully solved and interpreted; spreadsheet tasks in **SheetLab**, Stata-command tasks in **StatLab** |
| **C · Practice** | checked questions, own tasks with solutions, typical exam questions |
| **D · Dictionary** | the chapter's terms in your language and up to two more |

Plus: course plan, contents, full dictionary, formula sheet, literature. One self-contained HTML file per subject: works offline, on a phone, in dark mode and in print.

## What's in this repository

| Path | What it is |
|---|---|
| `template/CLAUDE.md` | the instructions for Claude Code — copy to your study folder and fill in "About me" |
| `template/PROJECT_INSTRUCTIONS.md` | a short version for a Claude Project (chatting about your books in the Claude app) |
| `system/` | the tools; becomes `_system/` in your study folder: `scan.js` (finds new and changed files), `check.js` (validates a book before it is published), `links.js` (navigation, link index), `init.js` (set-up), `kit/pwtest.py` (Chromium test), `design/` (stylesheet, sample, component guide) |
| `docs/` | the sample book (GitHub Pages) |

The two simulators live in their own repositories and are cloned into `_system/xlsim` and `_system/stsim` (the folder names the scripts expect): [SheetLab](https://github.com/skotytaka/sheetlab) and [StatLab](https://github.com/skotytaka/statlab).

## Set-up

You need: a study folder on your computer (a synced cloud folder such as Google Drive works), [Node.js](https://nodejs.org) 18 or newer, [Python 3](https://www.python.org) and [Git](https://git-scm.com). Optional, for the browser test: `pip install playwright` and `playwright install chromium`.

**1. Put the system into your study folder** (here called `University`):

```bash
cd University
git clone https://github.com/skotytaka/studybook-builder _setup
cp -r _setup/system _system                       # Windows PowerShell: Copy-Item -Recurse _setup\system _system
cp _setup/template/CLAUDE.md CLAUDE.md
git clone https://github.com/skotytaka/sheetlab _system/xlsim
git clone https://github.com/skotytaka/statlab _system/stsim   # only if a course uses Stata
node _system/init.js --author "your-name" --language sk
```
Then delete `_setup`, open `CLAUDE.md` and fill in **About me**. Put each subject's materials into its own folder (`Microeconomics/Lectures`, `Microeconomics/Practice` …).

**2. Choose how Claude Code runs** — both read the same `CLAUDE.md`:

### Option A · Claude app (subscription)
For a Claude Pro or Max plan; no API key, usage is part of the plan.
1. Install the [Claude desktop app](https://claude.com/download) and sign in.
2. Open the **Code** tab, choose your study folder and write `update`.
3. Claude Code plans the run, writes the books into `Books/` and reports what it did. Run `update` again whenever you add materials.

Details and alternatives (terminal, a cloud session with your folder connected): [docs/setup-app.md](docs/setup-app.md).

### Option B · API key (pay as you go)
For an [Anthropic Console](https://platform.claude.com) account: you pay per use and set your own spending limit.
1. Install Claude Code (Windows PowerShell `irm https://claude.ai/install.ps1 | iex`, macOS/Linux `curl -fsSL https://claude.ai/install.sh | bash`).
2. Create an API key in the Console, set a spend limit for its workspace, and store the key in the `ANTHROPIC_API_KEY` environment variable.
3. In your study folder run `claude`, approve the key, and write `update` (or run `claude -p "update"`).

Details, costs and safety of the key: [docs/setup-api.md](docs/setup-api.md).

## Languages
Everything ships in English: the instructions, the generated labels (Theory, Seminar, Practice, Dictionary …) and the simulators' panels. The books can be in any language: put yours in `CLAUDE.md` ("About me"), and on the first run Claude translates the labels, as `CLAUDE.md` ("First run") asks.

## Legal and good practice
Short version: the system is free to use (MIT). The **books you make are for you only**; your lecturers' materials stay in your study folder and are never shared, published or committed to Git; a book is a study aid, not work to hand in. Read [LEGAL.md](LEGAL.md).

## License
MIT — see [LICENSE](LICENSE). Microsoft and Excel are trademarks of the Microsoft group of companies; Stata is a registered trademark of StataCorp LLC; Claude is a trademark of Anthropic. This project is independent and not affiliated with, endorsed by or sponsored by any of them; the names are used only to say which programs it works with.
