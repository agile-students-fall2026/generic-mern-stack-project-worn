const express = require('express')
const multer = require('multer')
const fs = require('node:fs/promises')
const { publicUser } = require('../data/accountFields')
const requireAuth = require('../middleware/requireAuth')
const validate = require('../validators')
const { savePhoto } = require('../utils/photos')

const router = express.Router()
const upload = multer({ limits: { fileSize: 10 * 1024 * 1024, files: 1 } })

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

router.post('/photo', upload.single('photo'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Choose a photo to upload.' })

  const photo = await savePhoto(req.file)
  if (!photo) return res.status(400).json({ message: 'Unsupported photo format.' })

  try {
    const updated = await req.app.locals.users.updatePhoto(req.user.id, photo.url)
    res.json({ user: publicUser(updated) })
  } catch (err) {
    await fs.unlink(photo.filePath)
    throw err
  }
})

router.delete('/', async (req, res) => {
  await req.app.locals.users.deleteUser(req.user.id)
  res.status(204).end()
})

module.exports = router