const jwt = require('jsonwebtoken')

function secret() {

  if (!process.env.JWT_SECRET) throw new Error('Set JWT_SECRET in back-end/.env.')
  return process.env.JWT_SECRET

}

function signToken(user) {

  return jwt.sign({ sub: String(user._id ?? user.id), v: user.tokenVersion ?? 0 }, secret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',

  })

}

function readToken(token) {

  const key = secret()

  try {

    const payload = jwt.verify(token, key)
    return { userId: payload.sub, version: payload.v ?? 0 }

  } catch {

    return null
    
  }
}

module.exports = { signToken, readToken }