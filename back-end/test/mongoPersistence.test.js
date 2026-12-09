const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const mongoose = require('mongoose')
const request = require('supertest')
const { createApp } = require('../app')
const User = require('../models/User')
const Wear = require('../models/Wear')
const users = require('../data/users')

// Use the team's isolated test database only when explicitly configured.
const uri = process.env.TEST_MONGODB_URI
const describeWithDatabase = uri ? describe : describe.skip
describeWithDatabase('Atlas persistence', function () {
  this.timeout(60000)
  const emails = [0, 1].map(() => 'test-' + randomUUID() + '@example.com')

  before(async () => {
    await mongoose.connect(uri)
    await Promise.all(mongoose.modelNames().map(name => mongoose.model(name).init()))
  })

  after(async () => {
    try {
      if (mongoose.connection.readyState === 1) {
        const ids = await User.distinct('_id', { email: { $in: emails } })
        for (const id of ids) await users.deleteUser(id)
      }
    } finally {
      await mongoose.disconnect()
    }
  })

  it('keeps the item and its wears across reconnection and isolates a second account', async () => {
    let api = request(createApp())
    const tokens = []
    for (const email of emails) {
      const { body } = await api.post('/api/auth/signup').send({ email, password: randomUUID() }).expect(201)
      tokens.push('Bearer ' + body.token)
    }
    const [owner, other] = tokens
    const { body: item } = await api.post('/api/items/new').set('Authorization', owner)
      .send({ name: 'Test coat', category: 'Outerwear', price: 60, pastWears: 3 }).expect(200)
    assert.ok(item.id)
    const path = '/api/items/' + item.id
    const { body: wear } = await api.post(path + '/wears').set('Authorization', owner)
      .send({ date: '2026-01-15' }).expect(201)

    await mongoose.disconnect()
    await mongoose.connect(uri)
    api = request(createApp())
    await api.get(path).set('Authorization', owner).expect(200, item)
    const history = await api.get(path + '/wears').set('Authorization', owner).expect(200)
    assert.equal(history.body.length, 2)
    assert.ok(history.body.some(record => record.type === 'estimate' && record.count === 3))
    assert.ok(history.body.some(record => record.id === wear.id))

    await api.get('/api/items').set('Authorization', other).expect(200, [])
    await api.get(path).set('Authorization', other).expect(404)
    await api.get('/api/wears?itemId=' + item.id).set('Authorization', other).expect(200, [])
    await api.delete('/api/wears/' + wear.id).set('Authorization', other).expect(404)
    await api.post(path + '/delete').set('Authorization', other).expect(200, { error: 'item not found' })

    await api.post(path + '/delete').set('Authorization', owner).expect(200, { id: item.id, message: 'item deleted' })
    assert.equal(await Wear.countDocuments({ itemId: item.id }), 0)
  })
})
