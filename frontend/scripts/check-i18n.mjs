import fs from 'node:fs'
import path from 'node:path'

const localesDir = path.resolve(import.meta.dirname, '..', 'src', 'i18n', 'locales')
const langs = ['en', 'hi', 'pa']

function flatten(obj, prefix = '') {
  const out = []
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      out.push(...flatten(v, next))
    } else {
      out.push(next)
    }
  }
  return out
}

const keysByLang = {}
for (const lang of langs) {
  const data = JSON.parse(fs.readFileSync(path.join(localesDir, `${lang}.json`), 'utf8'))
  keysByLang[lang] = new Set(flatten(data))
}

let failed = false
for (const a of langs) {
  for (const b of langs) {
    if (a === b) continue
    const missing = [...keysByLang[a]].filter((k) => !keysByLang[b].has(k))
    if (missing.length > 0) {
      failed = true
      console.error(`[i18n] Keys in ${a}.json missing from ${b}.json (${missing.length}):`, missing.slice(0, 15))
    }
  }
}

if (failed) process.exit(1)
console.log(`[i18n] All ${langs.length} locales match (${keysByLang.en.size} keys each).`)
