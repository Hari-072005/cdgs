'use strict'

const fs = require('fs')
const path = require('path')

/**
 * Minimal .env loader for dev scripts (avoids a dotenv dependency at the root).
 * Existing process.env values always win.
 */
function loadDotEnv(envPath = path.resolve(__dirname, '..', '..', '.env')) {
  try {
    if (!fs.existsSync(envPath)) return
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
    for (const line of lines) {
      const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line)
      if (!match) continue
      const [, key, rawValue] = match
      if (process.env[key] !== undefined) continue
      let value = rawValue.trim()
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1)
      } else {
        // Strip inline comments for unquoted values
        const hash = value.indexOf(' #')
        if (hash !== -1) value = value.slice(0, hash).trim()
      }
      process.env[key] = value
    }
  } catch {
    // Best-effort only
  }
}

module.exports = { loadDotEnv }
