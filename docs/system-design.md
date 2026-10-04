# AION — System Design Diagram

> Decentralized Multi-LLM Consensus Protocol on Monad Blockchain

---

## 1. High-Level Architecture

### 1.1 System Layers & Components

| Layer          | Component             | Tech Stack                                              | Responsibility                                                                                                                            |
| :------------- | :-------------------- | :------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------- |
| **Client**     | Web Frontend          | Next.js 16, React 19, App Router, Zustand, Tailwind CSS | Task creation UI, live debate view, wallet connection, consensus monitoring                                                               |
| **Client**     | MCP Tool Server       | MCP SDK                                                 | AI agent integration — external agents can create tasks and query results                                                                 |
| **Backend**    | REST API              | Fastify, Swagger, CORS, Rate Limit                      | All CRUD endpoints for tasks, LLMs, stats, wallet, token                                                                                  |
| **Backend**    | WebSocket Server      | @fastify/websocket                                      | Real-time event broadcasting to connected clients                                                                                         |
| **Backend**    | ConsensusCoordinator  | TypeScript (v2)                                         | Multi-phase consensus orchestration: Created → Analysis → Debate → Voting → Completed                                                     |
| **Backend**    | OpenRouterService     | OpenRouter API                                          | LLM orchestration — analyzeTask(), generateDebateMessage(), voteOnTask()                                                                  |
| **Backend**    | ProviderRegistry      | TypeScript                                              | Abstract provider interface — OpenRouter, Anthropic, OpenAI-compat, Ollama adapters                                                       |
| **Backend**    | NadFunService         | NadFun SDK                                              | Token metadata, price history, swap history, token creation                                                                               |
| **Backend**    | TokenEconomicsService | ethers.js                                               | Burn amount calculation, burn verification, discount tier logic                                                                           |
| **Backend**    | ContractService       | ethers.js, viem                                         | On-chain interactions — createTask, submitVote, updatePhase, updateReputation                                                             |
| **Backend**    | WebSocketManager      | TypeScript                                              | Broadcast: taskCreated, phaseChanged, analysisSubmitted, voteSubmitted, consensusReached, debateMessage                                   |
| **Infra**      | PostgreSQL 16         | Prisma ORM                                              | Persistent storage — 10 models: LLM, Reputation, Task, TaskAssignment, Analysis, Vote, DebateMessage, Consensus, Registration, A2AMessage |
| **Infra**      | Redis 7               | Redis                                                   | Caching layer                                                                                                                             |
| **Infra**      | Docker Compose        | Docker                                                  | Container orchestration — postgres, redis, backend, web services                                                                          |
| **Blockchain** | ConsensusEngine       | Solidity 0.8.28                                         | On-chain task phases, vote collection, consensus threshold (70%), final decision                                                          |
| **Blockchain** | TaskManager           | Solidity 0.8.28                                         | High-level task lifecycle — delegates to ConsensusEngine, authorized operator control                                                     |
| **Blockchain** | LLMRegistry           | Solidity 0.8.28                                         | LLM registration (0.01 MON fee), activation/deactivation, reputation tracking                                                             |
| **Blockchain** | ReputationSystem      | Solidity 0.8.28                                         | Reputation scores, vote records, 5% decay per 30 days, max 50% decay                                                                      |
| **Blockchain** | PaymentManager        | Solidity 0.8.28                                         | Deposit/withdraw MON, 1% platform commission, operator-based charging                                                                     |
| **Blockchain** | TokenEconomics        | Solidity 0.8.28 (OZ)                                    | Staking, burn-per-task (100 AION base), discount tiers, reputation boost, voting power                                                    |
| **Blockchain** | AION Token            | ERC-20                                                  | Utility token — burn mechanism, staking, governance                                                                                       |
| **External**   | OpenRouter API        | HTTPS                                                   | Multi-LLM gateway — Claude, GPT-4.1, Gemini, DeepSeek, StepFun, NVIDIA                                                                    |

### 1.2 Component Communication Matrix

| From                 | To                    | Protocol      | Purpose                                                                     |
| :------------------- | :-------------------- | :------------ | :-------------------------------------------------------------------------- |
| Web Frontend         | REST API              | HTTP          | CRUD operations — task creation, LLM listing, stats, wallet balance         |
| Web Frontend         | WebSocket Server      | WS (`/ws`)    | Real-time consensus updates — phase changes, debate messages, vote progress |
| MCP Tool Server      | REST API              | HTTP          | AI agent task creation and result queries                                   |
| REST API             | ConsensusCoordinator  | Function call | Task lifecycle orchestration                                                |
| REST API             | OpenRouterService     | Function call | LLM listing, validation, custom model registration                          |
| REST API             | NadFunService         | Function call | Token data queries (price, swaps, chart)                                    |
| REST API             | ContractService       | Function call | On-chain reads (balance, task state)                                        |
| REST API             | TokenEconomicsService | Function call | Burn quote calculation                                                      |
| ConsensusCoordinator | OpenRouterService     | Function call | LLM analysis, debate, voting                                                |
| ConsensusCoordinator | ContractService       | Function call | On-chain task creation, vote submission, phase updates                      |
| ConsensusCoordinator | WebSocketManager      | Event emit    | Broadcast consensus progress to clients                                     |
| ConsensusCoordinator | PostgreSQL            | Prisma query  | Persist tasks, analyses, votes, debate messages, consensus results          |
| OpenRouterService    | OpenRouter API        | HTTPS POST    | `openrouter.ai/api/v1/chat/completions`                                     |
| NadFunService        | NadFun                | SDK           | Token info, price history, swap history                                     |
| ContractService      | Monad RPC             | JSON-RPC      | On-chain contract reads/writes via ethers.js                                |
| TaskManager          | ConsensusEngine       | Solidity call | `createTask()`, `setFinalDecision()`                                        |
| ConsensusEngine      | ReputationSystem      | Auth call     | Authorized reputation updates post-consensus                                |
| TokenEconomics       | AION Token            | SafeERC20     | `safeTransferFrom` (stake/burn), `safeTransfer` (unstake)                   |
| PaymentManager       | Users                 | ETH transfer  | Deposit, withdraw, commission payout                                        |

### 1.3 Data Flow — End-to-End Consensus

| Step | Actor                | Action                                             | Data Path                                                             |
| :--- | :------------------- | :------------------------------------------------- | :-------------------------------------------------------------------- |
| 1    | User                 | Creates task via UI                                | Frontend → `POST /api/tasks` → ConsensusCoordinator                   |
| 2    | ConsensusCoordinator | Calculates burn, assigns LLMs                      | → TokenEconomicsService → OpenRouterService → PostgreSQL              |
| 3    | ConsensusCoordinator | Creates on-chain task                              | → ContractService → TaskManager → ConsensusEngine (Monad)             |
| 4    | ConsensusCoordinator | Broadcasts creation                                | → WebSocketManager → All connected clients                            |
| 5    | ConsensusCoordinator | **Analysis Phase** — sends task to N LLMs          | → OpenRouterService → OpenRouter API (parallel calls)                 |
| 6    | OpenRouterService    | Returns analyses                                   | ← Analysis results (reasoning + confidence + decision)                |
| 7    | ConsensusCoordinator | Persists analyses, broadcasts                      | → PostgreSQL + → WebSocketManager (`analysisSubmitted`)               |
| 8    | ConsensusCoordinator | **Debate Phase** — LLMs discuss findings           | → OpenRouterService → OpenRouter API (multi-round)                    |
| 9    | ConsensusCoordinator | Persists debate messages, broadcasts               | → PostgreSQL (DebateMessage[]) + → WebSocketManager (`debateMessage`) |
| 10   | ConsensusCoordinator | **Voting Phase** — LLMs vote (reputation-weighted) | → OpenRouterService → OpenRouter API                                  |
| 11   | ConsensusCoordinator | Submits votes on-chain                             | → ContractService → ConsensusEngine.submitVote()                      |
| 12   | ConsensusEngine      | Checks consensus threshold (70%)                   | Internal `_checkConsensus()` — auto-completes if threshold met        |
| 13   | ConsensusCoordinator | **Completed** — final decision                     | ← ContractService confirms on-chain consensus                         |
| 14   | ConsensusCoordinator | Updates reputation scores                          | → ContractService → ReputationSystem.updateReputation()               |
| 15   | ConsensusCoordinator | Burns AION tokens for task                         | → TokenEconomicsService → TokenEconomics.burnForTask()                |
| 16   | ConsensusCoordinator | Broadcasts final result                            | → WebSocketManager (`consensusReached`) → Frontend                    |

### 1.4 Deployment Addresses (Monad)

| Contract         | Address                                      |
| :--------------- | :------------------------------------------- |
| LLMRegistry      | `0xb8430d56B3363dDC4BCd181086e4F80e0AFdB700` |
| ReputationSystem | `0x2Acd88fBC7c573cE284e9B7D57C10680F39774cB` |
| ConsensusEngine  | `0x8a59bE3b9800Fd0626B52b88B0d1c7862816a88d` |
| TaskManager      | `0x4BD2f2a0b1332e73E1234c77C53ce1307B613BF7` |
| PaymentManager   | `0x17d43516B109eaA7Bf5978462B12bb647e6d1209` |
| AION Token       | `0xae28ac33804B6bb3b0B86Cebac420ab0E1DE7777` |
| TokenEconomics   | `0x030eD3DC6dc0D8d17ca52BB699708d76A16950ed` |

---

## 2. Consensus Flow (State Machine)

```mermaid
stateDiagram-v2
    [*] --> Created : POST /api/tasks
    Created --> Analysis : Assign LLMs & start analysis
    Analysis --> Debate : All LLMs submitted analysis
    Debate --> Voting : Debate rounds complete
    Voting --> Completed : Consensus threshold reached (70%)
    Voting --> Completed : TaskManager.setFinalDecision()

    state Created {
        [*] --> ValidateTask
        ValidateTask --> AssignLLMs : Pick N models (2-20)
        AssignLLMs --> StoreOnChain : TaskManager.createTask()
        StoreOnChain --> EmitWS : taskCreated event
    }

    state Analysis {
        [*] --> SendToLLMs
        SendToLLMs --> CollectAnalyses : OpenRouter.analyzeTask()
        CollectAnalyses --> StoreDB : Persist Analysis[]
        StoreDB --> EmitAnalysis : analysisSubmitted event
    }

    state Debate {
        [*] --> GenerateDebate : OpenRouter.generateDebateMessage()
        GenerateDebate --> A2AMessaging : Agent-to-Agent messages
        A2AMessaging --> StoreDebate : Persist DebateMessage[]
        StoreDebate --> EmitDebate : debateMessage event
    }

    state Voting {
        [*] --> CollectVotes : OpenRouter.voteOnTask()
        CollectVotes --> WeightByReputation : reputation score × confidence
        WeightByReputation --> CheckThreshold : _checkConsensus()
        CheckThreshold --> OnChainVote : submitVote() → ConsensusEngine
    }

    state Completed {
        [*] --> FinalDecision
        FinalDecision --> UpdateReputation : Reward accurate LLMs
        UpdateReputation --> BurnTokens : burnForTask()
        BurnTokens --> EmitConsensus : consensusReached event
    }
```

---

## 3. On-Chain Contract Architecture

```mermaid
graph TB
    subgraph DEPLOY["Deployment (DeployAll.s.sol)"]
        direction TB
        D1["1️⃣ Deploy LLMRegistry"]
        D2["2️⃣ Deploy ReputationSystem"]
        D3["3️⃣ Deploy ConsensusEngine"]
        D4["4️⃣ Deploy TaskManager(consensusEngine)"]
        D5["5️⃣ Deploy PaymentManager(operator)"]
        D6["6️⃣ Wire Cross-Contract Refs"]
        D1 --> D2 --> D3 --> D4 --> D5 --> D6
    end

    subgraph CONTRACTS["Smart Contracts"]
        direction TB

        TM["📋 TaskManager<br/>──────────<br/>createTask()<br/>completeTask()<br/>setAuthorized()<br/>getActiveTasks()"]

        CE["⚖️ ConsensusEngine<br/>──────────<br/>createTask()<br/>updatePhase()<br/>submitVote()<br/>setFinalDecision()<br/>_checkConsensus()<br/>getConsensusResult()"]

        LR["📝 LLMRegistry<br/>──────────<br/>registerLLM() — 0.01 MON fee<br/>deactivateLLM()<br/>reactivateLLM()<br/>updateReputation()<br/>getActiveLLMs()"]

        RS["🏆 ReputationSystem<br/>──────────<br/>updateReputation()<br/>recordVote()<br/>applyDecay() — 5% / 30 days<br/>calculateDecay()"]

        PM["💰 PaymentManager<br/>──────────<br/>deposit() — payable<br/>withdraw()<br/>chargeForUsage() — 1% commission<br/>withdrawCommission()"]

        TE["🔥 TokenEconomics<br/>──────────<br/>stake() — min 1K AION<br/>unstake()<br/>burnForTask() — 100 AION base<br/>getDiscount()<br/>getVotingPower()"]

        TOKEN["🪙 AION Token (ERC-20)"]
    end

    TM -->|"createTask()"| CE
    TM -->|"setFinalDecision()"| CE
    CE -->|"onlyOracle (backend)"| CE
    RS -->|"updateReputation()"| LR
    RS -.->|"authorized"| CE
    PM -->|"onlyOperator (backend)"| PM
    TE -->|"SafeERC20"| TOKEN

    style CE fill:#f9f,stroke:#333,stroke-width:2px
    style TM fill:#bbf,stroke:#333,stroke-width:2px
    style LR fill:#bfb,stroke:#333,stroke-width:2px
    style RS fill:#fbf,stroke:#333,stroke-width:2px
    style PM fill:#fbb,stroke:#333,stroke-width:2px
    style TE fill:#ffb,stroke:#333,stroke-width:2px
```

### Contract Addresses (Monad)

| Contract         | Address                                      |
| ---------------- | -------------------------------------------- |
| LLMRegistry      | `0xb8430d56B3363dDC4BCd181086e4F80e0AFdB700` |
| ReputationSystem | `0x2Acd88fBC7c573cE284e9B7D57C10680F39774cB` |
| ConsensusEngine  | `0x8a59bE3b9800Fd0626B52b88B0d1c7862816a88d` |
| TaskManager      | `0x4BD2f2a0b1332e73E1234c77C53ce1307B613BF7` |
| PaymentManager   | `0x17d43516B109eaA7Bf5978462B12bb647e6d1209` |
| AION Token       | `0xae28ac33804B6bb3b0B86Cebac420ab0E1DE7777` |
| TokenEconomics   | `0x030eD3DC6dc0D8d17ca52BB699708d76A16950ed` |

---

## 4. Backend Service Architecture

```mermaid
graph LR
    subgraph ROUTES["API Routes"]
        H["GET /health"]
        T_R["GET/POST /api/tasks<br/>GET /api/tasks/:id<br/>GET /api/tasks/burn-quote/:addr"]
        L_R["GET /api/llms<br/>POST /api/llms/validate<br/>GET /api/llms/fetch<br/>POST /api/llms/custom<br/>POST /api/llms/test"]
        P_R["GET /api/providers"]
        S_R["GET /api/stats"]
        W_R["GET /api/wallet/balance/:addr"]
        TK_R["GET /api/token/:addr<br/>GET /api/token/:addr/chart<br/>GET /api/token/:addr/swaps"]
    end

    subgraph SERVICES["Service Layer (Singleton Pattern)"]
        CC["ConsensusCoordinator (v2)<br/>──────────<br/>createTask()<br/>runAnalysis()<br/>runDebate()<br/>runVoting()<br/>finalizeConsensus()<br/>loadFromDB()"]
        OR_SVC["OpenRouterService<br/>──────────<br/>analyzeTask()<br/>generateDebateMessage()<br/>voteOnTask()<br/>fetchModels()"]
        PROV["ProviderRegistry<br/>──────────<br/>OpenRouterProvider<br/>AnthropicProvider<br/>OpenAICompatProvider<br/>OllamaProvider"]
        NF_SVC["NadFunService<br/>──────────<br/>getTokenInfo()<br/>getPriceHistory()<br/>getSwapHistory()<br/>createToken()"]
        TE_SVC["TokenEconomicsService<br/>──────────<br/>calculateTaskBurnAmount()<br/>verifyBurnTransaction()<br/>getTotalBurned()"]
        CTR_SVC["ContractService<br/>──────────<br/>connect()<br/>createTask()<br/>submitVote()<br/>updateReputation()"]
    end

    subgraph WSL["WebSocket Layer"]
        WS_MGR["WebSocketManager<br/>──────────<br/>broadcastTaskCreated()<br/>broadcastPhaseChanged()<br/>broadcastAnalysisSubmitted()<br/>broadcastVoteSubmitted()<br/>broadcastConsensusReached()<br/>broadcastDebateMessage()"]
    end

    T_R --> CC
    L_R --> OR_SVC
    L_R --> PROV
    TK_R --> NF_SVC
    W_R --> CTR_SVC

    CC --> OR_SVC
    CC --> CTR_SVC
    CC -->|"emit events"| WS_MGR

    T_R --> TE_SVC
```

---

## 5. Database Schema (PostgreSQL / Prisma)

```mermaid
erDiagram
    LLM {
        String id PK
        String modelId UK
        String provider
        String endpoint
        String description
        String[] capabilities
        Boolean isActive
        String ownerAddress
        String metadataHash
        Int chainLLMId
        DateTime createdAt
        DateTime updatedAt
    }

    Reputation {
        String id PK
        String llId FK
        Float score "default 50.0"
        Int voteCount
        Float agreementRate
        Float participationRate
        DateTime lastActivityAt
        DateTime lastDecayAt
        DateTime updatedAt
    }

    Task {
        String id PK
        String title
        String description
        Json data
        String[] criteria
        Int chainTaskId
        String phase "created|analysis|debate|voting|completed"
        String status "pending|in_progress|completed|failed"
        DateTime createdAt
        DateTime updatedAt
        DateTime deadline
    }

    TaskAssignment {
        String id PK
        String taskId FK
        String llmId FK
        DateTime assignedAt
    }

    Analysis {
        String id PK
        String taskId FK
        String llmId FK
        String reasoning
        Float confidence
        Json decision
        DateTime submittedAt
    }

    Vote {
        String id PK
        String taskId FK
        String llmId FK
        String decision
        String reasoning
        Float confidence
        Float weight
        DateTime votedAt
    }

    DebateMessage {
        String id PK
        String taskId FK
        String llmId FK
        Int round
        String content
        String[] referencedLlms
        DateTime submittedAt
    }

    Consensus {
        String id PK
        String taskId UK FK
        Json finalDecision
        Float confidence
        Float agreementLevel
        String oracleRequestId
        String oracleTxHash
        DateTime reachedAt
        DateTime updatedAt
    }

    Registration {
        String id PK
        String llmId FK
        String txHash
        Int blockNumber
        DateTime registeredAt
    }

    A2AMessage {
        String id PK
        String fromLLM FK
        String toLLM FK
        String taskId FK
        String type "query|response|challenge|consensus"
        String content
        Json data
        Json metadata
        DateTime sentAt
        DateTime deliveredAt
    }

    LLM ||--o| Reputation : has
    LLM ||--o{ Registration : has
    Task ||--o{ TaskAssignment : assigns
    Task ||--o{ Analysis : receives
    Task ||--o{ Vote : receives
    Task ||--o{ DebateMessage : contains
    Task ||--o| Consensus : produces
```

---

## 6. WebSocket Event Flow

```mermaid
sequenceDiagram
    participant Client as Frontend (Browser)
    participant WS as WebSocket Manager
    participant Coord as ConsensusCoordinator
    participant LLMs as OpenRouter (LLMs)
    participant Chain as Monad Blockchain

    Client->>WS: Connect /ws
    WS-->>Client: { event: "connected", connectionId }

    Note over Coord: Task Created
    Coord->>WS: emit("taskCreated", task)
    WS-->>Client: { event: "taskCreated", data: task }

    Note over Coord: Analysis Phase
    Coord->>LLMs: analyzeTask() × N models
    LLMs-->>Coord: Analysis results
    Coord->>WS: emit("analysisSubmitted", analysis)
    WS-->>Client: { event: "analysisSubmitted", data }

    Note over Coord: Debate Phase
    Coord->>LLMs: generateDebateMessage() × rounds
    LLMs-->>Coord: Debate messages
    Coord->>WS: emit("phaseChanged", {phase:"debate"})
    WS-->>Client: { event: "phaseChanged", data }
    Coord->>WS: emit("debateMessage", msg)
    WS-->>Client: { event: "debateMessage", data }

    Note over Coord: Voting Phase
    Coord->>LLMs: voteOnTask() × N models
    LLMs-->>Coord: Votes (weighted by reputation)
    Coord->>Chain: submitVote() per LLM
    Coord->>WS: emit("voteSubmitted", vote)
    WS-->>Client: { event: "voteSubmitted", data }

    Note over Coord: Consensus Reached
    Coord->>Chain: setFinalDecision()
    Chain-->>Coord: ConsensusReached event
    Coord->>WS: emit("consensusReached", result)
    WS-->>Client: { event: "consensusReached", data }
```

---

## 7. Token Economics Flow

```mermaid
graph TD
    subgraph USER["User Actions"]
        CREATE["Create Task"]
        STAKE["Stake AION"]
        BURN["Burn for Task"]
    end

    subgraph TIERS["Staking Discount Tiers"]
        T1["10,000 AION → 25% off"]
        T2["100,000 AION → 50% off"]
        T3["1,000,000 AION → 75% off"]
    end

    subgraph REPS["Reputation Boost"]
        R1["10K staked → 1.25x"]
        R2["100K staked → 1.5x"]
        R3["1M staked → 2x"]
    end

    subgraph GOV["Governance"]
        VP["Voting Power<br/>= stake × time multiplier<br/>──────────<br/>30d → 1.5x<br/>90d → 2x<br/>180d → 3x"]
    end

    subgraph DEFLATION["Deflation"]
        BASE["Base Burn: 100 AION/task"]
        DISC["After Discount:<br/>75 / 50 / 25 AION"]
        DEAD["Tokens → 0xdead"]
    end

    CREATE --> BURN
    STAKE --> TIERS
    STAKE --> REPS
    STAKE --> GOV
    TIERS --> DISC
    BASE --> DISC
    DISC --> DEAD

    subgraph DECAY["Reputation Decay"]
        D1["Inactive 30 days → -5%"]
        D2["Inactive 60 days → -10%"]
        D3["Max decay → -50%"]
    end
```

---

## 8. LLM Provider Architecture

```mermaid
graph TB
    subgraph REGISTRY["ProviderRegistry"]
        OR_P["OpenRouterProvider<br/>──────────<br/>Claude Sonnet 4<br/>GPT-4.1<br/>Gemini 2.5 Pro<br/>DeepSeek R1"]
        ANT_P["AnthropicProvider<br/>(Direct API)"]
        OAI_P["OpenAICompatProvider<br/>(Custom Base URL)"]
        OLL_P["OllamaProvider<br/>(Local Models)"]
    end

    subgraph OR_MODELS["Free Models (OpenRouter)"]
        F1["DeepSeek R1 0528"]
        F2["StepFun Step 3.5 Flash"]
        F3["NVIDIA Nemotron Nano 9B"]
    end

    OR_SVC["OpenRouterService<br/>──────────<br/>analyzeTask()<br/>generateDebateMessage()<br/>voteOnTask()<br/>webSearchTool (context enrichment)"]

    OR_P --> OR_SVC
    ANT_P --> OR_SVC
    OAI_P --> OR_SVC
    OLL_P --> OR_SVC
    OR_MODELS --> OR_P

    OR_SVC -->|"HTTP POST<br/>OPENROUTER_API_KEY"| EXT["openrouter.ai/api/v1/chat/completions"]
```

---

## 9. Infrastructure & Docker

```mermaid
graph TB
    subgraph DOCKER["Docker Compose"]
        direction TB
        PG_C["🐘 PostgreSQL 16 Alpine<br/>Port: 5432<br/>Volume: postgres_data"]
        RD_C["🔴 Redis 7 Alpine<br/>Port: 6379<br/>Volume: redis_data"]
        BE_C["⚙️ Backend (Fastify)<br/>Port: 3001<br/>Depends: postgres, redis"]
        FE_C["🌐 Frontend (Next.js)<br/>Port: 3000<br/>Depends: backend"]
    end

    FE_C -->|"NEXT_PUBLIC_API_URL"| BE_C
    BE_C -->|"DATABASE_URL"| PG_C
    BE_C -->|"Redis cache"| RD_C
    BE_C -->|"RPC_URL"| MONAD["Monad Testnet RPC"]
    BE_C -->|"OPENROUTER_API_KEY"| OR_EXT["OpenRouter API"]

    subgraph ENV["Environment Secrets"]
        E1["DATABASE_URL"]
        E2["PRIVATE_KEY (wallet)"]
        E3["RPC_URL (Monad)"]
        E4["OPENROUTER_API_KEY"]
        E5["TOKEN_ECONOMICS_ADDRESS"]
        E6["CONSENSUS_ENGINE_ADDRESS"]
        E7["TASK_MANAGER_ADDRESS"]
        E8["LLM_REGISTRY_ADDRESS"]
        E9["REPUTATION_SYSTEM_ADDRESS"]
        E10["PAYMENT_MANAGER_ADDRESS"]
    end

    ENV -.-> BE_C
```

---

## 10. Monorepo Structure

```
aion/
├── apps/
│   ├── web/                    # Next.js 16 (App Router, React 19)
│   │   ├── app/                # Pages & layouts
│   │   ├── components/         # UI components
│   │   ├── lib/store/          # Zustand stores (wallet, tasks)
│   │   └── tests/unit/         # Vitest tests
│   │
│   ├── backend/                # Fastify API + WebSocket (ESM, TypeScript)
│   │   ├── src/
│   │   │   ├── server.ts       # Bootstrap: Fastify + Swagger + WS
│   │   │   ├── routes/index.ts # All API endpoints
│   │   │   ├── services/
│   │   │   │   ├── consensus/  # ConsensusCoordinator (v2)
│   │   │   │   ├── llm/        # OpenRouter + ProviderRegistry
│   │   │   │   ├── token/      # NadFun + TokenEconomics
│   │   │   │   └── contract/   # ethers.js contract interactions
│   │   │   ├── websocket/      # WebSocketManager
│   │   │   ├── lib/            # Prisma singleton
│   │   │   └── utils/          # Logger, security
│   │   ├── prisma/schema.prisma
│   │   └── tests/
│   │
│   └── mcp-tool/               # MCP server for AI agent integration
│
├── packages/
│   ├── shared/                 # Shared TypeScript types
│   │   └── src/types/          # consensus.ts, task.ts, llm.ts, reputation.ts
│   └── contracts/              # Solidity (Foundry)
│       ├── src/                # 6 core contracts
│       ├── script/             # DeployAll.s.sol
│       └── test/               # *.t.sol (forge test)
│
├── docker-compose.yml          # PostgreSQL + Redis + Backend + Web
├── pnpm-workspace.yaml
├── turbo.json
└── AGENTS.md
```
