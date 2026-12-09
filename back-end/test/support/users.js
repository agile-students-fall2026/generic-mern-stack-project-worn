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

function endUserSessions(userId) {
  for (const [token, sessionUserId] of sessions) {
    if (sessionUserId === userId) sessions.delete(token)
  }
}

// Like the JWT version: every old token stops working and a fresh one comes back.
function updatePassword(userId, newPassword) {
  const user = findUserById(userId)
  user.passwordHash = hashPassword(newPassword)
  endUserSessions(userId)
  return createSession(userId)
}

let resets = new Map()

function createPasswordReset(email) {
  const user = findUserByEmail(email)
  if (!user) return null
  const token = crypto.randomBytes(32).toString('hex')
  resets.set(token, { userId: user.id, expires: Date.now() + 30 * 60 * 1000 })
  return { user, token }
}

function resetPassword(token, newPassword) {
  const reset = resets.get(token)
  resets.delete(token)
  if (!reset || reset.expires < Date.now()) return false
  findUserById(reset.userId).passwordHash = hashPassword(newPassword)
  endUserSessions(reset.userId)
  return true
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
  resets = new Map()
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
  createPasswordReset,
  resetPassword,
  resetUsers,
}