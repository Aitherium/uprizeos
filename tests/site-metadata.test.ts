import test from 'node:test'
import assert from 'node:assert/strict'
import { buildSiteMetadata, UPRIZE_ORIGIN, FAIRIES_ORIGIN } from '../src/lib/site-metadata'

test('default and uprizeos surface emit UprizeOS OpenGraph/Twitter metadata without FAIRIES leakage', () => {
  for (const surface of [undefined, '', 'uprizeos']) {
    const meta = buildSiteMetadata(surface)
    const serialized = JSON.stringify(meta)

    assert.equal(meta.metadataBase?.toString(), `${UPRIZE_ORIGIN}/`)
    assert.equal(meta.title, 'UprizeOS — Sovereign Business OS & 10-Headed OccupySaaS Hydra')
    assert.equal(meta.openGraph?.siteName, 'UprizeOS')
    assert.equal(meta.openGraph?.url, `${UPRIZE_ORIGIN}/`)
    assert.ok(!serialized.includes('FAIRIES'), `unexpected FAIRIES in metadata for surface=${String(surface)}`)
    assert.ok(!serialized.includes('fairies.space'), `unexpected fairies.space in metadata for surface=${String(surface)}`)
    assert.ok(!serialized.includes('og-logo.png'), `unexpected FAIRIES og-logo.png in metadata for surface=${String(surface)}`)
  }
})

test('explicit fairies surface preserves FAIRIES OpenGraph/Twitter metadata', () => {
  const meta = buildSiteMetadata('fairies')
  assert.equal(meta.metadataBase?.toString(), `${FAIRIES_ORIGIN}/`)
  assert.equal(meta.openGraph?.siteName, 'FAIRIES')
  assert.equal(meta.openGraph?.url, `${FAIRIES_ORIGIN}/`)
})
