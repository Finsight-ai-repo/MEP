import type { Server as HttpServer } from 'node:http'
import { Server } from 'socket.io'
import { env } from '../config/env.js'
import { logger } from '../shared/logger.js'

let socketServer: Server | undefined

export function initializeSocketServer(httpServer: HttpServer): Server {
  socketServer = new Server(httpServer, {
    cors: { origin: env.FRONTEND_ORIGIN, methods: ['GET', 'POST'] },
    transports: ['websocket', 'polling'],
  })
  socketServer.on('connection', (socket) => {
    logger.info('Realtime client connected', { socketId: socket.id })
    socket.on('join-upload-session', (sessionId: string) => socket.join(`upload:${sessionId}`))
    socket.on('disconnect', () => logger.info('Realtime client disconnected', { socketId: socket.id }))
  })
  return socketServer
}

export function publishUploadProgress(sessionId: string, event: unknown): void {
  socketServer?.to(`upload:${sessionId}`).emit('upload-progress', event)
}

export function publishValidationAlert(siteId: string, event: unknown): void {
  socketServer?.emit('validation-alert', { siteId, ...event as object })
}
