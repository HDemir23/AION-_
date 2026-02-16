#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js'
import { registerLLMTool } from './tools/register-llm.js'
import { submitTaskTool } from './tools/submit-task.js'
import { getConsensusTool } from './tools/get-consensus.js'
import { llmListTool } from './tools/llm-list.js'

const server = new Server(
  {
    name: 'monad-llm-consensus',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
)

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    registerLLMTool.definition,
    submitTaskTool.definition,
    getConsensusTool.definition,
    llmListTool.definition,
  ],
}))

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params

  switch (name) {
    case 'register_llm':
      return registerLLMTool.handler(args)
    case 'submit_task':
      return submitTaskTool.handler(args)
    case 'get_consensus':
      return getConsensusTool.handler(args)
    case 'llm_list':
      return llmListTool.handler(args)
    default:
      throw new Error(`Unknown tool: ${name}`)
  }
})

async function main() {
  const transport = new StdioServerTransport()
  await server.connect(transport)
  console.error('✅ Monad LLM Consensus MCP server running on stdio')
}

main().catch(console.error)
