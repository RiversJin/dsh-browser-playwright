/**
 * Model-facing browser delegation that is always continuable/background.
 *
 * Browser capabilities are installed by `browser-subagent` only during the
 * continuable child's unpublished setup.  Omitting a foreground switch keeps
 * the tool schema aligned with that security boundary: every accepted call
 * necessarily receives the child-only web surface before publication.
 */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-subagent'
import { defineTool } from '@deepseek-ai/dsh-tools'
import z from '@deepseek-ai/schemastery'
import { BROWSER_SUBAGENT_MARKER } from './subagent.ts'

export interface BrowserAgentToolConfig {
  provider: string
  toolName: string
  agentOptions?: {
    provider?: string
    model?: string
    maxTokens?: number
  }
  persona: string
  maxDepth: number
}

export const name = 'browser-agent-tool'
export const inject = ['tools', 'subagents', 'systemPrompt']

export const Config: z<BrowserAgentToolConfig> = z.object({
  provider: z.string().required(),
  toolName: z.string().default('browser_agent'),
  agentOptions: z.object({
    provider: z.string(),
    model: z.string(),
    maxTokens: z.number().step(1).min(1).max(Number.MAX_SAFE_INTEGER),
  }),
  persona: z.string().required(),
  maxDepth: z.natural().max(Number.MAX_SAFE_INTEGER).default(1),
})

export function apply(ctx: Context, config: BrowserAgentToolConfig): () => void {
  if (!config.persona.startsWith(BROWSER_SUBAGENT_MARKER + '\n')) {
    throw new Error(`browser-agent-tool: persona must start with ${BROWSER_SUBAGENT_MARKER}`)
  }

  const disposePrompt = ctx.systemPrompt.section({
    name: `tool:${config.toolName}`,
    order: 116.5,
    text: `Use ${config.toolName} for tasks that require fetching or interacting with web pages. It always starts an isolated browser worker in the background and returns a durable child id. Continue useful work while it runs; when it settles, the runtime sends a notice containing its final report.`,
  })

  const disposeTool = ctx.tools.register(defineTool({
    name: config.toolName,
    description: 'Delegate web fetching and browser interaction to an isolated browser worker. The worker always runs in the background; its final report arrives as a runtime notice.',
    parameters: {
      description: {
        type: 'string',
        required: true,
        description: 'A short 3-5 word description of the web task.',
      },
      prompt: {
        type: 'string',
        required: true,
        description: 'A self-contained web task with the URLs, observations, and action limits the worker needs.',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          kind: { type: 'string', required: true, const: 'continuable' },
          subagentId: { type: 'string', required: true },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: `started browser subagent ${value.subagentId}`,
      }],
    },
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      const parent = exec.agent
      if (parent === undefined) {
        throw new Error('browser-agent-tool requires a calling agent')
      }
      const started = await ctx.subagents.startContinuable({
        provider: config.provider,
        label: args.description,
        request: {
          prompt: [{ type: 'text', text: args.prompt }],
          parent,
          ...(config.agentOptions === undefined ? {} : { agentOptions: config.agentOptions }),
          persona: config.persona,
          toolFilter: { allow: [] },
          maxDepth: config.maxDepth,
        },
        signal: exec.signal,
      })
      return { kind: 'continuable' as const, subagentId: started.childId }
    },
  }))

  return () => {
    disposeTool()
    disposePrompt()
  }
}
