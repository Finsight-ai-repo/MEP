import winston from 'winston'
import { env } from '../config/env.js'

const consoleFormat = env.NODE_ENV === 'development'
  ? winston.format.combine(winston.format.colorize(), winston.format.simple())
  : winston.format.json()

export const logger = winston.createLogger({
  level: env.LOG_LEVEL,
  defaultMeta: { service: 'facility-ops-api' },
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    consoleFormat,
  ),
  transports: [new winston.transports.Console()],
})
