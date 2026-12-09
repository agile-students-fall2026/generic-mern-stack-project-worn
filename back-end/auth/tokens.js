const jwt = require('jsonwebtoken')

const TOKEN_LIFETIME = '7d'

function secret() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set')
  return process.env.JWT_SECRET
}

// The payload only holds the user's id and token version. It is signed, not
// encrypted, so it must never contain anything private.
function signToken(user) {
  return jwt.sign({ sub: user.id, ver: user.tokenVersion ?? 0 }, secret(), { expiresIn: TOKEN_LIFETIME })
}

// Throws if the token is missing, tampered with, signed with another secret or expired.
function verifyToken(token) {
  return jwt.verify(token, secret(), { algorithms: ['HS256'] })
}

module.exports = { signToken, verifyToken, TOKEN_LIFETIME }
