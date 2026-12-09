const crypto = require('node:crypto')
const User = require('../models/User')

const { MIN_PASSWORD_LENGTH, isValidEmail, isValidPassword } = require('../validators')

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : ''
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

function passwordMatches(password, stored) {
  const [salt, hash] = stored.split(':')
  const attempt = Buffer.from(hashPassword(password, salt).split(':')[1], 'hex')
  return crypto.timingSafeEqual(attempt, Buffer.from(hash, 'hex'))
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt }
}

// Includes the password hash, which is hidden by default, for login checks.
function findUserByEmail(email) {
  return User.findOne({ email: normalizeEmail(email) }).select('+passwordHash +tokenVersion')
}

async function findUserById(id) {
  if (!User.base.isValidObjectId(id)) return null
  return User.findById(id).select('+tokenVersion')
}

function createUser({ email, password, name }) {
  const cleanEmail = normalizeEmail(email)
  return User.create({
    name: typeof name === 'string' && name.trim() ? name.trim() : cleanEmail.split('@')[0],
    email: cleanEmail,
    passwordHash: hashPassword(password),
  })
}

// Makes every token issued so far invalid. Returns the user with the new version.
function endAllSessions(userId) {
  return User.findByIdAndUpdate(userId, { $inc: { tokenVersion: 1 } }, { new: true }).select('+tokenVersion')
}

function updatePassword(userId, newPassword) {
  return User.findByIdAndUpdate(
    userId,
    { passwordHash: hashPassword(newPassword), $inc: { tokenVersion: 1 } },
    { new: true },
  ).select('+tokenVersion')
}

function updateEmail(userId, newEmail) {
  return User.findByIdAndUpdate(userId, { email: normalizeEmail(newEmail) }, { new: true, runValidators: true })
}

function deleteUser(userId) {
  return User.findByIdAndDelete(userId)
}

module.exports = {
  MIN_PASSWORD_LENGTH,
  isValidEmail,
  isValidPassword,
  normalizeEmail,
  passwordMatches,
  hashPassword,
  publicUser,
  findUserByEmail,
  findUserById,
  createUser,
  endAllSessions,
  updatePassword,
  updateEmail,
  deleteUser,
}
