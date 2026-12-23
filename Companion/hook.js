import { postEvent } from './claude-events.js'
import { basename } from 'node:path'
import { text } from 'node:stream/consumers'

// Run as a Claude Code command hook. The companion only needs routing and status.
try {
  const input = JSON.parse(await text(process.stdin))
  const event = {
    session_id: input.session_id,
    hook_event_name: input.hook_event_name,
    project: basename(input.cwd || process.cwd()).slice(0, 48),
    notification_type: input.notification_type,
    tool_use_id: input.tool_use_id,
  }
  if (input.hook_event_name === 'PreToolUse') event.tool_name = input.tool_name
  await postEvent(event, process.env.AGENT_DECK_PORT ?? 4173)
} catch {
  // Ignore malformed input and return no hook decision.
}
