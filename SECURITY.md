# Security

Wavedeck observes your session and keeps short summaries of tool calls in session state. It makes no requests to the internet, calls no model and writes nothing outside its own cache file in the system's temporary folder. What it reads and which programs it runs is listed under "What it can reach" in the README.

If you find a way it could leak data, for example a credential format that `redact()` in `hooks/core.ts` misses, please report it privately through GitHub's **Security → Report a vulnerability** on this repository rather than in a public issue.
