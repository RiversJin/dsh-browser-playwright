import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BROWSER_SUBAGENT_MARKER, isBrowserSubagentDescriptor } from '../src/subagent.ts'

test('browser child marker requires continuable mode and an empty inherited tool allowlist', () => {
  assert.equal(isBrowserSubagentDescriptor({
    version: 2,
    mode: 'continuable',
    persona: BROWSER_SUBAGENT_MARKER + '\nBrowser worker',
    toolFilter: { allow: [] },
  }, BROWSER_SUBAGENT_MARKER), true)

  assert.equal(isBrowserSubagentDescriptor({
    version: 2,
    mode: 'continuable',
    persona: BROWSER_SUBAGENT_MARKER + '\nBrowser worker',
    toolFilter: { allow: ['bash'] },
  }, BROWSER_SUBAGENT_MARKER), false)

  assert.equal(isBrowserSubagentDescriptor({
    version: 2,
    mode: 'continuable',
    persona: 'ordinary child',
    toolFilter: { allow: [] },
  }, BROWSER_SUBAGENT_MARKER), false)
})
