const users = require('../data/users')
const { verifyToken } = require('../auth/tokens')

// Lets the request through only with a valid JWT for a user that still exists
// and whose tokens have not been revoked by logout or a password change.
async function requireAuth(req, res, next) {
  const [scheme, token] = (req.get('Authorization') ?? '').split(' ')

  let user = null
  if (scheme === 'Bearer' && token) {
    try {
      const { sub, ver } = verifyToken(token)
      const found = await users.findUserById(sub)
      if (found && found.tokenVersion === ver) user = found
    } catch {
      user = null
    }
  }

  if (!user) {
    return res.status(401).json({ message: 'Please log in again.' })
  }

  req.user = user
  next()
}

module.exports = requireAuth
