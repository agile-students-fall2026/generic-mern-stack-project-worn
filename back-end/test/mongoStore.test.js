const assert = require('node:assert/strict')
const { mock } = require('node:test')
const { createHash } = require('node:crypto')
const { unlink } = require('node:fs/promises')
const path = require('node:path')
const request = require('supertest')
const { Types, connection } = require('mongoose')
const app = require('../app')
const User = require('../models/User')
const Item = require('../models/Item')
const Wear = require('../models/Wear')

describe('MongoDB closet API', () => {
  const owner = new Types.ObjectId()
  const itemId = new Types.ObjectId()
  afterEach(() => mock.restoreAll())

  function authenticate() {
    mock.method(User.collection, 'findOne', async filter => {
      assert.equal(filter.sessionDigests, createHash('sha256').update('token').digest('hex'))
      return { _id: owner, email: 'owner@example.com' }
    })
  }

  it('requires a session before reading the closet', async () => {
    await request(app).get('/api/items').expect(401)
  })

  it('stores the session digest with the new user and resolves the bearer token on later requests', async () => {
    let stored
    mock.method(User.collection, 'insertOne', async doc => {
      stored = doc
      return { insertedId: doc._id }
    })
    mock.method(User.collection, 'findOne', async filter => {
      if (filter.email) return null
      assert.deepEqual(stored.sessionDigests, [filter.sessionDigests])
      return stored
    })
    const { body } = await request(app).post('/api/auth/signup')
      .send({ email: 'sam@example.com', password: 'example-password' }).expect(201)
    assert.equal(stored.sessionDigests[0], createHash('sha256').update(body.token).digest('hex'))
    assert.ok(!Object.hasOwn(body.user, 'sessionDigests'))
    await request(app).get('/api/profile').set('Authorization', 'Bearer ' + body.token)
      .expect(200, { user: body.user })
  })

  it('queries MongoDB with the authenticated owner and exposes the public item fields', async () => {
    authenticate()
    mock.method(Item.collection, 'find', async filter => {
      assert.deepEqual(filter, { userId: owner })
      return { toArray: async () => [{ _id: itemId, userId: owner, name: 'Hat', price: 5, category: 'Tops' }] }
    })
    const { body } = await request(app).get('/api/items').set('Authorization', 'Bearer token').expect(200)
    assert.deepEqual(body, [{ id: String(itemId), name: 'Hat', price: 5, category: 'Tops', purchaseDate: null, imageUrl: null }])
  })

  it('looks up an item by both owner and ID before editing or logging a wear', async () => {
    authenticate()
    const lookup = mock.method(Item.collection, 'findOne', async filter => {
      assert.deepEqual(filter, { _id: itemId, userId: owner })
      return null
    })
    await request(app).post('/api/items/' + itemId + '/edit').set('Authorization', 'Bearer token')
      .expect(200, { error: 'item not found' })
    await request(app).post('/api/items/' + itemId + '/wears').set('Authorization', 'Bearer token')
      .expect(404, { message: 'item not found' })
    assert.equal(lookup.mock.callCount(), 2)
  })

  it('persists the item and initial estimate together using the session owner', async () => {
    authenticate()
    mock.method(connection, 'transaction', work => work(null))
    mock.method(User.collection, 'updateOne', async filter => {
      assert.deepEqual(filter, { _id: owner })
      return { matchedCount: 1, modifiedCount: 1 }
    })
    const saveItem = mock.method(Item.collection, 'insertOne', async doc => ({ insertedId: doc._id }))
    const saveWear = mock.method(Wear.collection, 'insertOne', async doc => ({ insertedId: doc._id }))
    const { body } = await request(app).post('/api/items/new').set('Authorization', 'Bearer token')
      .send({ name: 'Hat', price: '5', category: 'Tops', pastWears: 2, userId: new Types.ObjectId() })
      .expect(200)
    const [item] = saveItem.mock.calls[0].arguments
    const [wear] = saveWear.mock.calls[0].arguments
    assert.equal(body.id, String(item._id))
    assert.ok(item.userId.equals(owner))
    assert.ok(wear.itemId.equals(item._id))
    assert.equal(wear.type, 'estimate')
    assert.equal(wear.count, 2)
  })

  it('saves an uploaded photo on the authenticated item and serves it', async () => {
    authenticate()
    mock.method(connection, 'transaction', work => work(null))
    mock.method(User.collection, 'updateOne', async () => ({ matchedCount: 1 }))
    const insert = mock.method(Item.collection, 'insertOne', async doc => ({ insertedId: doc._id }))
    const photo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jQf8AAAAASUVORK5CYII=', 'base64')
    const { body } = await request(app).post('/api/items/new').set('Authorization', 'Bearer token')
      .field('name', 'Shirt').field('category', 'Tops').field('price', '12')
      .attach('photo', photo, { filename: 'shirt.png', contentType: 'image/png' }).expect(200)
    assert.match(body.imageUrl, /^\/static\/uploads\/[a-f0-9-]{36}\.png$/)
    try {
      const [item] = insert.mock.calls[0].arguments
      assert.ok(item.userId.equals(owner))
      assert.equal(item.imageUrl, body.imageUrl)
      const response = await request(app).get(body.imageUrl).expect(200)
      assert.deepEqual(response.body, photo)
    } finally {
      await unlink(path.join(__dirname, '../public/uploads', path.basename(body.imageUrl)))
    }
  })

  it('restricts wear deletion to items owned by the current user', async () => {
    authenticate()
    const wearId = new Types.ObjectId()
    mock.method(Item.collection, 'distinct', async (field, filter) => {
      assert.equal(field, '_id')
      assert.deepEqual(filter, { userId: owner })
      return [itemId]
    })
    mock.method(Wear.collection, 'findOneAndDelete', async filter => {
      assert.deepEqual(filter, { _id: wearId, itemId: { $in: [itemId] } })
      return null
    })
    await request(app).delete('/api/wears/' + wearId).set('Authorization', 'Bearer token')
      .expect(404, { message: 'wear not found' })
  })
})
