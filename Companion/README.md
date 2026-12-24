# Agent Deck companion

Use Node.js 20 or newer. Run `npm ci` once in this directory, then `npm start`. Open [the live deck](http://127.0.0.1:4173) in a browser.

The virtual deck follows the Rev B key layout. VOICE, FOCUS and PROFILE sit along the bottom. The upper knob previews live sessions and the lower knob scrolls the activity log. The browser enlarges the status display and labels the command keys for readability. See the [physical deck](../README.md#hardware) for the actual OLED and blank keycaps.

![Live view with four sample sessions, including two waiting and one stale](docs/live.png)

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
| The choice opens | Waiting for input |
| Choose Blue | Running, then Idle once the turn stops |
| Enter `/exit` | A1 clears |

The original terminal test used Claude Code 2.1.345 and Qwen 3.5 9B on Ollama. The screenshots here use sample sessions to show the revised layout. The last five events stay visible after exit.

## Focus a terminal

Start each launcher in its own macOS Terminal tab or window. Press a session key (1–6) to bring that tab forward, or use the circular arrows to cycle through sessions waiting for input. A status change alone never switches windows. Turn the upper dial to preview an occupied key, then click to focus it. If the preview ends, turn again to choose a session. The star opens history and the lower dial scrolls activity. Answer questions and permissions in the terminal.

The first press may ask for permission to control Terminal. If you declined it, check **System Settings → Privacy & Security → Automation** for the app running `npm start`. The launcher reports its process ID and terminal device to the local server. The server checks that they still match before selecting the tab. Neither value appears in the browser. Other terminals, tmux and screen get deck selection only.

For [Rev B](../Firmware/README.md#install) or the [one-key prototype](../Firmware/bench/README.md), set `DECK_PORT` to the board's USB serial device when starting the companion. Leaving it unset keeps the USB connection disabled. The provider filter applies to Focus on both the live web deck and Rev B. Direct session keys can still select any live tab.

## Check a menu

Open `/theme` in a session started by the launcher. The key should turn amber and join the waiting queue. Press Escape to return to the previous state. If another request still needs an answer, the key stays amber.

Claude Code can show a choice above the input bar while reporting the session as idle. The launcher looks for a selection arrow, numbered options or navigation hints, and an Enter/Escape footer. A match such as “Teach auto mode about your environment?” shows a purple **Menu** hint on an idle key. It stays out of the attention queue. A hook request or a waiting status from Claude Code takes priority. The screen check can miss other languages and layouts.

## Connect Codex

With the Codex CLI installed and signed in, run `npm run codex` from `Companion/`. To use another project, start in `Companion/` and run the launcher from that project.

```sh
launcher="$PWD/codex.js"
cd /path/to/project
node "$launcher"
```

In the terminal, enter `/plan` and ask “Use request_user_input to ask which LED color I prefer, Blue or Green. After I choose, reply only with the color.” In the original live test with Codex 0.180.0 and Claude Code 2.1.345, four presses of Focus selected A1, A2, A1 and A2. Choosing Blue in Codex left only Claude Code in the queue.

Use `/exit` to close the terminal. The socket in the reconnect command printed by Codex lasts only for that launch. To reopen the conversation, run `node "$launcher" resume <thread-id>` with the ID from the terminal.

## How updates work

The hook reads Claude Code's event on stdin and sends the session ID, project folder name, event name and relevant tool or notification identifiers to its launcher through a private socket. Prompts, answers, tool arguments and transcripts stay out of the companion. The hook returns no decisions.

For interactive sessions the launcher checks the child process’s status file four times a second. It keeps the visible terminal screen in memory with scrollback disabled and forwards input directly to Claude Code. Piped and print-mode commands use hooks alone.

The Codex launcher connects the standard terminal to its own [app-server](https://developers.openai.com/codex/app-server) through a private Unix socket. It follows the thread opened by the terminal and ignores temporary title threads. Approval requests, waiting flags and structured questions can all trigger Waiting. Conversation data passes through the launcher in memory. It doesn't record messages or send them to the deck.

Both launchers post their current state, provider, project folder name and previous slot to `/api/launcher` on every change and every two seconds. Each launch has its own ID and a sequence number so late updates can't undo a newer one. The server assigns up to six keys, keeps the last 200 activity entries in memory and streams snapshots over `/api/live/events`.

## Check recovery

Start the Claude Code launcher in two project folders and ask the LED question in each. With both questions open, pressing the circular arrows should alternate between A1 and A2 without answering either one. In the macOS test I checked the foreground app, window ID and selected tab's device after each of four presses. Terminal followed A2 → A1 → A2 → A1. Both questions stayed open.

- Restart the companion. Each launcher reports its current state and reclaims its previous key if it's free. Activity history starts over.
- Quit Claude Code. The launcher clears the key on process exit even if the CLI missed its final hook.
- Pause a launcher for more than eight seconds. Its key turns Stale and Focus skips it. The next heartbeat restores it. After a minute of silence the server frees the key.

Start a fresh launcher after upgrading. Older terminals that post directly to `/api/claude` have no heartbeat and will time out.

## Simulator

![Four rows of keys with both knobs beside the faders](docs/simulator.png)

In Simulator, the upper dial adjusts the selected session’s effort. Switch to Live to use it for browsing.

Open [Simulator](http://127.0.0.1:4173/?mode=simulator) to try the controls without a CLI. The simulator has its own sessions and queue. **Run demo** changes one session every 2.2 seconds. Choosing a state pauses playback. Reset restores the three samples.

Press **?** for the key map. Select A2 and click **Waiting**. A1 and A2 should both need attention. Press the circular arrows twice to switch between them, then set A2 to **Completed**. Only A1 should remain in the queue.

Use **Connected** to simulate unplugging the deck. Playback continues on the server. Reconnecting restores current state. The faders are local to the tab and leave system settings alone.

Run `npm test` to check the queue, hooks, HTTP endpoint and live stream. The HTTP tests use temporary loopback ports.
