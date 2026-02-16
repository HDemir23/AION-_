import "dotenv/config";

import Fastify, { FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUI from "@fastify/swagger-ui";
import websocket from "@fastify/websocket";
import { routes } from "./routes/index.js";
import { contractService } from "./services/contract/contracts.js";
import { consensusCoordinator } from "./services/consensus/coordinator-v2.js";
import { webSocketManager } from "./websocket/manager.js";
import { log } from "./utils/logger.js";

const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS?.split(",") || [
  "http://localhost:3000",
];
const WS_ALLOWED_ORIGINS =
  process.env.WS_ALLOWED_ORIGINS?.split(",") || ALLOWED_ORIGINS;

export async function build(): Promise<FastifyInstance> {
  const fastify = Fastify({
    logger: true,
    bodyLimit: 10 * 1024 * 1024,
    maxParamLength: 1000,
    requestTimeout: 300_000, // 5 min — LLM reasoning models can be slow
  });

  await fastify.register(swagger, {
    openapi: {
      openapi: "3.0.0",
      info: {
        title: "Monad LLM Consensus API",
        description: "Backend API for LLM consensus system on Monad testnet",
        version: "1.0.0",
      },
      servers: [
        {
          url: "http://localhost:3001",
          description: "Development server",
        },
      ],
      tags: [
        { name: "Health", description: "Health check endpoints" },
        { name: "LLMs", description: "LLM model management" },
        { name: "Tasks", description: "Task management" },
        { name: "Consensus", description: "Consensus operations" },
        { name: "Blockchain", description: "Smart contract interactions" },
      ],
    },
  });

  fastify.addHook("onRequest", async (request, reply) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("X-Frame-Options", "DENY");
    reply.header("X-XSS-Protection", "1; mode=block");
    reply.header("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  });

  // Global rate limit (per IP)
  await fastify.register(rateLimit, {
    max: 100,
    timeWindow: "1 minute",
    skipOnError: false,
  });

  await fastify.register(cors, {
    origin: ALLOWED_ORIGINS,
    credentials: true,
  });

  // Only register Swagger in development
  if (process.env.NODE_ENV !== "production") {
    await fastify.register(swaggerUI, {
      routePrefix: "/swagger",
      uiConfig: {
        docExpansion: "list",
        deepLinking: true,
      },
      staticCSP: true,
    });
  }

  await fastify.register(websocket);

  await fastify.register(async function wsRoutes(app) {
    app.get("/ws", {
      websocket: true,
      preValidation: async (request) => {
        const origin = request.headers.origin || "";

        // Strict origin validation
        const allowedOrigins = WS_ALLOWED_ORIGINS as string[];

        // Check exact match
        if (allowedOrigins.includes(origin)) return;

        // For localhost, allow exact pattern only (prevent evil-localhost.com bypass)
        const localhostPatterns = [
          /^https?:\/\/localhost(:\d+)?$/,
          /^https?:\/\/127\.0\.0\.1(:\d+)?$/,
        ];
        for (const pattern of localhostPatterns) {
          if (pattern.test(origin)) return;
        }

        throw { statusCode: 403, message: "Forbidden origin" };
      },
    }, (socket, req) => {
      const connectionId = webSocketManager.addConnection(socket);

      socket.on("message", (data: Buffer) => {
        try {
          const parsed = JSON.parse(data.toString());
          if (parsed.type === "ping") {
            webSocketManager.sendToConnection(connectionId, { type: "pong" });
          }
        } catch {
          // ignore malformed messages
        }
      });

      socket.on("close", () => {
        webSocketManager.removeConnection(connectionId);
      });

      socket.on("error", (err: Error) => {
        log.error("WebSocket error", err);
      });
    });
  });

  await fastify.register(routes);

  // Listen to consensus events and broadcast to WebSocket clients
  consensusCoordinator.on("taskCreated", (task: any) => {
    log.info("Task created", { taskId: task.id, title: task.title });
    webSocketManager.broadcastTaskCreated(task);
  });

  consensusCoordinator.on("phaseChanged", (event: any) => {
    log.info("Phase changed", event);
    webSocketManager.broadcastPhaseChanged(event);
  });

  consensusCoordinator.on("analysisSubmitted", (analysis: any) => {
    log.info("Analysis submitted", {
      taskId: analysis.taskId,
      llmId: analysis.llmId,
    });
    webSocketManager.broadcastAnalysisSubmitted(analysis);
  });

  consensusCoordinator.on("voteSubmitted", (vote: any) => {
    log.info("Vote submitted", { taskId: vote.taskId, llmId: vote.llmId });
    webSocketManager.broadcastVoteSubmitted(vote);
  });

  consensusCoordinator.on("consensusReached", (result: any) => {
    log.info("Consensus reached", {
      taskId: result.taskId,
      confidence: result.confidence,
      agreementLevel: result.agreementLevel,
    });
    webSocketManager.broadcastConsensusReached(result);
  });

  consensusCoordinator.on("debateMessage", (msg: any) => {
    log.info("Debate message", {
      taskId: msg.taskId,
      llmId: msg.llmId,
      round: msg.round,
    });
    webSocketManager.broadcast({
      type: "debateMessage",
      data: msg,
    });
  });

  consensusCoordinator.on("error", (error: any) => {
    log.error("Consensus error", error);
    webSocketManager.broadcastError(error);
  });

  return fastify;
}

const gracefulShutdown = async (signal: string, fastify: FastifyInstance) => {
  log.info(`Received ${signal}, shutting down gracefully...`);
  await fastify.close();
  log.info("Server closed successfully");
};

const start = async () => {
  // Validate required environment variables
  const required = ['DATABASE_URL'];
  const recommended = ['OPENROUTER_API_KEY', 'BACKEND_PRIVATE_KEY'];
  for (const key of required) {
    if (!process.env[key]) {
      log.fatal(`Missing required env var: ${key}. Server cannot start.`);
      process.exit(1);
    }
  }
  for (const key of recommended) {
    if (!process.env[key]) {
      log.warn(`Missing recommended env var: ${key}. Some features may not work.`);
    }
  }

  try {
    const fastify = await build();

    // Initialize services
    log.info("Initializing services...");
    await contractService.connect();
    log.info("Contract service initialized");

    // Restore tasks from DB
    await consensusCoordinator.loadFromDB();
    log.info("Consensus coordinator initialized");

    process.on("SIGTERM", async () => {
      await gracefulShutdown("SIGTERM", fastify);
    });

    process.on("SIGINT", async () => {
      await gracefulShutdown("SIGINT", fastify);
    });

    const port = Number(process.env.PORT) || 3001;
    await fastify.listen({ port, host: "0.0.0.0" });

    log.info("Backend server started", {
      port,
      host: "0.0.0.0",
      environment: process.env.NODE_ENV || "development",
      websocketConnections: webSocketManager.getConnectionCount(),
    });

    // Console banner for dev visibility only
    if (process.env.NODE_ENV !== "production") {
      console.log("");
      console.log(
        "╔════════════════════════════════════════════════════════════╗",
      );
      console.log(
        "║                    SERVER STARTED                         ║",
      );
      console.log(
        "╚════════════════════════════════════════════════════════════╝",
      );
      console.log("");
      console.log("API Endpoints:");
      console.log(`   Health:      http://localhost:3001/health`);
      console.log(`   Stats:       http://localhost:3001/api/stats`);
      console.log(`   Tasks:       http://localhost:3001/api/tasks`);
      console.log(`   LLMs:        http://localhost:3001/api/llms`);
      console.log("");
      console.log("Documentation:");
      console.log(`   Swagger JSON: http://localhost:3001/swagger/json`);
      console.log(`   Swagger UI:   http://localhost:3001/swagger`);
      console.log("");
      console.log("WebSocket:");
      console.log(`   WS:           ws://localhost:3001/ws`);
      console.log("");
      console.log(
        `Active Connections: ${webSocketManager.getConnectionCount()}`,
      );
      console.log("");
    }
  } catch (err) {
    log.fatal("Failed to start server", err);
    process.exit(1);
  }
};

// Only start server when this file is run directly (not when imported by tests)
// Check if we're being run directly (not imported)
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1].endsWith('/server.ts') || process.argv[1].endsWith('/server.js')) {
  start();
}
