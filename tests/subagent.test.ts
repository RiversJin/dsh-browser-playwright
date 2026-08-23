import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Context } from '@deepseek-ai/cordis'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import BrowserRuntime from '../src/service.ts'
import {
  BROWSER_SUBAGENT_MARKER,
  installBrowserAgentTools,
  isBrowserSubagentDescriptor,
} from '../src/subagent.ts'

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

test('browser child tool surface includes lightweight fetch but no search, extraction, or evaluate', async () => {
  const root = new Context()
  await root.plugin(SystemPrompt)
  await root.plugin(ToolRuntime)
  await root.plugin(BrowserRuntime)

  installBrowserAgentTools(root, 30_000, 50_000)
  const names = root.tools.schemas().map(schema => schema.name)

  assert.equal(names.includes('web_fetch'), true)
  assert.equal(names.includes('web_search'), false)
  assert.equal(names.includes('browser_extract'), false)
  assert.equal(names.includes('browser_evaluate'), false)
  assert.equal(names.filter(name => name.startsWith('browser_')).length, 15)
})
