const path = require('node:path')
const mongoose = require('mongoose')
const app = require('./app')

async function start() {
  require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true })
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set. Copy back-end/.env.example to back-end/.env and fill it in.')
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set. Copy back-end/.env.example to back-end/.env and fill it in.')
  await mongoose.connect(process.env.MONGODB_URI)
  await Promise.all(mongoose.modelNames().map(name => mongoose.model(name).init()))
  const server = app.listen(process.env.PORT || 3000, () => console.log('Worn API listening on', server.address().port))
  const close = () => server.close(() => mongoose.disconnect())
  process.once('SIGINT', close)
  process.once('SIGTERM', close)
}

start().catch(async error => {
  console.error('Could not start Worn API:', error.message.replace(/mongodb(?:\+srv)?:\/\/\S+/gi, '[database URI]'))
  await mongoose.disconnect()
  process.exitCode = 1
})
