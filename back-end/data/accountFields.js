const crypto = require('node:crypto')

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
  return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt, photoUrl: user.photoUrl ?? null }
}

module.exports = { normalizeEmail, hashPassword, passwordMatches, publicUser }