'use strict'

const { spawn } = require('child_process')
const { loadDotEnv } = require('./lib/env')

loadDotEnv()

const port = process.env.PORT || '3000'
const domain = process.env.NGROK_DOMAIN

const args = ['http', `http://127.0.0.1:${port}`]
if (domain) {
  args.push(`--url=${domain}`)
  console.log(`[TUNNEL] Starting ngrok on reserved domain ${domain} -> :${port}`)
} else {
  console.log(
    `[TUNNEL] NGROK_DOMAIN is not set; ngrok will assign a random URL for :${port}.\n` +
      '[TUNNEL] Set NGROK_DOMAIN in .env to keep a stable GitHub webhook / OAuth callback URL.',
  )
}

const proc = spawn('ngrok', args, { stdio: 'inherit' })

proc.on('error', (err) => {
  console.warn(`[TUNNEL] ngrok is not available (${err.message}). Skipping tunnel; webhooks will not reach localhost.`)
  process.exit(0)
})

proc.on('exit', (code) => process.exit(code ?? 0))

const forward = (signal) => () => {
  if (!proc.killed) proc.kill(signal)
}
process.on('SIGINT', forward('SIGINT'))
process.on('SIGTERM', forward('SIGTERM'))
