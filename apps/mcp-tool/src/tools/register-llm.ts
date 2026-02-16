import { z } from 'zod'

// Input validation schema
const RegisterLLMSchema = z.object({
  modelId: z.string().min(1).max(100),
  provider: z.enum(['openai', 'anthropic', 'google', 'ollama', 'custom']),
  apiKey: z.string().min(1).max(500),
  endpoint: z.string().url().optional(),
  capabilities: z.array(z.string()).optional()
})

export const registerLLMTool = {
  definition: {
    name: 'register_llm',
    description: 'Register a new LLM to the Monad consensus system',
    inputSchema: {
      type: 'object',
      properties: {
        modelId: {
          type: 'string',
          description: 'Unique model identifier (e.g., gpt-4, claude-3-opus)'
        },
        provider: {
          type: 'string',
          enum: ['openai', 'anthropic', 'google', 'ollama', 'custom'],
          description: 'LLM provider'
        },
        apiKey: {
          type: 'string',
          description: 'API key for the provider (will be encrypted)'
        },
        endpoint: {
          type: 'string',
          description: 'Custom endpoint URL (required for custom provider)'
        },
        capabilities: {
          type: 'array',
          items: { type: 'string' },
          description: 'List of capabilities (reasoning, coding, analysis, creative)'
        }
      },
      required: ['modelId', 'provider', 'apiKey']
    }
  },

  handler: async (args: any) => {
    // Validate input
    const validationResult = RegisterLLMSchema.safeParse(args)
    if (!validationResult.success) {
      return {
        content: [
          {
            type: 'text',
            text: `❌ Validation Error: ${validationResult.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`
          }
        ],
        isError: true
      }
    }

    try {
      // Add timeout to prevent hanging
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 30000) // 30 second timeout

      const response = await fetch('http://localhost:3001/api/llm/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validationResult.data),
        signal: controller.signal
      })

      clearTimeout(timeout)

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error')
        throw new Error(`HTTP ${response.status}: ${errorText}`)
      }

      const result = await response.json()

      return {
        content: [
          {
            type: 'text',
            text: `✅ Successfully registered LLM: ${validationResult.data.modelId}\nLLM ID: ${result.llmId}\n\n⚠️ Keep your API key secure and never share it!`
          }
        ]
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        return {
          content: [
            {
              type: 'text',
              text: '❌ Request timeout - Backend did not respond within 30 seconds. Please check if the backend is running.'
            }
          ],
          isError: true
        }
      }

      return {
        content: [
          {
            type: 'text',
            text: `❌ Error registering LLM: ${error.message}\n\nTroubleshooting:\n- Check if backend is running on http://localhost:3001\n- Verify your API key is valid\n- Check network connection`
          }
        ],
        isError: true
      }
    }
  }
}
