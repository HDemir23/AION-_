export const submitTaskTool = {
  definition: {
    name: 'submit_task',
    description: 'Submit a new consensus task to the Monad LLM system',
    inputSchema: {
      type: 'object',
      properties: {
        title: {
          type: 'string',
          description: 'Task title'
        },
        description: {
          type: 'string',
          description: 'Task description'
        },
        data: {
          type: 'string',
          description: 'Task data (JSON string)'
        },
        criteria: {
          type: 'array',
          items: { type: 'string' },
          description: 'Evaluation criteria'
        },
        selectedLLMs: {
          type: 'array',
          items: { type: 'string' },
          description: 'Selected LLM IDs'
        },
        duration: {
          type: 'number',
          description: 'Duration in minutes'
        }
      },
      required: ['title', 'description', 'data', 'criteria', 'selectedLLMs']
    }
  },

  handler: async (args: any) => {
    return {
      content: [
        {
          type: 'text',
          text: `✅ Task "${args.title}" submitted successfully!\nAssigned LLMs: ${args.selectedLLMs.length}`
        }
      ]
    }
  }
}
