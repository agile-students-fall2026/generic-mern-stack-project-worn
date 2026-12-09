const express = require('express')
const users = require('../data/users')
const requireAuth = require('../middleware/requireAuth')
const validate = require('../validators')
const { signToken } = require('../auth/tokens')

const router = express.Router()

router.use(requireAuth)

router.get('/', (req, res) => {
  res.json({ user: users.publicUser(req.user) })
})

// Changing the password logs out every other device. The response carries a
// fresh token so this device stays logged in.
router.post('/password', validate.changePassword, async (req, res) => {
  const { newPassword } = req.body ?? {}

  const user = await users.updatePassword(req.user._id, newPassword)
  res.json({ message: 'Password updated.', token: signToken(user) })
})

router.post('/email', validate.changeEmail, async (req, res) => {
  const { newEmail } = req.body ?? {}

  const existingUser = await users.findUserByEmail(newEmail)
  if (existingUser && existingUser.id === req.user.id) {
    return res.status(409).json({ message: 'That is already your email.' })
  }
  if (existingUser) {
    return res.status(409).json({ message: 'An account with that email already exists.' })
  }

  const user = await users.updateEmail(req.user._id, newEmail)
  res.json({ user: users.publicUser(user) })
})

router.delete('/', async (req, res) => {
  await users.deleteUser(req.user._id)
  res.status(204).end()
})

module.exports = router