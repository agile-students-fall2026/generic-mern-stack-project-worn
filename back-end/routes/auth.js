const express = require('express')
const users = require('../data/users')
const requireAuth = require('../middleware/requireAuth')
const validate = require('../validators')

const router = express.Router()

router.post('/signup', validate.signup, (req, res) => {
  const { email, password } = req.body ?? {}

  if (users.findUserByEmail(email)) {
    return res.status(409).json({ message: 'An account with that email already exists.' })
  }

  const user = users.createUser({ email, password })
  const token = users.createSession(user.id)
  res.status(201).json({ user: users.publicUser(user), token })
})

router.post('/login', validate.login, (req, res) => {
  const { email, password } = req.body ?? {}

  const user = users.findUserByEmail(email)
  if (!user || !users.passwordMatches(password, user.passwordHash)) {
    return res.status(401).json({ message: 'Email or password is incorrect.' })
  }

  const token = users.createSession(user.id)
  res.json({ user: users.publicUser(user), token })
})

router.post('/logout', requireAuth, (req, res) => {
  users.endSession(req.token)
  res.status(204).end()
})

router.post('/forgot-password', validate.forgotPassword, (req, res) => {
  const { email } = req.body ?? {}

  const user = users.findUserByEmail(email)
  if (user) {
    console.log('Reset email sent to ' + user.email)
  }

  res.json({ message: 'If an account exists for that email, a reset link has been sent.' })
})

module.exports = router
