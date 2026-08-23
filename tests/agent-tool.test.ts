import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Context } from '@deepseek-ai/cordis'
import { BROWSER_SUBAGENT_MARKER } from '../src/subagent.ts'
import { apply, type BrowserAgentToolConfig } from '../src/agent-tool.ts'

const config: BrowserAgentToolConfig = {
  provider: 'spawn',
  toolName: 'browser_agent',
  agentOptions: { provider: 'openai-codex', model: 'gpt-5.6-luna', maxTokens: 16384 },
  persona: BROWSER_SUBAGENT_MARKER + '\nBrowser worker',
  maxDepth: 1,
}

test('browser agent schema has no foreground escape hatch', async () => {
  let definition: any
  let request: any
  const ctx = {
    systemPrompt: { section: () => () => {} },
    tools: { register: (value: unknown) => { definition = value; return () => {} } },
    subagents: {
      startContinuable: async (value: unknown) => {
        request = value
        return { childId: 'child-1', messageId: 'message-1' }
      },
    },
  } as unknown as Context

  apply(ctx, config)
  const properties = definition.parameters.properties as Record<string, unknown>
  assert.deepEqual(Object.keys(properties).sort(), ['description', 'prompt'])

  const result = await definition.execute(
    { description: 'inspect page', prompt: 'Open https://example.com/' },
    { agent: {}, signal: new AbortController().signal },
  )
  assert.deepEqual(result, { kind: 'continuable', subagentId: 'child-1' })
  assert.equal(request.provider, 'spawn')
  assert.equal(request.request.persona, config.persona)
  assert.deepEqual(request.request.toolFilter, { allow: [] })
  assert.equal(request.request.maxDepth, 1)
})

test('browser agent requires the fail-closed persona marker', () => {
  const ctx = {} as Context
  assert.throws(
    () => apply(ctx, { ...config, persona: 'ordinary worker' }),
    /persona must start/,
  )
})
