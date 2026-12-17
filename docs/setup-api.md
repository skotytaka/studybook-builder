# Set-up B · an API key (pay as you go)

For an **Anthropic Console** account instead of a Claude subscription: you pay for what you use and control the spending yourself.

## 1. Account and key
1. Sign up at [platform.claude.com](https://platform.claude.com), add credit (billing).
2. **Set a limit first**: in the Console create a workspace for this project (e.g. "studybook-builder") and give it a spend limit (Workspaces → your workspace → Limits).
3. Create an API key in that workspace (API keys → Create key). Copy it once; you can't see it again.

## 2. Install Claude Code
| System | Command |
|---|---|
| Windows (PowerShell) | `irm https://claude.ai/install.ps1 \| iex` |
| macOS, Linux, WSL | `curl -fsSL https://claude.ai/install.sh \| bash` |
| Windows (WinGet) | `winget install Anthropic.ClaudeCode` |
| macOS (Homebrew) | `brew install --cask claude-code` |

Open a new terminal and check it with `claude --version`. On Windows, [Git for Windows](https://git-scm.com/downloads/win) is recommended. Official guide: [code.claude.com/docs/en/setup](https://code.claude.com/docs/en/setup).

## 3. Give Claude Code the key
Store the key in an environment variable, never in a file inside the study folder or a repository:

```powershell
# Windows (PowerShell) — for your user, then open a new terminal
setx ANTHROPIC_API_KEY "sk-ant-..."
```
```bash
# macOS / Linux — add to ~/.zshrc or ~/.bashrc
export ANTHROPIC_API_KEY="sk-ant-..."
```
On the first start Claude Code asks whether to use the key — approve it. (Alternatively run `claude`, choose the Console account in the login and sign in in the browser.)

## 4. Prepare the study folder and run
Follow step 1 of the [README](../README.md#set-up), then:

```bash
cd University
claude                      # interactive: write  update
claude -p "update"          # one run without the interactive window
claude -p "update, only Microeconomics"
```

## Costs
You pay per token of what Claude reads and writes. The expensive part is reading the materials: long PDFs, scanned slides (images) and big workbooks. To keep it down:
- process one subject at a time (`only <subject>`), and let a run stop after a subject when there are many new files (`CLAUDE.md` asks for that);
- don't put whole textbooks into the subject folders — only what the course gives you;
- watch the usage page of the Console after the first runs; the workspace limit stops spending at the amount you set.

## Keep the key safe
- Never paste the key into `CLAUDE.md`, a book, a chat or a repository. If it leaks, disable it in the Console at once and create a new one.
- Use one key for this project only, in its own workspace with its own limit.
