'use strict'

const net = require('net')
const { spawn, spawnSync } = require('child_process')
const { loadDotEnv } = require('./lib/env')

loadDotEnv()

const PORT = Number(process.env.REDIS_PORT || 6379)
const DOCKER_CONTAINER = 'cdgs-redis'

function log(msg) {
  console.log(`[REDIS] ${msg}`)
}

function commandExists(cmd) {
  const probe = process.platform === 'win32' ? 'where' : 'which'
  const result = spawnSync(probe, [cmd], { stdio: 'ignore' })
  return result.status === 0
}

/**
 * Ordered list of ways to start Redis. The first one that launches wins.
 */
function buildCandidates() {
  const candidates = []

  if (process.env.REDIS_PATH) {
    candidates.push({
      label: `REDIS_PATH (${process.env.REDIS_PATH})`,
      cmd: process.env.REDIS_PATH,
      args: ['--port', String(PORT)],
    })
  }

  if (commandExists('redis-server')) {
    candidates.push({
      label: 'redis-server on PATH',
      cmd: 'redis-server',
      args: ['--port', String(PORT)],
    })
  }

  if (commandExists('docker')) {
    candidates.push({
      label: 'Docker (redis:7-alpine)',
      cmd: 'docker',
      args: ['run', '--rm', '--name', DOCKER_CONTAINER, '-p', `${PORT}:6379`, 'redis:7-alpine'],
    })
  }

  return candidates
}

function tryNext(candidates) {
  const candidate = candidates.shift()
  if (!candidate) {
    console.error(
      '[REDIS] No Redis runtime found. Install redis-server, install Docker, or set REDIS_PATH in .env to a redis-server binary.',
    )
    process.exit(1)
  }

  log(`Starting via ${candidate.label} on port ${PORT}...`)
  let handled = false
  const proc = spawn(candidate.cmd, candidate.args, { stdio: 'inherit' })

  proc.on('error', (err) => {
    if (handled) return
    handled = true
    console.warn(`[REDIS] ${candidate.label} failed to launch: ${err.message}`)
    tryNext(candidates)
  })

  proc.on('exit', (code) => {
    if (handled) return
    handled = true
    // Fast non-zero exit means the runtime is unusable; fall through to the next option.
    if (code && code !== 0 && candidates.length > 0) {
      console.warn(`[REDIS] ${candidate.label} exited with code ${code}; trying next option...`)
      tryNext(candidates)
    } else {
      process.exit(code ?? 0)
    }
  })

  const forward = (signal) => () => {
    if (!proc.killed) proc.kill(signal)
  }
  process.on('SIGINT', forward('SIGINT'))
  process.on('SIGTERM', forward('SIGTERM'))
}

const client = net.connect({ port: PORT }, () => {
  log(`Redis is already running on port ${PORT}.`)
  client.end()
  process.exit(0)
})

client.on('error', () => {
  log(`Redis is not running on port ${PORT}.`)
  tryNext(buildCandidates())
})
