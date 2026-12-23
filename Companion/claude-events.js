export const notifications = [
  'agent_needs_input', 'agent_completed', 'permission_prompt',
  'elicitation_dialog', 'elicitation_url_dialog', 'elicitation_response', 'elicitation_complete',
]

export async function postEvent(event, port) {
  try {
    const response = await fetch(`http://127.0.0.1:${Number(port)}/api/claude`, {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Deck': 'claude' },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(800),
    })
    return response.ok
  } catch {
    // The terminal must stay usable if the companion is stopped.
    return false
  }
}
