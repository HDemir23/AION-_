import { FastifyInstance } from 'fastify'
import { consensusCoordinator } from '../services/consensus/coordinator-v2.js'
import { openRouterService } from '../services/llm/openrouter.js'
import { providerRegistry } from '../services/llm/providers.js'
import { nadFunService } from '../services/token/nadfun-service.js'
import { tokenEconomicsService } from '../services/token/token-economics-service.js'
import { validateBaseUrl, sanitizeError, isValidAddress } from '../utils/security.js'
import { prisma } from '../lib/prisma.js'

export async function routes(fastify: FastifyInstance) {
  // Health check
  fastify.get('/health', async () => {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      services: {
        consensus: consensusCoordinator.getAllTasks().length > 0 ? 'active' : 'ready',
        openrouter: openRouterService.getAvailableModels().length > 0 ? 'connected' : 'ready',
      },
    }
  })

  // Task endpoints
  fastify.get('/api/tasks', {
    config: {
      rateLimit: { max: 30, timeWindow: '1 minute' },
    },
    schema: {
      description: 'Get all tasks',
      tags: ['Tasks'],
      querystring: {
        type: 'object',
        properties: {
          limit: { type: 'number', default: 10 },
          status: { type: 'string', enum: ['pending', 'in_progress', 'completed', 'failed'] }
        }
      },
    },
  }, async (request) => {
    const query = request.query as { limit?: number; status?: string }
    const limit = Number(query.limit) || 50

    let tasks = consensusCoordinator.getAllTasks()

    if (query.status) {
      tasks = tasks.filter(t => t.status === query.status)
    }

    // Sort by creation date, newest first
    tasks.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

    return {
      tasks: tasks.slice(0, Math.min(limit, 100)),
      total: tasks.length,
    }
  })

  fastify.get('/api/tasks/:id', {
    config: {
      rateLimit: { max: 30, timeWindow: '1 minute' },
    },
    schema: {
      description: 'Get task by ID',
      tags: ['Tasks'],
    },
  }, async (request) => {
    const params = request.params as { id: string }

    // Try memory first
    let task = consensusCoordinator.getTask(params.id)
    let analyses = consensusCoordinator.getTaskAnalyses(params.id)
    let votes = consensusCoordinator.getTaskVotes(params.id)
    let debateMessages = consensusCoordinator.getTaskDebateMessages(params.id)
    let consensus = consensusCoordinator.getTaskConsensus(params.id)

    // Fallback to DB if not in memory
    if (!task) {
      const dbTask = await prisma.task.findUnique({
        where: { id: params.id },
        include: {
          assignedLLMs: true,
          analyses: true,
          votes: true,
          debateMessages: { orderBy: { round: 'asc' } },
          consensus: true,
        },
      })

      if (!dbTask) {
        const error = new Error('Task not found') as any
        error.statusCode = 404
        throw error
      }

      task = {
        id: dbTask.id,
        title: dbTask.title,
        description: dbTask.description,
        data: dbTask.data,
        criteria: dbTask.criteria,
        phase: dbTask.phase,
        status: dbTask.status,
        assignedLLMs: dbTask.assignedLLMs.map((a: any) => a.llmId),
        createdAt: dbTask.createdAt,
        deadline: dbTask.deadline,
      } as any

      analyses = dbTask.analyses.map((a: any) => ({
        taskId: a.taskId, llmId: a.llmId, reasoning: a.reasoning,
        confidence: a.confidence, decision: a.decision, submittedAt: a.submittedAt,
      }))

      votes = dbTask.votes.map((v: any) => ({
        taskId: v.taskId, llmId: v.llmId, decision: v.decision,
        reasoning: v.reasoning || '', confidence: v.confidence, submittedAt: v.votedAt,
      }))

      debateMessages = dbTask.debateMessages.map((m: any) => ({
        taskId: m.taskId, llmId: m.llmId, round: m.round,
        content: m.content, referencedLlms: m.referencedLlms, submittedAt: m.submittedAt,
      }))

      consensus = dbTask.consensus ? {
        taskId: dbTask.id,
        finalDecision: dbTask.consensus.finalDecision,
        confidence: dbTask.consensus.confidence,
        agreementLevel: dbTask.consensus.agreementLevel,
        phaseResults: { analysis: analyses, voting: votes },
        reachedAt: dbTask.consensus.reachedAt,
      } : undefined
    }

    return {
      task,
      analyses,
      votes,
      debateMessages,
      consensus,
    }
  })

  fastify.post('/api/tasks', {
    config: {
      rateLimit: { max: 5, timeWindow: '1 minute' },
    },
    schema: {
      description: 'Create new task',
      tags: ['Tasks'],
      body: {
        type: 'object',
        required: ['title', 'description', 'criteria', 'assignedLLMs'],
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          criteria: { type: 'array', items: { type: 'string' } },
          data: { type: 'object' },
          assignedLLMs: { type: 'array', items: { type: 'string' } },
          deadline: { type: 'string', format: 'date-time' },
          customApiKey: { type: 'string', description: 'Optional custom OpenRouter API key for paid models' },
          providerKeys: { type: 'object', description: 'Per-model API keys: { "provider::modelId": "key" }', additionalProperties: { type: 'string' } },
          providerBaseUrls: { type: 'object', description: 'Per-model base URLs for custom providers', additionalProperties: { type: 'string' } },
          burnTxHash: { type: 'string', description: 'AION burn transaction hash (from burnForTask)' },
          userAddress: { type: 'string', description: 'User wallet address' },
        },
      },
    },
  }, async (request) => {
    const body = request.body as any

    // Require API key — users must provide their own key for LLM execution
    if (!body.customApiKey && (!body.providerKeys || Object.keys(body.providerKeys).length === 0)) {
      const err = new Error('API key required. Provide customApiKey (for OpenRouter models) or providerKeys (per-model keys).') as any
      err.statusCode = 400
      throw err
    }

    // Verify burn transaction if configured
    if (body.burnTxHash && body.userAddress && tokenEconomicsService.verifyEnabled) {
      const verification = await tokenEconomicsService.verifyBurnTransaction(body.burnTxHash, body.userAddress)
      if (!verification.verified) {
        const err = new Error(`Burn verification failed: ${verification.error}`) as any
        err.statusCode = 400
        throw err
      }
    }

    try {
      const task = await consensusCoordinator.createTask({
        title: body.title,
        description: body.description,
        criteria: body.criteria || [],
        data: {
          ...body.data || {},
          burnTxHash: body.burnTxHash || null,
          userAddress: body.userAddress || null,
        },
        assignedLLMs: body.assignedLLMs || [],
        deadline: body.deadline ? new Date(body.deadline) : undefined,
        customApiKey: body.customApiKey,
        providerKeys: body.providerKeys,
        providerBaseUrls: body.providerBaseUrls,
      })

      return {
        success: true,
        task,
      }
    } catch (error) {
      const err = new Error('Failed to create task') as any
      err.statusCode = 500
      throw err
    }
  })

  // Burn quote — how much AION a user needs to burn for a task
  fastify.get('/api/tasks/burn-quote/:address', {
    schema: {
      description: 'Get AION burn amount for task creation (applies stake discount)',
      tags: ['Tasks'],
      params: { type: 'object', properties: { address: { type: 'string' } }, required: ['address'] },
    },
  }, async (request) => {
    const { address } = request.params as { address: string }
    if (!isValidAddress(address)) {
      const err = new Error('Invalid Ethereum address') as any
      err.statusCode = 400
      throw err
    }
    return await tokenEconomicsService.calculateTaskBurnAmount(address)
  })

  // LLM endpoints
  fastify.get('/api/llms', {
    schema: {
      description: 'Get available LLM models',
      tags: ['LLMs'],
    },
  }, async () => {
    // Strip apiKey from all model objects to prevent key leakage
    const stripKey = (m: any) => { const { apiKey, ...safe } = m; return safe; }
    const models = openRouterService.getAvailableModels().map(stripKey)
    const free = openRouterService.getFreeModels().map(stripKey)
    const paid = openRouterService.getPaidModels().map(stripKey)
    const custom = openRouterService.getCustomModels().map(stripKey)

    return {
      models,
      free,
      paid,
      custom,
      providers: providerRegistry.listProviders(),
      total: models.length,
    }
  })

  // API key validation — validates user-provided or system API key
  fastify.post('/api/llms/validate', {
    config: {
      rateLimit: { max: 10, timeWindow: '1 minute' },
    },
    schema: {
      description: 'Validate an OpenRouter API key',
      tags: ['LLMs'],
      body: {
        type: 'object',
        properties: {
          apiKey: { type: 'string', description: 'API key to validate (uses system key if omitted)' },
        },
      },
    },
  }, async (request) => {
    const body = request.body as any
    const key = body?.apiKey || process.env.OPENROUTER_API_KEY || ''
    return await openRouterService.validateApiKey(key)
  })

  // Fetch available models from OpenRouter (live)
  fastify.get('/api/llms/fetch', {
    config: {
      rateLimit: { max: 5, timeWindow: '1 minute' },
    },
    schema: {
      description: 'Fetch live model list from OpenRouter',
      tags: ['LLMs'],
    },
  }, async () => {
    try {
      const response = await fetch('https://openrouter.ai/api/v1/models', {
        headers: { 'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY || ''}` },
      })
      const data = await response.json() as any
      const models = (data.data || []).map((m: any) => ({
        id: m.id,
        name: m.name,
        provider: m.id.split('/')[0],
        isFree: m.pricing?.prompt === '0',
        contextLength: m.context_length,
      }))
      return { models, total: models.length }
    } catch (error) {
      return { models: [], error: sanitizeError(error) }
    }
  })

  // Add custom model
  fastify.post('/api/llms/custom', {
    config: {
      rateLimit: { max: 10, timeWindow: '1 minute' },
    },
    schema: {
      description: 'Add a custom LLM model',
      tags: ['LLMs'],
      body: {
        type: 'object',
        required: ['provider', 'modelId'],
        properties: {
          provider: { type: 'string', description: 'Provider ID: anthropic, openai, ollama, or custom name' },
          modelId: { type: 'string', description: 'Model identifier (e.g. claude-sonnet-4-20250514)' },
          name: { type: 'string', description: 'Display name' },
          apiKey: { type: 'string', description: 'API key for this provider' },
          baseUrl: { type: 'string', description: 'Custom base URL (required for ollama/custom)' },
        },
      },
    },
  }, async (request) => {
    const body = request.body as {
      provider: string
      modelId: string
      name?: string
      apiKey?: string
      baseUrl?: string
    }

    // SSRF protection: validate custom base URLs
    if (body.baseUrl) {
      const urlCheck = validateBaseUrl(body.baseUrl);
      if (!urlCheck.valid) {
        return { success: false, error: `Invalid base URL: ${urlCheck.error}` };
      }
    }

    try {
      // Optional: test connection before adding
      if (body.apiKey || body.provider === 'ollama') {
        const test = await openRouterService.testProvider({
          provider: body.provider,
          modelId: body.modelId,
          apiKey: body.apiKey,
          baseUrl: body.baseUrl,
        })
        if (!test.success) {
          return {
            success: false,
            error: `Connection test failed: ${test.error}`,
          }
        }
      }

      const model = openRouterService.addCustomModel({
        provider: body.provider,
        modelId: body.modelId,
        name: body.name,
        baseUrl: body.baseUrl,
      })

      return { success: true, model }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  })

  // Test provider connection
  fastify.post('/api/llms/test', {
    config: {
      rateLimit: { max: 10, timeWindow: '1 minute' },
    },
    schema: {
      description: 'Test connection to a provider',
      tags: ['LLMs'],
      body: {
        type: 'object',
        required: ['provider', 'modelId'],
        properties: {
          provider: { type: 'string' },
          modelId: { type: 'string' },
          apiKey: { type: 'string' },
          baseUrl: { type: 'string' },
        },
      },
    },
  }, async (request) => {
    const body = request.body as {
      provider: string
      modelId: string
      apiKey?: string
      baseUrl?: string
    }

    // SSRF protection
    if (body.baseUrl) {
      const urlCheck = validateBaseUrl(body.baseUrl);
      if (!urlCheck.valid) {
        return { success: false, error: `Invalid base URL: ${urlCheck.error}` };
      }
    }

    return await openRouterService.testProvider(body)
  })

  // List supported providers
  fastify.get('/api/providers', {
    schema: {
      description: 'List supported LLM providers',
      tags: ['LLMs'],
    },
  }, async () => {
    return { providers: providerRegistry.listProviders() }
  })

  // Stats endpoint
  fastify.get('/api/stats', {
    schema: {
      description: 'Get system statistics',
      tags: ['Health'],
    },
  }, async () => {
    const tasks = await consensusCoordinator.getAllTasks()
    const models = openRouterService.getAvailableModels()
    const completedTasks = tasks.filter(t => t.status === 'completed')

    // Try on-chain totalBurned, fallback to estimate
    let totalTokensBurned: string | number
    if (tokenEconomicsService.isConfigured) {
      totalTokensBurned = await tokenEconomicsService.getTotalBurned()
    } else {
      totalTokensBurned = completedTasks.length * 100 // 100 AION per task estimate
    }

    const failedTasks = tasks.filter(t => t.status === 'failed')
    const inProgressTasks = tasks.filter(t => t.status === 'in_progress')
    const successRate = tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 0

    // Phase distribution from current tasks
    const phaseDistribution: Record<string, number> = {}
    for (const t of tasks) {
      const phase = (t as any).phase || 'created'
      phaseDistribution[phase] = (phaseDistribution[phase] || 0) + 1
    }

    // Daily distribution (last 7 days) — group by creation date
    const dailyDistribution: { name: string; tasks: number }[] = []
    const now = new Date()
    for (let i = 6; i >= 0; i--) {
      const date = new Date(now)
      date.setDate(date.getDate() - i)
      const dayStr = date.toISOString().slice(5, 10) // "MM-DD"
      const dayTasks = tasks.filter(t => {
        const created = new Date(t.createdAt)
        return created.toISOString().slice(0, 10) === date.toISOString().slice(0, 10)
      })
      dailyDistribution.push({ name: dayStr, tasks: dayTasks.length })
    }

    // Weekly success rate (last 4 weeks)
    const weeklySuccessRate: { name: string; success: number }[] = []
    for (let i = 3; i >= 0; i--) {
      const weekStart = new Date(now)
      weekStart.setDate(weekStart.getDate() - (i + 1) * 7)
      const weekEnd = new Date(now)
      weekEnd.setDate(weekEnd.getDate() - i * 7)
      const weekLabel = `W-${i}`
      const weekTasks = tasks.filter(t => {
        const created = new Date(t.createdAt)
        return created >= weekStart && created < weekEnd
      })
      const weekCompleted = weekTasks.filter(t => t.status === 'completed')
      const rate = weekTasks.length > 0 ? Math.round((weekCompleted.length / weekTasks.length) * 100) : 0
      weeklySuccessRate.push({ name: weekLabel, success: rate })
    }

    // Average task time (from created to completed, in minutes)
    let avgTimeMinutes = 0
    if (completedTasks.length > 0) {
      const totalMs = completedTasks.reduce((sum, t) => {
        const created = new Date(t.createdAt).getTime()
        const completed = new Date((t as any).completedAt || t.createdAt).getTime()
        return sum + (completed - created)
      }, 0)
      avgTimeMinutes = Math.round(totalMs / completedTasks.length / 60000)
    }

    return {
      tasks: {
        total: tasks.length,
        completed: completedTasks.length,
        inProgress: inProgressTasks.length,
        pending: tasks.filter(t => t.status === 'pending').length,
        failed: failedTasks.length,
        successRate,
        avgTimeMinutes,
        dailyDistribution,
        weeklySuccessRate,
        phaseDistribution,
      },
      llms: {
        total: models.length,
        providers: [...new Set(models.map(m => m.provider))],
        models: models.map(m => ({ id: m.id, name: m.name, provider: m.provider })),
      },
      token: {
        totalTasksCompleted: completedTasks.length,
        totalTokensBurned,
        totalConsensusReached: completedTasks.length,
        avgConfidence: 0.85,
        burnPerTask: 100,
        tokenAddress: process.env.AION_TOKEN_ADDRESS || process.env.NEXT_PUBLIC_TOKEN_ADDRESS || null,
        tokenEconomicsAddress: process.env.TOKEN_ECONOMICS_ADDRESS || null,
      },
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    }
  })

  // ===== Wallet Routes =====

  fastify.get('/api/wallet/balance/:address', {
    schema: {
      description: 'Get wallet balance from Monad testnet',
      tags: ['Wallet'],
      params: { type: 'object', properties: { address: { type: 'string' } }, required: ['address'] },
    },
  }, async (request) => {
    const { address } = request.params as { address: string }
    if (!isValidAddress(address)) {
      const err = new Error('Invalid Ethereum address') as any
      err.statusCode = 400
      throw err
    }
    try {
      const { createPublicClient, http, formatEther } = await import('viem')
      const rpcUrl = process.env.MONAD_RPC_URL || 'https://testnet-rpc.monad.xyz'
      const client = createPublicClient({ transport: http(rpcUrl) })
      const balance = await client.getBalance({ address: address as `0x${string}` })
      return { address, balance: formatEther(balance), raw: balance.toString() }
    } catch {
      return { address, balance: '0', raw: '0' }
    }
  })

  // ===== Token Routes =====

  // Get token info
  fastify.get('/api/token/:address', {
    schema: {
      description: 'Get token info from nad.fun',
      tags: ['Token'],
      params: { type: 'object', properties: { address: { type: 'string' } }, required: ['address'] },
    },
  }, async (request) => {
    const { address } = request.params as { address: string }
    if (!isValidAddress(address)) {
      const err = new Error('Invalid Ethereum address') as any
      err.statusCode = 400
      throw err
    }
    try {
      const info = await nadFunService.getTokenInfo(address as `0x${string}`)
      return {
        address: info.address || address,
        name: info.name,
        symbol: info.symbol,
        decimals: info.decimals,
        description: info.description,
        imageUri: info.imageUri,
        isGraduated: info.isGraduated,
        isNsfw: info.isNsfw,
        twitter: info.twitter,
        telegram: info.telegram,
        website: info.website,
        createdAt: info.createdAt,
        creator: info.creator,
        progress: info.progress,
        price: info.price,
        marketCap: info.marketCap,
        totalSupply: info.totalSupply,
        holderCount: info.holderCount,
        volume24h: info.volume24h,
      }
    } catch (err: any) {
      // Fallback with basic info if nad.fun API is down
      return {
        address,
        name: 'AION',
        symbol: 'AION',
        decimals: 18,
        totalSupply: '0',
        isGraduated: false,
        progress: 0,
        price: '0',
        marketCap: '0',
        holderCount: 0,
        volume24h: '0',
        imageUri: null,
        error: err.message,
      }
    }
  })

  // Get price chart
  fastify.get('/api/token/:address/chart', {
    schema: {
      description: 'Get token price history',
      tags: ['Token'],
      params: { type: 'object', properties: { address: { type: 'string' } }, required: ['address'] },
      querystring: { type: 'object', properties: { interval: { type: 'string' } } },
    },
  }, async (request) => {
    const { address } = request.params as { address: string }
    if (!isValidAddress(address)) {
      const err = new Error('Invalid Ethereum address') as any
      err.statusCode = 400
      throw err
    }
    const { interval } = request.query as { interval?: string }
    try {
      const history = await nadFunService.getPriceHistory(address as `0x${string}`, interval || '1h')
      return {
        t: history.timestamps,
        o: history.open,
        h: history.high,
        l: history.low,
        c: history.close,
        v: history.volume,
      }
    } catch {
      return { t: [], o: [], h: [], l: [], c: [], v: [] }
    }
  })

  // Get swap history
  fastify.get('/api/token/:address/swaps', {
    schema: {
      description: 'Get token swap history',
      tags: ['Token'],
      params: { type: 'object', properties: { address: { type: 'string' } }, required: ['address'] },
      querystring: { type: 'object', properties: { limit: { type: 'number' } } },
    },
  }, async (request) => {
    const { address } = request.params as { address: string }
    if (!isValidAddress(address)) {
      const err = new Error('Invalid Ethereum address') as any
      err.statusCode = 400
      throw err
    }
    const { limit } = request.query as { limit?: number }
    try {
      const swaps = await nadFunService.getSwapHistory(address as `0x${string}`, limit || 20)
      return { swaps }
    } catch {
      return { swaps: [] }
    }
  })
}
