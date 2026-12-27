# Security

Wavedeck observes your session and keeps short summaries of tool calls in session state. It makes no requests to the internet (with `/wavedeck limits` Codex and Antigravity CLI make their own, once), calls no model and writes nothing outside its own folder for its cache, which is closed to other users of the computer, except when you run `/wavedeck gemini`: that puts a script and the limits, the plan and the context size it is given into the folder of Antigravity CLI, and names the script in the settings there. What it reads and which programs it runs is listed under "What it can reach" in the README.

If you find a way it could leak data, for example a credential format that `redact()` in `hooks/core.ts` misses, please report it privately through GitHub's **Security → Report a vulnerability** on this repository rather than in a public issue.
