export interface Task {
  id: string
  title: string
  description: string
  data: any
  criteria: string[]
  assignedLLMs: string[]
  phase: TaskPhase
  status: TaskStatus
  createdAt: Date
  deadline: Date
}

export enum TaskPhase {
  Created = 'created',
  Analysis = 'analysis',
  Debate = 'debate',
  Voting = 'voting',
  Completed = 'completed'
}

export enum TaskStatus {
  Pending = 'pending',
  InProgress = 'in_progress',
  Completed = 'completed',
  Failed = 'failed'
}
