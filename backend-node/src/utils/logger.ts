import pino from 'pino';
import { config } from '../config';

const transport = config.debug
  ? { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:standard' } }
  : undefined;

export const logger = pino({
  level: config.debug ? 'debug' : 'info',
  transport,
  formatters: {
    level: (label) => ({ level: label }),
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

export const createChildLogger = (context: Record<string, unknown>) => logger.child(context);
