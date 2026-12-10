import { createServer } from 'node:http'
import { createApp } from './app.js'
import { env } from './config/env.js'
import { closeDatabase } from './database/pool.js'
import { initializeSocketServer } from './realtime/socket.js'
import { logger } from './shared/logger.js'

const app = createApp()
const httpServer = createServer(app)
const socketServer = initializeSocketServer(httpServer)

httpServer.listen(env.PORT, env.HOST, () => {
  logger.info(`FacilityOps API listening at http://${env.HOST}:${env.PORT}`)
})

function shutdown(signal: string): void {
  logger.info('Graceful shutdown started', { signal })
  void socketServer.close()
  httpServer.close(() => {
    void closeDatabase()
      .then(() => {
        logger.info('Graceful shutdown completed')
        process.exit(0)
      })
      .catch((error: unknown) => {
        logger.error('Database shutdown failed', { error })
        process.exit(1)
      })
  })
  setTimeout(() => process.exit(1), 10_000).unref()
}

process.on('SIGINT', () => { shutdown('SIGINT') })
process.on('SIGTERM', () => { shutdown('SIGTERM') })
