export interface A2AMessage {
  from: string
  to: string
  type: 'query' | 'response' | 'challenge' | 'consensus'
  taskId: string
  content: string
  data?: any
  metadata: {
    confidence?: number
    reasoning?: string
    timestamp: number
  }
}

export interface ConsensusResult {
  taskId: string
  finalDecision: any
  confidence: number
  agreementLevel: number
  votes: Vote[]
  reachedAt: Date
}

export interface Vote {
  llmId: string
  decision: string
  reasoning?: string
  confidence: number
  weight: number
  timestamp: Date
}
