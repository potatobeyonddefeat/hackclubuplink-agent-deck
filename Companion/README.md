# Virtual Agent Deck

From this directory, run `npm start` with Node.js 20 or newer. Open [127.0.0.1:4173](http://127.0.0.1:4173) in a browser. There are no packages to install.

## Try the queue

1. A1 starts out waiting for approval. Select A2 and click **Waiting** to put a second session in the queue.
2. Press the circular arrows on the deck. Focus moves to A1. Press again to return to A2. Both requests stay open.
3. Set A2 to **Completed** and press the arrows again. Only A1 needs attention now.

**Run demo** changes one session every 2.2 seconds. Choosing a state manually pauses playback. The reset button restores the three original sessions.

## Controls

Press **?** for the key map. The six frosted keys correspond to **1–6** on the keyboard. Click an empty key to add a session. Click the selected session in the list to inspect its history or remove it.

The cube key cycles the focus filter between all sessions, Claude Code and Codex. The silver dial sets effort for the selected session. The black dial scrolls the activity log. Drag or use the mouse wheel to turn either dial.

Use the **Connected** menu to simulate unplugging the deck. The demo keeps running on the host. Reconnecting restores the current state.

Everything runs in the browser. The session names and events are fixtures. The mic key and faders only change the simulation. Reloading clears all changes.

Run `npm test` to check the session model and queue.
