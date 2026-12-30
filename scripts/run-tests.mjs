#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const TEST_DIST_DIRS = [
  path.join(ROOT, '.test-dist', 'tests'),
  path.join(ROOT, '.test-dist', 'src', 'components', 'uprize', '__tests__'),
]
const LOADER = path.join(ROOT, 'scripts', 'test-loader.cjs')

function findTestFiles(dir) {
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...findTestFiles(full))
    else if (entry.isFile() && entry.name.endsWith('.test.js')) out.push(full)
  }
  return out.sort()
}

const files = TEST_DIST_DIRS.flatMap((d) => findTestFiles(d)).sort()
if (files.length === 0) {
  console.error(`No compiled test files found under ${TEST_DIST_DIRS.join(', ')}`)
  process.exit(1)
}

const res = spawnSync(process.execPath, ['--require', LOADER, '--test', ...files], {
  cwd: ROOT,
  stdio: 'inherit',
  env: { ...process.env },
})
process.exit(res.status ?? 1)
