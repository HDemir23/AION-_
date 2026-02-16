export const llmListTool = {
  definition: {
    name: 'llm_list',
    description: 'List all available LLMs in the consensus system',
    inputSchema: {
      type: 'object',
      properties: {
        filter: {
          type: 'string',
          enum: ['active', 'all'],
          description: 'Filter by status'
        }
      }
    }
  },

  handler: async (args: any) => {
    return {
      content: [
        {
          type: 'text',
          text: `🤖 Available LLMs:\n- gpt-4 (Reputation: 75/100)\n- claude-3-opus (Reputation: 82/100)\n- gemini-pro (Reputation: 68/100)`
        }
      ]
    }
  }
}
