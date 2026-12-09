const express = require('express')
const multer = require('multer')
const path = require('node:path')
const fs = require('node:fs/promises')
const { randomUUID } = require('node:crypto')
const requireAuth = require('../middleware/requireAuth')
const validate = require('../validators')
const { categories } = require('../data/categories')

const router = express.Router()
const upload = multer({ limits: { fileSize: 10 * 1024 * 1024, files: 1 } })
const uploads = path.join(__dirname, '../public/uploads')
const photoExtensions = new Map([
  ['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/gif', 'gif'], ['image/webp', 'webp'],
  ['image/avif', 'avif'], ['image/heic', 'heic'], ['image/heif', 'heif'], ['image/bmp', 'bmp'],
])

router.get('/categories', (req, res) => res.json(categories))
router.use(['/items', '/wears'], requireAuth)

function itemFields({ name, category, price, purchaseDate, imageUrl }) {
  return { name, category, price: Number(price), purchaseDate: purchaseDate || null, imageUrl: imageUrl || null }
}

function publicItem(item) {
  return { id: item.id, ...itemFields(item) }
}

function publicWear({ id, itemId, type, date, period, count }) {
  const wear = { id, itemId: String(itemId), type, date }
  if (type === 'estimate') Object.assign(wear, { period, count })
  return wear
}

function missingItem(res) {
  return res.json({ error: 'item not found' })
}

function missingDetail(res) {
  return res.status(404).json({ message: 'item not found' })
}

function requireItem(onMissing) {
  return async (req, res, next) => {
    const item = await req.app.locals.store.getItem(req.user.id, req.params.itemId)
    if (!item) return onMissing(res)
    res.locals.item = item
    next()
  }
}

router.get('/items', async (req, res) => {
  const items = await req.app.locals.store.getItems(req.user.id)
  res.json(items.map(publicItem))
})

router.get('/items/:itemId', requireItem(missingDetail), (req, res) => res.json(publicItem(res.locals.item)))

router.get('/wears', async (req, res) => {
  const wears = await req.app.locals.store.getWears(req.user.id, req.query.itemId)
  res.json(wears.map(publicWear))
})

router.get('/items/:itemId/wears', requireItem(missingItem), async (req, res) => {
  const wears = await req.app.locals.store.getWears(req.user.id, req.params.itemId)
  res.json(wears.map(publicWear))
})

// #145 Saves an uploaded photo into public/uploads and returns the URL to store
// on the item, or null for a file type we don't accept.
async function savePhoto(file) {
  const extension = photoExtensions.get(file.mimetype)
  if (!extension) return null
  const filename = randomUUID() + '.' + extension
  const filePath = path.join(uploads, filename)
  await fs.mkdir(uploads, { recursive: true })
  await fs.writeFile(filePath, file.buffer, { flag: 'wx' })
  return { url: '/static/uploads/' + filename, filePath }
}

router.post('/items/new', upload.single('photo'), validate.addItem, async (req, res) => {
  const fields = itemFields(req.body)
  let photo
  if (req.file) {
    photo = await savePhoto(req.file)
    if (!photo) return res.status(400).json({ message: 'Unsupported photo format.' })
    fields.imageUrl = photo.url
  }
  try {
    const item = await req.app.locals.store.createItem(req.user.id, fields, Number(req.body.pastWears))
    res.json(publicItem(item))
  } catch (err) {
    if (photo) await fs.unlink(photo.filePath)
    if (err.name === 'ValidationError') return res.json({ error: 'could not save item' })
    throw err
  }
})

router.post('/items/:itemId/edit', requireItem(missingItem), upload.single('photo'), validate.editItem, async (req, res) => {
  const fields = itemFields(req.body)
  let photo
  if (req.file) {
    // #145 A new photo was picked: save the file and store its URL
    photo = await savePhoto(req.file)
    if (!photo) return res.status(400).json({ message: 'Unsupported photo format.' })
    fields.imageUrl = photo.url
  } else if (!fields.imageUrl || fields.imageUrl.startsWith('blob:')) {
    // No new photo: keep the one already saved. A blob: URL only exists in one browser tab.
    delete fields.imageUrl
  }
  try {
    const item = await req.app.locals.store.editItem(req.user.id, req.params.itemId, fields)
    if (!item) {
      if (photo) await fs.unlink(photo.filePath)
      return missingItem(res)
    }
    res.json(publicItem(item))
  } catch (err) {
    if (photo) await fs.unlink(photo.filePath)
    if (err.name === 'ValidationError') return res.json({ error: 'could not save item' })
    throw err
  }
})

router.post('/items/:itemId/delete', async (req, res) => {
  const item = await req.app.locals.store.deleteItem(req.user.id, req.params.itemId)
  return item ? res.json({ id: item.id, message: 'item deleted' }) : missingItem(res)
})

router.post('/items/:itemId/wears', requireItem(missingDetail), validate.logWear, async (req, res) => {
  const date = req.body?.date || new Date().toISOString().slice(0, 10)
  const wear = await req.app.locals.store.addWear(req.user.id, req.params.itemId, { type: 'logged', date })
  return wear ? res.status(201).json(publicWear(wear)) : missingDetail(res)
})

router.post('/items/:itemId/bulk-log', requireItem(missingItem), validate.bulkLog, async (req, res) => {
  const wear = await req.app.locals.store.addWear(req.user.id, req.params.itemId, {
    type: 'estimate', count: Number(req.body.count), period: req.body.period ?? 'all-time',
    date: new Date().toISOString().slice(0, 10),
  })
  return wear ? res.json(publicWear(wear)) : missingItem(res)
})

router.delete('/wears/:id', async (req, res) => {
  const wear = await req.app.locals.store.deleteWear(req.user.id, req.params.id)
  if (!wear) return res.status(404).json({ message: 'wear not found' })
  res.json({ id: wear.id })
})

module.exports = router