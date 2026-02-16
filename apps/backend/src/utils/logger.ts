// Structured Logger
import pino from 'pino';

// Type for request
interface FastifyRequest {
  method: string;
  url: string;
  ip: string;
  headers: Record<string, any>;
  log: any;
}

// Type for reply
interface FastifyReply {
  statusCode: number;
  hooks: {
    onSend: (handler: any) => void;
  };
}

const isDevelopment = process.env.NODE_ENV === 'development';

// Create pino logger
export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: isDevelopment ? {
    target: 'pino-pretty',
    options: {
      colorize: true,
      translateTime: 'HH:MM:ss Z',
      ignore: 'pid,hostname',
    },
  } : undefined,
  serializers: {
    error: pino.stdSerializers.err,
  },
});

// Log levels
export enum LogLevel {
  Debug = 'debug',
  Info = 'info',
  Warn = 'warn',
  Error = 'error',
  Fatal = 'fatal',
}

// Convenience functions
export const log = {
  debug: (msg: string, data?: any) => logger.debug(data, msg),
  info: (msg: string, data?: any) => logger.info(data, msg),
  warn: (msg: string, data?: any) => logger.warn(data, msg),
  error: (msg: string, error?: Error | any, data?: any) => {
    if (error instanceof Error) {
      logger.error({ ...data, err: error }, msg);
    } else {
      logger.error({ ...data, error }, msg);
    }
  },
  fatal: (msg: string, error?: Error | any, data?: any) => {
    if (error instanceof Error) {
      logger.fatal({ ...data, err: error }, msg);
    } else {
      logger.fatal({ ...data, error }, msg);
    }
  },
};

// Request logger middleware
export const requestLogger = async (request: any, reply: any) => {
  const startTime = Date.now();
  
  request.log.info({
    method: request.method,
    url: request.url,
    ip: request.ip,
    userAgent: request.headers['user-agent'],
  }, 'Incoming request');

  reply.hooks.on('onSend', async (request: any, reply: any, payload: any) => {
    const duration = Date.now() - startTime;
    
    request.log.info({
      method: request.method,
      url: request.url,
      statusCode: reply.statusCode,
      duration,
    }, 'Request completed');
  });
};

// Error logging
export const logError = (context: string, error: any, data?: any) => {
  log.error(`Error in ${context}`, error, data);
};

// Performance logging
export const logPerformance = (operation: string, duration: number, data?: any) => {
  log.info(`${operation} completed`, { duration, ...data });
};
