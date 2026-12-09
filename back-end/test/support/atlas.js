const mongoose = require('mongoose')
const { randomUUID } = require('node:crypto')
const users = require('../../data/users')

const { connectTestDb } = require('../helpers/db')

function useAtlasAccount() {
  const account = {}
  before(async function () {
    this.timeout(60000)
    await connectTestDb()
    const { user, token } = await users.register({ email: randomUUID() + '@example.com', password: randomUUID() })
    account.id = user._id
    account.authorization = 'Bearer ' + token
  })
  after(async function () {
    this.timeout(60000)
    try {
      if (account.id) await users.deleteUser(account.id)
    } finally {
      await mongoose.disconnect()
    }
  })
  return account
}

module.exports = { useAtlasAccount }
