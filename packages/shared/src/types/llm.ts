export interface LLMProvider {
  name: string
  model: string
  apiKey: string
  endpoint?: string
}

export interface LLMRegistration {
  id: string
  modelId: string
  provider: 'openai' | 'anthropic' | 'google' | 'ollama' | 'custom'
  endpoint?: string
  capabilities: string[]
  description?: string
  isActive: boolean
  reputation: number
}

export interface LLMResponse {
  llmId: string
  content: string
  confidence: number
  reasoning?: string
  timestamp: Date
}
