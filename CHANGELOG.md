# Changelog

## 0.18.1

- **The cache is closed to other users of the computer.** Between two readings Wavedeck keeps what it read of Codex's files. The README said that only you can open that file, but on Windows it took its rights from the temporary folder, which other accounts may be allowed to read, and on Linux a file prepared by someone else under the same name would have been used. The cache is now in a folder of your own, `%LOCALAPPDATA%\wavedeck`, `~/Library/Caches/wavedeck` or `~/.cache/wavedeck`, open to you and the computer's administrators only. The old files are removed the first time the new version runs; the limits you asked for stay.
- **No half-written files are left behind** when a reading is stopped or two sessions write at once.

## 0.18.0

Limits are read at a glance in the terminal, and a narrow pane loses nothing that matters.

- **Bars in place of squares.** What is used is a bar that brightens to its end; a white stroke marks where an even pace would be by now, and the tinted part before it is what you can still use without going faster. The rings and bars of the desktop app show the same.
- **Yellow from 75%, red from 90%,** whatever the pace, in the terminal and on the cards. The warning sign is for a limit that will not last until its reset, or is red: yellow without it is high, but lasts.
- **How long a limit lasts stands beside its reset,** `≈51 min left → 19:40`, and other limits say in how long they reset where there is room.
- **What each agent does right now** stands after its name, for Claude, Codex and Gemini. A long path is cut from the left, so its file stays.
- **What the running turn has cost so far,** beside the cost of the session.
- **When the context will be compacted** at this pace, in its row, once less than 90 minutes are left.
- **The font is checked in Windows Terminal.** With `icons` on `nerd` and a font that has no such icons every sign was the same box; Wavedeck now reads the font's name in the terminal's settings and shows plain signs instead.
- **A narrow pane keeps what matters.** In the terminal the heading still says who waits for whom at 24 columns, and what asks you or was denied is never cut. In the desktop app a failed test comes before the passed ones, the gauges are bars as wide as the card, and the names of agents have more room.
- **Calmer charts.** The tall charts of the processor and the graphics card brighten with their height instead of being solid blocks, and headings fade into the frame.
- **A yellow limit of Codex or Gemini shows above the prompt too;** it did from 90% only.

## 0.17.1

- **Codex and Gemini stay on the pane while they do nothing.** Their limits stand beside Claude's all the time, not only while one of them works and for 10 minutes after; only their runs leave the list then.
- **A tool that is installed is shown before it has told its limits,** in the quiet row `Idle`; a press says that `/wavedeck limits` asks for them. Until now such a tool was nowhere on the pane.
- **How many tokens each tool and each model spent in this session,** in the details of Cost: Claude with its agents, Codex and Gemini, and all of them together. The count begins with the session's first turn after Wavedeck is loaded.
- **The cost says that it is an estimate and Claude's alone.** It stood beside the number of the main thread's requests only, though the sum has those of all agents too; that number is gone.
- **Codex that was removed leaves the pane** once its last reading of the limits is a week old.

## 0.17.0

Claude, Codex and Gemini share one pane: one table of limits, one list of work, and what does not work steps back.

- **One table of limits, one list of work.** Claude, Codex and Gemini had a section each, with the same rows again. Their limits now stand under each other, 5 hours beside 7 days where the window is wide enough, and all runs share one list that says whose each is. A window narrower than 60 columns or so, and VS Code, keep the sections.
- **A tool that does not work steps back.** Codex and Gemini are on the pane while they run and for 10 minutes after. Then both are one quiet row, `Idle`, with the fullest limit of each; a press shows all of them with their resets, and from 90% they warn as before.
- **Gemini's runs,** where its command line (Antigravity CLI, `agy`) works in the project: each conversation with its task, time and tokens, its subagents under it.
- **Gemini's limits, when you ask for them.** `/wavedeck gemini` has `agy` give them to a small script of Wavedeck through its status line, which stays as it is; `/wavedeck gemini off` undoes it. Nothing goes over the network. They are as old as the last conversation opened in `agy`, and the pane says how old; from 90% they warn like the others. A paid account has four: 5 hours and 7 days for Gemini, and the same for the Claude and GPT models in `agy`.
- **`/wavedeck limits` asks Codex and `agy` for their limits now,** once, and runs no model. Between two runs Codex tells nothing, so a limit that was reset early stood in the pane as used. What `agy` starts for this and leaves running, like your MCP servers, is stopped with it.
- **Rings for Codex and Gemini** in the desktop app, in the card of Claude's own and smaller; a narrow card keeps the bars. The limits agy has for Claude and GPT models stand below Gemini's as `Claude/GPT in agy`.
- **The computer's card is shorter:** memory, processor and graphics card stand side by side where they fit.
- **A limit that will not last till its reset says how long it does,** `≈16 h left`, from 50% on; a press shows the reset, and so does the warning at the top from 90%.
- **The log is shorter:** the small steps one agent makes in a minute share a row where they fit whole.
- **The name of failed work is red,** not only its sign.
- **Names in the log of the desktop app are whole** where they fit: `main` was cut to `m…` when nobody else wrote, and longer names had less room than the card has.
- **How full a run's context is** shows before its tokens: a small ring on the cards, the moon of the Context row in the terminal, wherever the tool says how much it holds.
- **Ahead of the pace is yellow in the terminal too,** from any level, as on the cards; it was from 75% only. In the first 2% of a window nothing is: a few requests there are always ahead.
- **A narrow card gives the names of runs the room** that the time lanes took.
- **The plan** stands in the details of a limit of Codex and Gemini, and a run of Gemini says how full its context is, once `agy` has told the model's size through `/wavedeck gemini`.
- **A run of Codex is named by its task,** not by its folder, and unfolds into how full its context is, its tokens and the part the cache served, and the last five things it did, a failed one in red. A run of Gemini unfolds into the same.
- **A long turn of Codex no longer shows as done while it runs.** Only the last 2 MB of its record were read, and a turn with pictures or long outputs is longer. The record is now read on from where the last reading ended.
- **A turn of Codex that failed is red and says why,** the limit it hit for one, and an aborted one is stopped; both were shown as done.
- **An old limit looks old.** In the terminal its bar is grey, as on the cards; one read more than an hour ago gives no forecast, as its pace says nothing of now; and its age is in hours up to two days.
- **The file the computer reader keeps between two readings** can be opened by you alone; on Linux other users of the computer could read it.

## 0.16.0

Wavedeck has a look of its own in Claude's desktop app, and the terminal's pane is calmer.

- **Cards in the desktop app.** The frame of characters fell apart there: parts of a row stood one under the other. The app now gets rounded cards: rings for the context and the limits, smooth charts, its own icons and text, in a dark and a light palette, down to a minimised pane. The light runs round the first card while Claude works and rests with `motion` off.
- **The whole row is the button** in the desktop app from Claude Code 2.1.352, and lights up from edge to edge; before that its name is.
- **Charts from 0 to 100%.** The tall charts of the processor and the graphics card share one scale. A peak that is over is no longer red: only a load that is high now is.
- **A warning has a sign,** not only a colour: what is high shows `!` in the place of its icon.
- **The legend is gone.** The pane says in words what it can, and the README the rest. The bottom of the frame keeps the switches.
- **Easier to read:** quiet words are lighter in the dark palette, and yellow stands further from red in the light one.
- **Chinese:** the permission checks are named 权限, and a reset's day and time are no longer cut.
- **A new icon:** a card filled by a wave, as full as a limit.

## 0.15.2

- **`engines` is out of plugin.json again**: the gallery at statuslin.es takes no plugin that has it. Wavedeck still needs Claude Code 2.1.333 or later; an older build says that its hooks module did not load, and Troubleshooting in the README says what to check.

## 0.15.1

Wavedeck asks Claude Code for fewer powers, and the pane shows what it showed before.

- **Events that only report, where Claude Code has them.** An event a mod hooks gives it the power to refuse or change what passes, whatever the hook does with it, and the mod's page at statuslin.es lists each such power. Wavedeck now hears the session's state by name instead of every session event, an advisor the API runs itself from each response's own record instead of every message added to the conversation, and a subagent from the start of its run and the engine's list of agents instead of its spawn. It no longer hooks the offer of agent types or the prompt. What is left are tool calls, permission checks and compactions, where no event tells the same exactly.
- **An advisor's consult keeps the times the API gives**, when it began and when its answer came, rather than when its rows were stored.
- **`matchDescriptions` is gone.** It needed the offer of agent types; the advisor is found by its name, as by default.
- **Claude Code 2.1.333 or later is stated in `engines`**, so an older build turns Wavedeck off whole rather than refusing its module. A workflow script's agents are not in the engine's list: they count as loops, not cards.
- README: a statuslin.es badge, and *What it can reach* says which events Wavedeck hooks and why.

## 0.15.0

Wavedeck tells you less while you look, and more before it is too late.

- **Quiet while you look.** A wait is told by notification and chime only when you are not looking at the window, and as soon as you look away; a terminal that does not report its focus is told as before.
- **A limit told before it runs out.** Once the 5-hour or 7-day limit is half used and the pace of its last half hour would end it before its reset, a notification says when, once for that window.
- **The last turns.** Cost unfolds into the turns before the last too, newest first: when each ended, its cost, length and edits.
- **Plain signs that do not look alike.** The column of the session had four circles; 5 hours is now an hourglass `⧖`, 7 days a grid `⊞` and the permission checks a flag `⚑`.
- **Chinese as Claude Code's own docs say it:** 成本 for the cost and 上下文窗口 for the context window, beside 代理 for an agent and token kept as it is.

## 0.14.0

Wavedeck speaks Ukrainian and Chinese, says each thing once, and moves only when there is something to see.

- **Ukrainian and Simplified Chinese.** A new option, `language` (`auto`, `en`, `uk`, `zh-Hans`), says every word of the pane, the legend, the status line, the notifications and the `/wavedeck` replies in that language; `auto` follows the system. Text is measured in terminal cells, so Chinese and emoji line up, and a long Chinese line wraps between its characters. Tests draw both languages at every width and fail on any English word left. The Chinese wants a native speaker's eye.
- **Each thing said once.** The model and the permission mode, which Claude Code shows below the prompt, are no longer rows: the model is in the details of Cost. Cost is one figure, with its requests in the details; Allowed shows the checks and what was denied. The computer is RAM, CPU and GPU, with what is committed, video memory, disks and the hungriest programs in the details of RAM until they run short. The project is in the details of Branch. The log no longer says that an agent started, and a wait no longer adds an alert to the yellow heading.
- **Calmer motion.** The frame's light stops while Claude waits on you, and is Claude's own hue (a gold and a pink light read as a warning and an error). `working` and the agents' lanes stand still; gauges stop their timers when still and breathe three times at 90%; a flash waits until you look. Empty bar cells and the greys are easier to tell apart, a square bar lights whole squares, and the log blanks a time and writer that repeat, except on the first row in sight.
- **The desktop app.** Signs stand in cells of their own in its face, the chime plays through its own player, and its widget keeps to its rows and is drawn still. Claude Code before 2.1.352 takes no box inside a button there: the signs then stay text, as on the terminal.
- **The strip above the prompt holds what a glance needs.** It showed the context beside the computer's committed memory and left the limits out. Now the context stands beside the 5-hour limit, the week (or a gateway's spend) beside git, then the work that runs; more of it than fits is counted as `+3 more running` instead of cut. The computer speaks there only through an alert.
- **At rest the heading says what still runs:** `idle · 2 agents running`, as the background work goes on while the main thread rests.
- **The README's pictures are drawn by the pane itself** (`tools/media/make.py`), so they show what the pane shows now, in both palettes and all three languages.
- **A status line that says what matters now.** Most urgent first: `waits for permission` while Claude waits on you, the context, the 5-hour limit with the time it starts anew once half is used, the 7-day limit from 50%, a gateway's spend, and the agents at work. Agents at rest are no longer counted there. It changes as soon as a wait starts or ends and as soon as the limits are read again.

## 0.13.1

- **Loads on older Claude Code again.** 0.13.0 named the `session.state` event, which Claude Code before 2.1.333 does not know, so those builds refused the whole plugin; the gallery at statuslin.es checks with such a build. Wavedeck now hears it through `session.*`, the way the mod API gives to span versions: before 2.1.333 the pane loads and goes without waits, from 2.1.333 on it is as in 0.13.0.

## 0.13.0

What users of such panes ask for most: to know when the session waits for them, and where the usage went.

- **Waits.** When Claude waits for your permission or an answer, the heading turns yellow and says so at once, with how long it has waited, instead of `working`. After 15 seconds the wait stands on top, and Wavedeck tells you by a notification and a short chime of its own. `notify` chooses when: `waiting` (the default), `waiting-and-done` for long turns too, or `off`.
- **Switches on the frame.** `✉ notify` and `♪ sound` by the legend turn the notification and the chime off and on with a press, and stay as you leave them.
- **Limits you can trust.** A limit read more than 10 minutes ago says `as of` and its time, since other sessions may have used more. Its details give the pace of the last half hour beside the one of the whole window, which catches a burst after a quiet hour. A gateway's spend limit has a row of its own.
- **What fills the context.** Context unfolds into its categories as Claude Code estimates them: messages, tools, MCP, memory files and more, the biggest first.
- **The cache.** Cost unfolds into how much of the input the prompt cache served this session and last turn, until when it is warm and why it last missed. An agent unfolds into its share of the session's input tokens.
- Claude Code 2.1.333 or later is needed: it is the first to tell mods whether the session works, waits or rests.

## 0.12.1

The pane is unchanged; the repository is easier to find and to help with.

- The plugin is found by more words: git, dotnet, VS Code, limits, the status line and permissions.
- A link to the repository shows the pane, on GitHub and wherever the link is shared.
- The README says at the top whether the checks pass, the latest release, the Claude Code it needs and the license.
- The plugin's own tests run on Windows too, where Wavedeck is made and used.
- A pushed tag `v<version>` releases itself, after all checks pass, with the notes of its section here. It stops if `plugin.json` names another version.
- Issues have forms: what is wrong asks for the `wavedeck:` line, the Claude Code version and where the session runs. A way to leak data goes to a private report.
- Pull requests carry the checklist of CONTRIBUTING.md, and the project has a code of conduct, the Contributor Covenant 3.0.

## 0.12.0

The first release as Wavedeck, a fork of [Flightdeck](https://github.com/scasella/claude-flightdeck) 0.6.2 by Stephen Casella.

- The pane is redrawn on one grid, with a thin frame along which light glides while Claude works.
- New sections: git, the last `dotnet test` run, the computer, and Codex where it is in use. Unity can be turned on with `unity`.
- A press on a row unfolds what stands behind it. Rows that already say everything are not buttons.
- `icons` chooses between plain signs and a Nerd Font, and `/wavedeck font` helps to get one; `palette` between dark and light.
- The pane opens in the VS Code extension too, where the session runs through the SDK with nobody at a prompt: `/wavedeck` is listed there, and the pane waits for the editor to attach.
- In VS Code, whose face is proportional, the pane is drawn for it: each section stands in a box the editor frames, in the section's colour; the columns line up as on the terminal; the name of a row is a button; charts are pictures; icons are plain signs there whatever `icons` says.
- A reading of the computer costs less. The graphics card is read every 9 seconds and its reading is held in between, as loading the NVIDIA driver alone takes about 22 MB and 30 ms. Python starts without `site`, and the reader parses its two options by hand. On Windows two readings in three now peak at about 19 MB instead of 41, and a reading takes 64 ms of processor time instead of 88.
- Claude Code 2.1.331 or later is needed.
- Flightdeck's collection of session events is kept, with its masking of credentials.

## Flightdeck, before the fork

### 0.6.2

- The panel below the agents, the turn receipt, keeps its connector when the agents draw as swimlanes or a card is expanded below them, rather than sitting flush against them. Stacked cards still lead into it with their own merge rail. ([#32](https://github.com/scasella/claude-flightdeck/pull/32), thanks @prabhuSub)
- More credentials are masked before anything is stored: AWS access key ids, Google API keys, JWTs, Atlassian API tokens, `ghu_` and `ghr_` GitHub tokens, PEM private keys, JSON-quoted keys (`{"password":"…"}`) and quoted flag values (`--password "two words"`). The start of your prompt in the session log, an agent's task and answer, and the architect's advice are masked too; until now only tool inputs were. ([#35](https://github.com/scasella/claude-flightdeck/pull/35), thanks @ai94iq)
- Masking takes time in proportion to the text. A long run such as `a.a.a.…` in a command made the URL-password pattern quadratic (1.6 s on 80,000 characters), inside the hooks a tool call waits on. That pattern now anchors on `://`, and the new JWT pattern starts only where a token can. ([#35](https://github.com/scasella/claude-flightdeck/pull/35), thanks @ai94iq)
- Text drawn from tools and agents, and an agent's task, lose their control bytes (ESC, the 8-bit CSI), so none can move the cursor or restyle the pane. ([#35](https://github.com/scasella/claude-flightdeck/pull/35), thanks @ai94iq)

### 0.6.1

- On Claude Code before 2.1.299 the pane no longer empties, session log and all, once the first prompt is sent. Since 0.5.1 the connectors between panels asked for `Text`'s monospaced face (`mono`), which Claude Code has only from 2.1.299, and the first connector is drawn when a turn starts. Flightdeck now asks for that face only where `$.session.version()` reports 2.1.299 or later. Older versions draw the connectors in the default face, so on a graphical surface a running connector's right end may jitter again, as before 0.5.1. ([#29](https://github.com/scasella/claude-flightdeck/pull/29); [#28](https://github.com/scasella/claude-flightdeck/issues/28), thanks @Bexxs75 for tracing it to 0.5.1)
- Flightdeck needs Claude Code 2.1.289 or later, and the README now says so; it said 2.1.287. Since 0.5.0 Flightdeck hooks `ui.fault`, to draw a connector or clock that faulted as plain text, and that event came in 2.1.289. On 2.1.287 and 2.1.288 the session says `flightdeck: hooks module did not load: … "ui.fault" is not an event` and nothing of Flightdeck runs. ([#30](https://github.com/scasella/claude-flightdeck/pull/30))
- CI runs `claude plugin validate` and the tests on that floor, 2.1.289, as well as on 2.1.309, so a prop or event newer than the floor fails CI instead of a session. The tests that check the connectors' monospaced face ask the engine running them whether it draws that face. ([#30](https://github.com/scasella/claude-flightdeck/pull/30))

### 0.6.0

- Under a Team or Enterprise login, or on a machine with managed settings, the session no longer shows `flightdeck: its session.append hook was skipped`. The hook now takes only the response rows it reads, not the attachment, hook-context and compaction rows that Claude Code's built-in guard keeps from user plugins. ([#21](https://github.com/scasella/claude-flightdeck/pull/21), thanks @jeanfbrito; [#23](https://github.com/scasella/claude-flightdeck/issues/23), thanks @guglielmo)
- README: Troubleshooting says what that guard costs Flightdeck. It never runs a user plugin's `classic.*` or `session.compact` hooks, so the permission mode shows only from a subagent's start. ([#23](https://github.com/scasella/claude-flightdeck/issues/23))
- Under that guard, compactions are estimated rather than left at zero. Claude Code reports no context fill until the first response after a compaction, so a main-loop request that finds none after a response came back counts as one. The main box marks the count `⟲~`, with `(estimated)` when there's room, and the log says `context compacted (estimated)`. Wherever `session.compact` runs, its count replaces the estimate. A rewind to the first prompt also counts. ([#23](https://github.com/scasella/claude-flightdeck/issues/23), thanks @guglielmo)
- A compaction that comes back skipped, vetoed by a plugin or a blocking `PreCompact` hook, is no longer counted in `⟲` or logged as `context compacted`: the conversation stays as it was. ([#26](https://github.com/scasella/claude-flightdeck/pull/26))

### 0.5.1

- The main box's `last req` line shows only the time to first token. Its tokens per second divided the reported output tokens, which include thinking, by the time from the first streamed piece, so when thinking wasn't streamed it read thousands of tokens a second. It is gone rather than wrong. ([#19](https://github.com/scasella/claude-flightdeck/pull/19))
- On the desktop app the connector between panels no longer jitters at its right end while work runs. It is drawn in the surface's monospaced face, where its dashes and moving dot are each one cell, and clipped at its width. In a terminal it looks the same. ([#19](https://github.com/scasella/claude-flightdeck/pull/19))

### 0.5.0

- The context gauge, its `tokens/window` and the status line's `ctx N%` measure against the compaction window when the session compacts in a smaller one than the model's, whether `autoCompactWindow` (global or per model) or Claude Code sets it. Auto-compaction runs a little before 100%, and the figure reads higher than Claude Code's own status-line percentage, which measures against the model's window. The window comes from a local `summary` breakdown (no request sent), read once per model. ([#9](https://github.com/scasella/claude-flightdeck/issues/9), thanks @DrWBlow)
- A subagent resumed with `SendMessage` runs again on its card: ◐ running from its next request, `resumed` in the log, and counted in the status line's `agents N/M`. Its clock still counts from the first spawn; the log's `done · …` times each run. A second spawn under the same id resumes the card rather than adding another. ([#8](https://github.com/scasella/claude-flightdeck/issues/8), thanks @momchilon; [#12](https://github.com/scasella/claude-flightdeck/pull/12), thanks @Alendro305)
- A subagent's turn start no longer logs its prompt as yours or resets the main turn's receipt.
- `paneColumns` sets the width the docked pane asks for (default 66, at least 40; Claude Code caps the dock at 45% of the terminal). ([#6](https://github.com/scasella/claude-flightdeck/issues/6), thanks @matheusmaais)
- The pane draws at its real width down to 24 columns, the narrowest dock Claude Code seats, instead of never narrower than 40, so a narrow desktop pane or terminal dock no longer has the right side of every box cut off. Below 40 columns the agents header, the lanes, other loops and the session log take shorter forms, and the gate's file, shell and other buttons wrap. From 40 columns up the pane draws as before.
- On the desktop app, lines of several colours stay on one line. They are rows of pieces a gap apart, as the session log's lines are, rather than nested Texts the desktop app wrapped; a piece that doesn't fit is left out, and the gate's totals fall back to numbers alone. In a terminal these lines read as before wherever they fit.
- On graphical surfaces (desktop, VS Code, mobile) the gate strip and the other rows of marks hold fewer marks, since a mark draws wider than a cell there, and still end on the newest; the legend keeps a row of air above the panels; the agents' time axis scales down to a narrow pane. ([#10](https://github.com/scasella/claude-flightdeck/pull/10), thanks @bhpdev1; also found in [#11](https://github.com/scasella/claude-flightdeck/pull/11) by @darrentmorgan)
- A draw that fails shows `draw failed (…)` in the pane instead of an empty box, and a surface module that faults, such as the cut-off `flightdeck: Client hooks/rail.tsx: …` line in the desktop app, is drawn as plain text on that surface while the rest keeps animating. ([#12](https://github.com/scasella/claude-flightdeck/pull/12), thanks @Alendro305; [#7](https://github.com/scasella/claude-flightdeck/issues/7), thanks @NathanAB)
- README: the `pluginConfigs` key is the plugin's id, `flightdeck@claude-flightdeck` when installed and `flightdeck` with `--plugin-dir`, and project settings aren't read ([#13](https://github.com/scasella/claude-flightdeck/issues/13), thanks @jangerhard). Troubleshooting notes that the VS Code extension may show no mod pane yet ([#5](https://github.com/scasella/claude-flightdeck/issues/5), thanks @jonathon-lawlor798). A statuslin.es badge ([#7](https://github.com/scasella/claude-flightdeck/issues/7)).
- CI runs `claude plugin validate`, the tests and `tsc` on every pull request and on `main`.

### 0.4.0

- The main box shows the time left until each rate-limit window resets (`5h ▰▱▱▱▱ 19% ↻3h10m`), from the `resetsAt` the session already reports. Below 56 columns the gauges stay as they were. ([#3](https://github.com/scasella/claude-flightdeck/pull/3), thanks @vihrea1337)
- The main box shows the last main-loop request's time to first token and decode speed (`last req  ttft 0.8s · 60 tok/s`), timed as its response streams past. ([#1](https://github.com/scasella/claude-flightdeck/issues/1))
- The session log has a one-row gap above it, in both layouts. ([#2](https://github.com/scasella/claude-flightdeck/issues/2))

### 0.3.2

- A background architect's advice is read from its `SubagentHandback` tool call, where the report actually arrives, with the hand-back text as a fallback. Bold markers no longer leak into the advice line.
- README: no longer promises that counters survive every update; a change to the state's shape may reset them once.

### 0.3.1

- The main box shows the model and effort as soon as a request starts, not after the first one finishes.
- Advice from a background architect agent (such as `fable-advisor`) now reaches the architect's `»` line; it arrives as a hand-back message, not as the agent's own answer.
- New README media showing the Flightdeck header; plainer wording about opening on start.
- More gate tests (24 in all).

### 0.3.0

First public release.

- Panels: main vitals (context, compactions, cost, rate limits), architect timeline, permission gate strip with per-family drill-down, agent cards and swimlanes, other loops, turn receipt, session log.
- Layouts: docked one- or two-column, and an 8-row inline summary for the main screen. Cards fall back to swimlanes when they don't fit.
- Theme colours by default, with a `pastel` palette option.
- Animated connectors and live clocks as surface modules, only while work flows.
- Works on the terminal, desktop app, VS Code and mobile surfaces.
- Config for the architect pattern, labels, panels, layout, card limit, motion, moments, palette, opening on start and the status line.
- `/clear` and `/flightdeck reset` start the pane fresh; reads tolerate missing or older fields.
