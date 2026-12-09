const crypto = require('node:crypto')
const demoUser = require('../../data/demoUser')
const { normalizeEmail, hashPassword } = require('../../data/accountFields')

let users = []
let sessions = new Map()
let nextUserNumber = 1

function findUserByEmail(email) {
  const wanted = normalizeEmail(email)
  return users.find((user) => user.email === wanted) ?? null
}

function findUserById(id) {
  return users.find((user) => user.id === id) ?? null
}

function createUser({ email, password, name }) {
  const cleanEmail = normalizeEmail(email)
  const user = {
    id: `user-${nextUserNumber++}`,
    name: typeof name === 'string' && name.trim() ? name.trim() : cleanEmail.split('@')[0],
    email: cleanEmail,
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString(),
  }
  users.push(user)
  return user
}

function createSession(userId) {
  const token = crypto.randomBytes(24).toString('hex')
  sessions.set(token, userId)
  return token
}

function userForToken(token) {
  const userId = sessions.get(token)
  return userId ? findUserById(userId) : null
}

function endSession(token) {
  sessions.delete(token)
}

function updatePassword(userId, newPassword, keepToken) {
  const user = findUserById(userId)
  user.passwordHash = hashPassword(newPassword)
  for (const [token, sessionUserId] of sessions) {
    if (sessionUserId === userId && token !== keepToken) sessions.delete(token)
  }
}

function updateEmail(userId, newEmail) {
  const user = findUserById(userId)
  user.email = normalizeEmail(newEmail)
  return user
}

function deleteUser(userId) {
  users = users.filter((user) => user.id !== userId)
  for (const [token, sessionUserId] of sessions) {
    if (sessionUserId === userId) sessions.delete(token)
  }
}

function resetUsers() {
  users = []
  sessions = new Map()
  nextUserNumber = 1
  createUser(demoUser)
}

resetUsers()

module.exports = {
  findUserByEmail,
  register(fields) {
    const user = createUser(fields)
    return { user, token: createSession(user.id) }
  },
  createSession,
  userForToken,
  endSession,
  deleteUser,
  updatePassword,
  updateEmail,
  resetUsers,
}
