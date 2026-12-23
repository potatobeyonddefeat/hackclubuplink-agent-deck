import { basename } from 'node:path'
import { text } from 'node:stream/consumers'

// Run as a Claude Code command hook. The companion only needs routing and status.
try {
  const input = JSON.parse(await text(process.stdin))
  const port = Number(process.env.AGENT_DECK_PORT ?? 4173)
  const event = {
    session_id: input.session_id,
    hook_event_name: input.hook_event_name,
    project: basename(input.cwd || process.cwd()).slice(0, 48),
    notification_type: input.notification_type,
    tool_use_id: input.tool_use_id,
  }
  if (input.hook_event_name === 'PreToolUse') event.tool_name = input.tool_name
  await fetch(`http://127.0.0.1:${port}/api/claude`, {
    method: 'POST',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json', 'X-Agent-Deck': 'claude' },
    body: JSON.stringify(event),
    signal: AbortSignal.timeout(800),
  })
} catch {
  // A stopped companion must not block a turn or answer a permission prompt.
}
