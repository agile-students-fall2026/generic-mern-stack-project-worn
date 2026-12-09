// Connects tests to a separate database so they never touch the app's data.
// Uses MONGODB_URI_TEST if set; otherwise the same cluster as MONGODB_URI
// with the database name swapped to "worn_test".
require('dotenv').config({ quiet: true })
// Tests sign their own tokens, so they work without a real secret in .env.
process.env.JWT_SECRET ||= 'test-only-jwt-secret'
const mongoose = require('mongoose')
const User = require('../../models/User')
const demoUser = require('../../data/demoUser')
const { hashPassword } = require('../../data/users')

const TEST_DB_NAME = 'worn_test'

const connectTestDb = async () => {
  const testUri = process.env.MONGODB_URI_TEST
  const uri = testUri || process.env.MONGODB_URI
  if (!uri) {
    throw new Error('Set MONGODB_URI (or MONGODB_URI_TEST) in back-end/.env to run the database tests.')
  }
  await mongoose.connect(uri, testUri ? {} : { dbName: TEST_DB_NAME })

  const connected = mongoose.connection.name
  const appDb = process.env.MONGODB_URI && new URL(process.env.MONGODB_URI).pathname.slice(1)
  if (connected === appDb) {
    await mongoose.disconnect()
    throw new Error(`Refusing to run tests against the app database "${connected}". Point MONGODB_URI_TEST at a different database.`)
  }
}

// Some routes act as the demo account, so make sure it exists in the test database.
const ensureDemoUser = () => User.updateOne(
  { email: demoUser.email },
  { $setOnInsert: { name: demoUser.name, email: demoUser.email, passwordHash: hashPassword(demoUser.password) } },
  { upsert: true },
)

// Starts each auth test from a clean slate: only the demo account exists.
const resetUsers = async () => {
  await User.deleteMany({})
  await User.create({ name: demoUser.name, email: demoUser.email, passwordHash: hashPassword(demoUser.password) })
}

// The user a token belongs to, or null if the token is invalid.
const userForToken = async token => {
  const { verifyToken } = require('../../auth/tokens')
  try {
    return await User.findById(verifyToken(token).sub)
  } catch {
    return null
  }
}

module.exports = { connectTestDb, ensureDemoUser, resetUsers, userForToken, TEST_DB_NAME }
