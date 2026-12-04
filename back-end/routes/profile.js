const express = require('express')
const users = require('../data/users')
const requireAuth = require('../middleware/requireAuth')
const validate = require('../validators')

const router = express.Router()

router.use(requireAuth)

router.get('/', (req, res) => {
  res.json({ user: users.publicUser(req.user) })
})

router.post('/password', validate.changePassword, (req, res) => {
  const { newPassword } = req.body ?? {}

  users.updatePassword(req.user.id, newPassword, req.token)
  res.json({ message: 'Password updated.' })
})

router.post('/email', validate.changeEmail, (req, res) => {
  const { newEmail } = req.body ?? {}

  const existingUser = users.findUserByEmail(newEmail)
  if (existingUser && existingUser.id === req.user.id) {
    return res.status(409).json({ message: 'That is already your email.' })
  }
  if (existingUser) {
    return res.status(409).json({ message: 'An account with that email already exists.' })
  }

  users.updateEmail(req.user.id, newEmail)
  res.json({ user: users.publicUser(req.user) })
})

router.delete('/', (req, res) => {
  users.deleteUser(req.user.id)
  res.status(204).end()
})

module.exports = router