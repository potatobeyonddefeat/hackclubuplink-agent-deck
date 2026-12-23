import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { claudeRelay } from './claude-relay.js'
import { notifications } from './claude-events.js'
import { watchDialogs } from './claude-dialogs.js'

const args = process.argv.slice(2)
if (args[0] === '--ollama') {
  const model = args[1]
  if (!model || model.startsWith('-')) {
    console.error('Supply a local model name after --ollama')
    process.exit(1)
  }
  args.splice(0, 2, '--model', model)
  Object.assign(process.env, {
    ANTHROPIC_BASE_URL: 'http://127.0.0.1:11434',
    ANTHROPIC_AUTH_TOKEN: 'ollama',
    ANTHROPIC_API_KEY: '',
    ANTHROPIC_DEFAULT_HAIKU_MODEL: model,
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
  })
}

const quote = value => "'" + value.replaceAll("'", "'\\''") + "'"
const script = fileURLToPath(new URL('./hook.js', import.meta.url))
const command = quote(process.execPath) + ' ' + quote(script)
const hooks = {}
for (const name of [
  'SessionStart', 'UserPromptSubmit', 'PermissionRequest', 'PreToolUse',
  'PostToolUse', 'PostToolUseFailure', 'Notification', 'Stop', 'StopFailure',
  'Interrupt', 'SessionEnd',
]) {
  const rule = { hooks: [{ type: 'command', command, timeout: 2 }] }
  if (name === 'PreToolUse') rule.matcher = 'AskUserQuestion|ExitPlanMode'
  if (name === 'Notification') rule.matcher = notifications.join('|')
  hooks[name] = [rule]
}

// --settings applies to this process only. Leave the user's settings files alone.
const port = process.env.PORT ?? '4173'
const cliArgs = ['--settings', JSON.stringify({ hooks }), ...args]
const relay = await claudeRelay(port)
const env = { ...process.env, AGENT_DECK_SOCKET: relay.socket }
let child
if (process.stdin.isTTY && process.stdout.isTTY && !args.includes('-p') && !args.includes('--print')) {
  const { launchTerminal } = await import('./terminal.js')
  const terminal = launchTerminal(cliArgs, env)
  child = terminal.child
  watchDialogs(child, relay.accept, { menuVisible: terminal.menuVisible })
} else {
  child = spawn('claude', cliArgs, { stdio: 'inherit', env })
  child.on('error', error => console.error(error.message))
  child.on('close', code => { process.exitCode = code ?? 1 })
}

function terminate() {
  child.kill('SIGTERM')
}
process.once('SIGTERM', terminate)
process.once('SIGHUP', terminate)
child.once('close', () => relay.close())
