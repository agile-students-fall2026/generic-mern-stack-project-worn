const assert = require('node:assert/strict')
const { mock } = require('node:test')
const mongoose = require('mongoose')
const User = require('../models/User')
const Item = require('../models/Item')
const Wear = require('../models/Wear')
const { items } = require('../data/items')
const { wears } = require('../data/wears')
const demoUser = require('../data/demoUser')
const { passwordMatches } = require('../data/accountFields')
const { buildDemo, saveDemo } = require('../scripts/seed-demo')

describe('demo database seed', () => {
  it('preserves each fixture and links its wears to the correct owner and item', async () => {
    const demo = await buildDemo()
    assert.equal(demo.user.email, demoUser.email)
    assert.ok(passwordMatches(demoUser.password, demo.user.passwordHash))
    assert.equal(demo.items.length, items.length)
    assert.equal(demo.wears.length, wears.length)

    const itemIds = new Map()
    items.forEach(({ id, ...fields }, i) => {
      const { _id, userId, ...stored } = demo.items[i].toObject()
      assert.deepEqual(stored, fields)
      assert.ok(userId.equals(demo.user._id))
      itemIds.set(id, _id)
    })
    wears.forEach(({ itemId, id, ...fields }, i) => {
      const stored = demo.wears[i].toObject()
      assert.ok(stored.itemId.equals(itemIds.get(itemId)), id)
      delete stored._id
      delete stored.itemId
      assert.deepEqual(stored, fields)
    })
  })

  it('reuses stable IDs and only inserts missing records in a single session', async () => {
    const first = await buildDemo()
    const second = await buildDemo()
    const ids = demo => [demo.user, ...demo.items, ...demo.wears].map(doc => doc.id)
    assert.deepEqual(ids(first), ids(second))
    assert.equal(new Set(ids(first)).size, ids(first).length)

    const session = {}
    try {
      mock.method(mongoose.connection, 'transaction', work => work(session))
      for (const Model of [User, Item, Wear]) mock.method(Model, 'init', async () => {})
      const userWrite = mock.method(User, 'updateOne', async () => ({ upsertedCount: 1 }))
      const itemWrite = mock.method(Item, 'bulkWrite', async ops => ({ upsertedCount: ops.length }))
      const wearWrite = mock.method(Wear, 'bulkWrite', async ops => ({ upsertedCount: ops.length }))

      assert.deepEqual(await saveDemo(second), { users: 1, items: items.length, wears: wears.length })
      const [filter, update, options] = userWrite.mock.calls[0].arguments
      assert.deepEqual(filter, { _id: second.user._id, email: demoUser.email })
      assert.deepEqual(Object.keys(update), ['$setOnInsert'])
      assert.equal(options.session, session)
      assert.equal(options.upsert, true)
      for (const [write, docs, ownerField] of [
        [itemWrite, second.items, 'userId'], [wearWrite, second.wears, 'itemId'],
      ]) {
        const [ops, opts] = write.mock.calls[0].arguments
        assert.equal(opts.session, session)
        ops.forEach(({ updateOne }, i) => {
          assert.deepEqual(updateOne.filter, { _id: docs[i]._id, [ownerField]: docs[i][ownerField] })
          assert.deepEqual(updateOne.update, { $setOnInsert: docs[i].toObject() })
          assert.equal(updateOne.upsert, true)
        })
      }
    } finally {
      mock.restoreAll()
    }
  })
})
