# Agent Deck companion

Use Node.js 20 or newer. Run `npm ci` once in this directory, then `npm start`. Open [the live deck](http://127.0.0.1:4173) in a browser.

## Connect Claude Code

With Ollama running and `qwen3.5:9b` installed, open a second terminal in this directory and run `npm run claude:local`. This starts Claude Code with the local model. To try it in an empty project instead, run these commands from `Companion/` in that terminal.

```sh
launcher="$PWD/claude.js"
project="$(mktemp -d)/deck-check"
mkdir "$project" && cd "$project"
node "$launcher" --ollama qwen3.5:9b --permission-mode manual --tools AskUserQuestion
```

For an existing Claude Code account, run `node "$launcher"` in the project instead. The launcher passes [hooks](https://code.claude.com/docs/en/hooks) through `--settings` for this session only. Starting `claude` directly won't register a session. The [Ollama option](https://docs.ollama.com/integrations/claude-code) sets the model endpoint for the child process to `127.0.0.1:11434`.

## Check A1

In Claude Code, enter “Use AskUserQuestion to ask which LED color I prefer, Blue or Green. After I choose, reply with only that color.”

| In the terminal | On the deck |
| --- | --- |
| Open the session | A1 appears idle |
| Submit the prompt | Running |
| The choice opens | [Waiting for input](docs/claude-waiting.png) |
| Choose Blue | Running, then Idle once the turn stops |
| Enter `/exit` | [A1 clears](docs/claude-exit.png) |

Both screenshots came from one run with Claude Code 2.1.345 and Qwen 3.5 9B on Ollama. The last five events stay visible after exit.

Keys 1–6 select sessions on the deck. The circular arrows cycle through sessions waiting for input. The star opens history and the black dial scrolls activity. Answer questions and permissions in Claude Code. The deck cannot approve, cancel or send prompts.

## Check a menu

Open `/theme` in a session started by the launcher. The key should turn amber and join the waiting queue. Press Escape to return to the previous state. If another request still needs an answer, the key stays amber.

Claude Code can show a choice above the input bar while reporting the session as idle. For interactive launches the wrapper uses a pseudo-terminal and checks the visible menu for a selection arrow, numbered options or navigation hints, and an Enter/Escape footer. This fallback recognizes English prompts like “Teach auto mode about your environment?” and can miss other layouts. Start a new session through the launcher after upgrading. Existing terminals cannot attach to it retroactively.

## How updates work

The hook reads Claude Code's event on stdin and posts a small JSON message to `/api/claude` on loopback. It sends the session ID, project folder name, event name and relevant tool or notification identifiers. Prompts, answers, tool arguments and transcripts stay out of the companion. The hook returns no decisions.

The launcher checks the child process’s status file in the Claude Code configuration directory four times a second. It also keeps the current terminal screen in memory with scrollback disabled. It forwards input directly to Claude Code. The screen check sends only a session ID and a dialog open or close event. The launcher writes no transcript. Piped and print-mode commands use hooks alone.

The server assigns up to six slots and streams snapshots over `/api/live/events`. Tabs share session state and reconnect after a reload. The server keeps this state and the last 200 activity entries in memory. A force-killed CLI can miss `SessionEnd` and leave a stale key. Restarting the server clears all slots. An open session can register again on its next prompt.

## Simulator

Open [Simulator](http://127.0.0.1:4173/?mode=simulator) to try the controls without a CLI. The simulator has its own sessions and queue. **Run demo** changes one session every 2.2 seconds. Choosing a state pauses playback. Reset restores the three samples.

Press **?** for the key map. Select A2 and click **Waiting**. A1 and A2 should both need attention. Press the circular arrows twice to switch between them, then set A2 to **Completed**. Only A1 should remain in the queue.

Use **Connected** to simulate unplugging the deck. Playback continues on the server. Reconnecting restores current state. The faders are local to the tab and leave system settings alone.

Run `npm test` to check the queue, hooks, HTTP endpoint and live stream. The HTTP tests use temporary loopback ports.
