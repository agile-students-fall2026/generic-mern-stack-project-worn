const express = require('express')
const path = require('node:path')
const authRoutes = require('./routes/auth')
const profileRoutes = require('./routes/profile')
const closetRoutes = require('./routes/closet')
const { apiNotFound, errorHandler } = require('./middleware/errors')
const users = require('./data/users')
const store = require('./data/store')

const frontEndPath = path.join(__dirname, '../front-end/dist')

function createApp(services = { users, store }) {
  const app = express()
  Object.assign(app.locals, services)
  app.use(express.json())
  app.use(express.urlencoded({ extended: true }))
  app.use('/static', express.static(path.join(__dirname, 'public')))
  app.get('/api/health', (req, res) => res.json({ status: 'ok' }))
  app.use('/api/auth', authRoutes)
  app.use('/api/profile', profileRoutes)
  app.use('/api', closetRoutes)
  app.use('/api', apiNotFound)
  app.use(express.static(frontEndPath))
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/static')) return next()
    res.sendFile(path.join(frontEndPath, 'index.html'), err => {
      if (err && !res.headersSent) next()
    })
  })
  app.use(errorHandler)
  return app
}

module.exports = createApp()
module.exports.createApp = createApp