# Wavedeck

[![CI](https://github.com/ImpGangBoss/wavedeck/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ImpGangBoss/wavedeck/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/ImpGangBoss/wavedeck)](https://github.com/ImpGangBoss/wavedeck/releases/latest)
[![Claude Code 2.1.333 or later](https://img.shields.io/badge/Claude_Code-%E2%89%A5_2.1.333-d97757)](#install)
[![MIT license](https://img.shields.io/github/license/ImpGangBoss/wavedeck)](LICENSE)
[![Reviewed on statuslin.es](https://statuslin.es/badge/mods/wavedeck.svg)](https://statuslin.es/mods/wavedeck?utm_source=readme-badge)
[![Listed on ClaudeMod](https://img.shields.io/badge/Listed%20on-ClaudeMod-10b981)](https://www.claudemod.com/mods/wavedeck)

**Know whether your Claude limit lasts until its reset, and when Claude is waiting for you.** Wavedeck is a live pane beside your Claude Code chat, in the terminal and in the desktop app.

![Wavedeck in six short scenes: a limit turns yellow and says about how many minutes it lasts, the agents of Claude and Codex in one list, the pane says that Claude waits for you, the same pane in the terminal, and nothing leaves your machine](docs/media/demo.gif)

<sub>A demo session, sped up; the panes are drawn by Wavedeck. The whole session [in the terminal](#what-you-see) and [in the desktop app](#in-the-desktop-app).</sub>

[Install](#install) · [What you see](#what-you-see) · [In the desktop app](#in-the-desktop-app) · [Reading the pane](#reading-the-pane) · [Options](#options) · [What it can reach](#what-it-can-reach) · [Troubleshooting](#troubleshooting)

- **Will my limit last?** Each limit shows where an even pace would be by now, and what you use ahead of it is yellow.
- **Is Claude waiting for me?** The pane says so at once; after 15 seconds you get a notification and a chime, unless you are looking.
- **What are my agents doing?** Every agent with its task, what it does right now, its time and tokens, and the runs of Codex and Gemini in the same list.
- **And the rest at a glance:** context, cost, git, permission checks, `dotnet` tests, memory, processor and graphics card.

**Nothing leaves your machine.** Wavedeck only watches: it calls no model, sends nothing over the network and masks credentials before it shows a command. [What it reads and runs](#what-it-can-reach) is listed in full, and the source is open.

Nothing to set up. Every number comes from a session event or a reading of your computer, and an estimate says that it is one.

## Install

Inside Claude Code 2.1.333 or later:

```
/plugin marketplace add ImpGangBoss/wavedeck
/plugin install wavedeck@wavedeck
/reload-plugins
/wavedeck
```

Git, tests, the computer and the chime on Windows and Linux need **Python 3.9 or newer** on the PATH, with nothing to install on top. Without it the rest of the pane works as usual.

### Icons

In a terminal Wavedeck starts with plain signs that work in every font; the desktop app needs nothing, its cards bring their own. The terminal pictures on this page use a free [Nerd Font](https://www.nerdfonts.com), which you install once:

1. **Windows:** `winget install DEVCOM.JetBrainsMonoNerdFont`<br>
   **macOS:** `brew install --cask font-jetbrains-mono-nerd-font`<br>
   **Linux:** unpack one from [nerdfonts.com](https://www.nerdfonts.com/font-downloads) into `~/.local/share/fonts`, then run `fc-cache -f`
2. Choose *JetBrainsMono Nerd Font* in your terminal's settings and open a new window.
3. Run `/wavedeck font`: if you see the sample pictures, set `icons` to `nerd` in `/config` and run `/reload-plugins`.

| Plain signs, any font | Nerd Font icons |
| --- | --- |
| ![The session rows with plain signs](docs/media/icons-plain.png) | ![The same rows with Nerd Font icons](docs/media/icons-nerd.png) |

## What you see

The same session in the terminal:

![The demo session in the terminal: a frame of characters whose light runs while Claude works and rests while it waits for you](docs/media/demo-terminal.gif)

Light glides along the frame while Claude works and rests when it does. Press a row marked ▸ and it unfolds:

![A press on Context unfolds what is free, the model's window and how often the session compacted](docs/media/unfolded.png)

### Will it last?

![Context at 75%; Claude's 5-hour limit at 31%, its 7-day limit in yellow at 88% with about 16 hours left; the limits of Codex and Gemini below](docs/media/limits.png)

Context is measured up to the point where Claude Code compacts it. The bright part of a bar is used. On the limits the white stroke is where an even pace would be by now, and the tinted part before it is what you can still use without going faster. What is used past it is yellow and the row has a warning sign: at this speed the limit ends before its reset, and from 50% the row says how long it lasts, `≈16 h left`. The reset stands beside that where there is room, else a press shows it. From 75% the whole line and its number are yellow, from 90% red; yellow without the sign is a limit that is high and still lasts until its reset.

### Who is working on what?

![Claude agents and Codex runs in one list, with their working time drawn on one shared axis](docs/media/agents.png)

Every agent has its task, when it ran, how long and with how many tokens. The runs of Codex and of Gemini's command line (Antigravity CLI, `agy`) in the same project are in the same list, on the same time axis, with the runs they started. Their limits stand in one table with Claude's, also while they do nothing; their runs leave the list 10 minutes after they end. A tool that is installed but has not told its limits yet is one quiet row, `Idle`, and a press says how to get them. A narrow window keeps a section for each tool.

### What did Claude ask for?

![The last calls as squares, one asking you and one denied](docs/media/checks.png)

How many calls went through, which one waits for you and what was denied. If you use an advisor agent, its last advice stays in view.

### Will the computer cope?

![RAM, free disk space, processor and graphics card with ten minutes of history](docs/media/computer.png)

Memory, processor and graphics card, with ten minutes of history on a scale from 0 to 100%, so two charts compare at a glance. A press on RAM gives what is committed, the video memory, the disks and the hungriest programs; video memory and a disk get rows of their own once they run short.

### And the rest

| Section | Shows |
| --- | --- |
| **Session** | context, limits, cost (the model and the cache in its details), branch, what is not committed or pushed |
| **Tests** | the last `dotnet test` run |
| **Log** | prompts, edits, agents, errors and denied calls; the small steps of one minute share a row where they fit |

What needs you stands at the top in red: a failed test, a limit, memory or a disk about to run out.

### Is Claude waiting for me?

![The heading in yellow: waits for you 0:40, for a permission](docs/media/waits.png)

When Claude waits for your permission or an answer, the heading turns yellow and says so at once, with how long it has waited, and the frame's light stops. After 15 seconds Wavedeck tells you by a notification and a short chime, so a session does not stand still while you are away. While you look at the window it stays quiet, and tells you as you look away (where the terminal reports its focus). It also tells you once when the 5-hour or 7-day limit, past half used, would run out before it resets at the pace of the last half hour. The frame has a switch for each (in the desktop app they stand under the cards): press `⊙ notify` or `♪ sound` to turn it off, again to turn it on. They stay as you leave them.

### Where did the usage go?

- **Context** unfolds into what fills it: messages, tools, MCP, memory files, as Claude Code estimates them.
- **5 hours** and **7 days** also give the pace of the last half hour, which catches a burst that the average over the window hides. A limit read more than 10 minutes ago says `as of` and its time: other sessions may have used more since. A gateway's spend limit has a row of its own.
- **Cost** is Claude's alone, with all its models and agents: Claude Code's own estimate at list prices, no bill. While a turn runs it says what that turn has cost so far. It unfolds into the last turns, each with its cost, length and edits; the tokens of the session for Claude, Codex and Gemini, each model apart, with their sum (those of Codex and Gemini are of every turn begun in this project since the session's first, also from another window); and how much of the input the prompt cache served, this session and last turn, until when the cache is warm and why it last missed.
- **An agent** unfolds into its share of the session's input tokens.
- **A run of Codex or Gemini** unfolds into its whole task, its tokens with the part the cache served, and the last five things it did, a failed one in red, and how full its context is.

## In the desktop app

![A demo session in the desktop app: three agents work and Codex, idle until then, reviews beside them; the 5-hour limit turns yellow as it runs ahead of an even pace, then Claude waits for a permission and the pane says so in yellow](docs/media/demo-desktop.gif)

<sub>The cards are laid out as the desktop app does it; the chat beside them is a sketch.</sub>

In Claude's desktop app the same pane is drawn as cards: rings for the context and the limits, smooth charts for the computer, and the light running round the first card while Claude works.

| Dark | Light |
| --- | --- |
| ![The cards in the dark palette: rings for Claude's context and limits, smaller ones for Codex and Gemini, one list of work, the computer and the log](docs/media/desktop.png) | ![The same cards in the light palette](docs/media/desktop-light.png) |

- **A press on a ring, a chart or a row unfolds it**, as in the terminal. What opens lights up whole under the pointer and shows a `›`.
- **On a ring or a bar the short line is where an even pace would be by now.** What is used past it is yellow; from 75% all of it is, from 90% red.
- **A wide pane** sets the cards in two columns; in a narrow one each ring becomes a bar as wide as the card; a minimised one becomes one small card.
- With a light theme in the app, set `palette` to `light` in `/config`.

## Reading the pane

- **Colours say whose a number is:** violet Claude, teal Codex, pink Gemini, blue the computer. Yellow is from 75% or faster than an even pace, red is from 90% or failed, green runs or passed.
- **Rows without ▸ already say everything.** A narrow pane has no room for the sign, its rows still open. With the keyboard: `ctrl+x tab` to the pane, then `tab` and `enter`.
- **What runs out or needs you has a warning sign too,** `!` among the plain signs, so nothing hangs on colour alone. A high limit that lasts until its reset has none.

It fits the window you have. In a low one the least important sections leave first and what runs stays; without fullscreen it is a summary of at most 8 rows above the prompt: what needs you, the context beside the 5-hour limit, the week beside git, a limit of Codex or Gemini from 75% or ahead of its pace, then the work that runs, with `+3 more running` where it cannot all fit.

| Dark | Light | Narrow |
| --- | --- | --- |
| ![The pane in the dark palette](docs/media/docked.png) | ![The pane in the light palette](docs/media/light.png) | ![The pane in a narrow window](docs/media/narrow.png) |

### In your language

The pane, the status line, the notifications and `/wavedeck` speak English, Ukrainian and Chinese: `language` in `/config` follows your system or picks one. Names that come from your session (tasks, files, branches) stay as they are.

| Українська | 中文 |
| --- | --- |
| ![The pane in Ukrainian](docs/media/uk.png) | ![The pane in Chinese](docs/media/zh.png) |

## Commands

| Command | Does |
| --- | --- |
| `/wavedeck` | opens the pane |
| `/wavedeck close` | closes it |
| `/wavedeck reset` | starts agents, checks, log and counts again |
| `/wavedeck font` | shows whether your font has the nicer icons, and how to get one that does |
| `/wavedeck limits` | asks Codex and `agy` for their limits now |
| `/wavedeck gemini` | brings Gemini's limits into the pane; `/wavedeck gemini off` undoes it |

## Options

In `/config`, or in your user `settings.json` under `pluginConfigs["wavedeck@wavedeck"].options`.

| Option | Default | Meaning |
| --- | --- | --- |
| `icons` | `plain` | `nerd` draws [Nerd Font](https://www.nerdfonts.com) icons; your terminal's font must have them. In Windows Terminal with a font of Windows itself, which has none, the plain signs stay |
| `palette` | `dark` | `light` for a light terminal or a light theme of the desktop app |
| `language` | `auto` | the pane's language: `en`, `uk` (Ukrainian), `zh-Hans` (Simplified Chinese); `auto` follows the system's, Traditional Chinese as Simplified. Log lines stay in the language they were written in |
| `motion` | `while-active` | `off` draws everything still |
| `paneColumns` | `66` | the width asked for beside the chat, 40 or more; Claude Code gives at most 45% of the window |
| `notify` | `waiting` | tells you when Claude has waited on you for 15 seconds; `waiting-and-done` also when a turn of a minute or more ends; `off` |
| `openOnStart` | `true` | opens the pane when a session starts |
| `statusLine` | `true` | the status line under the prompt, most urgent first: `waits for permission · ctx 36% · 5h 82% till 14:30 · 2 agents running`. The 7-day limit joins from 50%, a reset time from 50% used |
| `architectPattern` | `advisor\|architect` | agents whose name matches count as your advisor |
| `architectLabel` | `ADVISOR` | the advisor's name |
| `moments` | `true` | says in the log why the advisor was asked |
| `unity` | `false` | shows the Unity editor of the project: its state, script errors and the last test run |
| `codexLogs` | empty | only for your own launcher of `codex exec`: the folder in the project where it keeps the output as `<name>/*.log`; those runs get their names, also when they ran in another folder |

## Platforms

| | Windows | macOS | Linux |
| --- | --- | --- | --- |
| Session, agents, checks, log | yes | yes | yes |
| Git, tests, Codex, Gemini | yes | yes | yes |
| RAM, processor, disks, programs | yes | yes | yes |
| Commit or swap | commit | swap | swap |
| Graphics card | NVIDIA | no | NVIDIA |
| Chime | yes | yes | with `paplay`, `pw-play` or `aplay` |

Wavedeck is made and used on Windows. On macOS and Linux automated tests run its readers and draw the pane in a real session; reports from everyday use there are welcome.

## What it can reach

Wavedeck only watches. Every hook passes its event on unchanged: it never denies, rewrites or delays a tool call, a prompt or an agent. It calls no model and sends nothing over the network. `/wavedeck limits` has Codex (`codex app-server`) and `agy` (`agy usage`) ask for their own limits, which they do over the network with your sign-in; Wavedeck sees only the answer. It happens once each time you run the command, never by itself.

One thing it changes, and only when you run `/wavedeck gemini`: `agy` tells its limits to nobody but the command of its status line, so Wavedeck puts a small script into `~/.gemini/antigravity-cli` and names it in `settings.json` there. Your status line in `agy` stays as it is, and a command of your own there is never replaced. `/wavedeck gemini off` takes both away; run it before you uninstall Wavedeck.

Where Claude Code offers an event that only reports, Wavedeck takes that one: the session's state, the start of each run and each model response, the engine's own list of agents. It hooks an event that could refuse or change something only where nothing else tells the same exactly: tool calls, permission checks and compactions. That is why the mod's page lists those powers.

| It reads | For |
| --- | --- |
| tool calls, permission checks, agents and their answers, the start of your prompts | the pane and its log |
| context, cost and limits, as Claude Code reports them | the bars |
| `git` in the project, without taking its locks | branch, changes, commits to push |
| memory, processor, disks, the names of running programs | Computer |
| the font in the settings of Windows Terminal, if you use it | plain signs where the font has no icons |
| `~/.codex` session files, and the folder in `codexLogs` if you set it | Codex limits and runs |
| whether `codex` and `agy` are in the folders of your programs (`PATH`), once a minute | which of them the pane shows |
| the conversations of Antigravity CLI in `~/.gemini/antigravity-cli` | Gemini runs |
| with `/wavedeck gemini`: what `agy` gives the command of its status line, of which only the limits, your plan and the size of the model's context are kept | Gemini limits, how full a run's context is |
| with `unity` on: the project's test results and log (`Logs/Editor.log` in the project before the editor's own), and the [Unity MCP](https://github.com/CoplayDev/unity-mcp) bridge on this computer, if it runs | the Unity section |

While the pane is on screen, a Python script reads the computer every three seconds; it stops when the pane is closed. A notification goes through your own notification channel in Claude Code; a chime plays one of the plugin's own sounds, by Python on Windows and Linux, by Claude Code on macOS and by the desktop app where it shows the session. Credentials are masked before anything is shown or kept in the session. Between two readings the script keeps what it read of Codex's files, unmasked, in a file in your own folder for caches (`wavedeck` in `%LOCALAPPDATA%` on Windows, in `~/Library/Caches` on macOS, in `~/.cache` on Linux). Other people who use the computer cannot open it; its administrators can. You may delete the folder at any time. Session data ends with the session; only the last `dotnet test` result of a project is kept for the next one.

## Good to know

- **Context** is measured against the window Claude Code compacts in, as `/context` shows it, which can be smaller than the model's. The details of the row name the point of compaction.
- **Gemini's limits are as old as your last conversation opened in `agy`:** a run with `agy -p` has no status line and tells none. Codex tells its limits only while it works, and a reset it gives in between shows late. A limit's details say how old it is; `/wavedeck limits` brings fresh ones.
- **A limit past its reset** shows 0% and `reset` until the next reading.
- **`(estimated)` compactions:** under a Team or Enterprise login Claude Code does not tell mods about compactions, so Wavedeck counts them from the emptied context. 
- **The advisor's server-side advice is encrypted**, so the pane shows when it was asked, not what it said.

## Troubleshooting

- **No pane, or an empty one:** check that `claude --version` is 2.1.333 or later, then run `/reload-plugins` and `/wavedeck`. Below 144 columns Claude Code does not open a pane by itself; the command does.
- **In the desktop app only a row's name can be pressed:** its Claude Code is older than 2.1.352. Update the app and the whole row is the button.
- **Boxes instead of icons:** your terminal's font has no Nerd Font icons. Run `/wavedeck font`, or set `icons` to `plain`.
- **A drawing error:** the transcript has a line that starts with `wavedeck:`. Please open an issue with it.

## Develop

```sh
claude --plugin-dir .
claude plugin validate .
claude plugin test .
python tests/readers.py
python tests/codex_reading.py
```

See [CONTRIBUTING.md](CONTRIBUTING.md) and the [changelog](CHANGELOG.md).

## License

[MIT](LICENSE) © Vitalii Boiko.

Wavedeck is a fork of [Flightdeck](https://github.com/scasella/claude-flightdeck) © Stephen Casella. It keeps Flightdeck's careful collection of session events and draws a new pane on top. Use one of the two, not both: they watch the same events.
