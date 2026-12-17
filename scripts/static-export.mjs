#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const API_DIR = path.join(ROOT, 'src', 'app', 'api')
const API_BACKUP = path.join(ROOT, 'src', 'app', '_api_backup')
const OUT_DIR = path.join(ROOT, 'out')

if (!fs.existsSync(API_DIR) && fs.existsSync(API_BACKUP)) {
  fs.renameSync(API_BACKUP, API_DIR)
}

if (fs.existsSync(API_DIR) && fs.existsSync(API_BACKUP)) {
  console.error('Both src/app/api and src/app/_api_backup exist; resolve before running static-export.')
  process.exit(1)
}

const isPages = process.argv.includes('--pages')
let movedApi = false
try {
  if (fs.existsSync(API_DIR)) {
    fs.renameSync(API_DIR, API_BACKUP)
    movedApi = true
  }
  const env = {
    ...process.env,
    STATIC_EXPORT: 'true',
    ...(isPages
      ? {
          GITHUB_PAGES: 'true',
          NEXT_PUBLIC_IS_STATIC_EXPORT: 'true',
          NEXT_PUBLIC_BASE_PATH: process.env.NEXT_PUBLIC_BASE_PATH ?? '/uprizeos',
        }
      : {
          NEXT_PUBLIC_IS_STATIC_EXPORT: process.env.NEXT_PUBLIC_IS_STATIC_EXPORT || 'false',
        }),
  }
  const res = spawnSync('npx', ['next', 'build'], {
    cwd: ROOT,
    env,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })
  if (res.status !== 0) {
    process.exit(res.status ?? 1)
  }
  if (!fs.existsSync(path.join(OUT_DIR, 'index.html'))) {
    console.error('Static export finished without out/index.html')
    process.exit(1)
  }
  fs.writeFileSync(path.join(OUT_DIR, '.nojekyll'), '')
  console.log(`Static export ready at ${OUT_DIR}`)
} finally {
  if (movedApi && fs.existsSync(API_BACKUP) && !fs.existsSync(API_DIR)) {
    fs.renameSync(API_BACKUP, API_DIR)
  }
}
