const path = require('node:path')
const fs = require('node:fs/promises')
const { randomUUID } = require('node:crypto')

const uploads = path.join(__dirname, '../public/uploads')
const photoExtensions = new Map([
  ['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/gif', 'gif'], ['image/webp', 'webp'],
  ['image/avif', 'avif'], ['image/heic', 'heic'], ['image/heif', 'heif'], ['image/bmp', 'bmp'],
])

async function savePhoto(file) {
  const extension = photoExtensions.get(file.mimetype)
  if (!extension) return null
  const filename = randomUUID() + '.' + extension
  const filePath = path.join(uploads, filename)
  await fs.mkdir(uploads, { recursive: true })
  await fs.writeFile(filePath, file.buffer, { flag: 'wx' })
  return { url: '/static/uploads/' + filename, filePath }
}

module.exports = { savePhoto }