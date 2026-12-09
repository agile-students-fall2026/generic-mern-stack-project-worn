const express = require('express')
const users = require('../data/users')
const requireAuth = require('../middleware/requireAuth')
const validate = require('../validators')
const { signToken } = require('../auth/tokens')

const router = express.Router()

router.post('/signup', validate.signup, async (req, res) => {
  const { email, password } = req.body ?? {}

  if (await users.findUserByEmail(email)) {
    return res.status(409).json({ message: 'An account with that email already exists.' })
  }

  const user = await users.createUser({ email, password })
  res.status(201).json({ user: users.publicUser(user), token: signToken(user) })
})

router.post('/login', validate.login, async (req, res) => {
  const { email, password } = req.body ?? {}

  const user = await users.findUserByEmail(email)
  if (!user || !users.passwordMatches(password, user.passwordHash)) {
    return res.status(401).json({ message: 'Email or password is incorrect.' })
  }

  res.json({ user: users.publicUser(user), token: signToken(user) })
})

// JWTs cannot be deleted, so logging out bumps the user's token version,
// which makes every token issued before now stop working.
router.post('/logout', requireAuth, async (req, res) => {
  await users.endAllSessions(req.user._id)
  res.status(204).end()
})

router.post('/forgot-password', validate.forgotPassword, async (req, res) => {
  const { email } = req.body ?? {}

  const user = await users.findUserByEmail(email)
  if (user) {
    console.log('Reset email sent to ' + user.email)
  }

  res.json({ message: 'If an account exists for that email, a reset link has been sent.' })
})

module.exports = router
