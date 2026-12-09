const express = require('express')
const { publicUser } = require('../data/accountFields')
const requireAuth = require('../middleware/requireAuth')
const validate = require('../validators')

const router = express.Router()

router.use(requireAuth)

router.get('/', (req, res) => {
  res.json({ user: publicUser(req.user) })
})

router.post('/password', validate.changePassword, async (req, res) => {
  const { newPassword } = req.body ?? {}

  const token = await req.app.locals.users.updatePassword(req.user.id, newPassword, req.token)
  res.json({ message: 'Password updated.', token })
})

router.post('/email', validate.changeEmail, async (req, res) => {
  const { newEmail } = req.body ?? {}

  const existingUser = await req.app.locals.users.findUserByEmail(newEmail)
  if (existingUser && existingUser.id === req.user.id) {
    return res.status(409).json({ message: 'That is already your email.' })
  }
  if (existingUser) {
    return res.status(409).json({ message: 'An account with that email already exists.' })
  }

  const updated = await req.app.locals.users.updateEmail(req.user.id, newEmail)
  res.json({ user: publicUser(updated) })
})

router.delete('/', async (req, res) => {
  await req.app.locals.users.deleteUser(req.user.id)
  res.status(204).end()
})

module.exports = router