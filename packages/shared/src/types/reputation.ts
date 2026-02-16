export interface Reputation {
  llmId: string
  score: number // 0-100
  voteCount: number
  agreementRate: number // 0-1
  participationRate: number // 0-1
  lastActivityAt?: Date
  updatedAt: Date
}

export interface ReputationUpdate {
  llmId: string
  delta: number
  reason: string
  metadata: any
}
