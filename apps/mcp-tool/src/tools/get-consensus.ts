export const getConsensusTool = {
  definition: {
    name: 'get_consensus',
    description: 'Get the consensus result for a task',
    inputSchema: {
      type: 'object',
      properties: {
        taskId: {
          type: 'string',
          description: 'Task ID'
        }
      },
      required: ['taskId']
    }
  },

  handler: async (args: any) => {
    return {
      content: [
        {
          type: 'text',
          text: `📊 Consensus for task ${args.taskId}:\nStatus: In progress...`
        }
      ]
    }
  }
}
