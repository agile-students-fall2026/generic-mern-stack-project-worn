const express = require('express')
const { publicUser, passwordMatches } = require('../data/accountFields')
const requireAuth = require('../middleware/requireAuth')
const validate = require('../validators')

const router = express.Router()

router.post('/signup', validate.signup, async (req, res) => {
  const { email, password } = req.body ?? {}

  if (await req.app.locals.users.findUserByEmail(email)) {
    return res.status(409).json({ message: 'An account with that email already exists.' })
  }

  const { user, token } = await req.app.locals.users.register({ email, password })
  res.status(201).json({ user: publicUser(user), token })
})

router.post('/login', validate.login, async (req, res) => {
  const { email, password } = req.body ?? {}

  const user = await req.app.locals.users.findUserByEmail(email)
  if (!user || !passwordMatches(password, user.passwordHash)) {
    return res.status(401).json({ message: 'Email or password is incorrect.' })
  }

  const token = await req.app.locals.users.createSession(user.id, user.passwordHash)
  if (!token) return res.status(401).json({ message: 'Email or password is incorrect.' })
  res.json({ user: publicUser(user), token })
})

router.post('/logout', requireAuth, async (req, res) => {
  await req.app.locals.users.endSession(req.token)
  res.status(204).end()
})

router.post('/forgot-password', validate.forgotPassword, async (req, res) => {
  const { email } = req.body ?? {}

  const user = await req.app.locals.users.findUserByEmail(email)
  if (user) {
    console.log('Reset email sent to ' + user.email)
  }

  res.json({ message: 'If an account exists for that email, a reset link has been sent.' })
})

module.exports = router
