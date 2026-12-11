import express from 'express'
import { createServer } from 'node:http'
import { mkdirSync } from 'node:fs'
import { createApi } from './api.ts'

mkdirSync('data', { recursive: true })
const app = express()
const server = createServer(app)
app.disable('x-powered-by')
const production = process.argv.includes('--production')
app.use('/api', createApi('data/navhub.sqlite', {
  development: !production,
  trustedProxy: production ? process.env.TRUSTED_PROXY_IP : undefined,
}).api)
if (production) {
  app.use(express.static('dist'))
} else {
  const { createServer: vite } = await import('vite')
  const dev = await vite({ server: { middlewareMode: true, hmr: { server } } })
  app.use(dev.middlewares)
}
const port = Number(process.env.PORT || 5173)
const host = production && process.env.HOST || '127.0.0.1'
server.listen(port, host, () => console.log('NavHub  http://' + host + ':' + port))
