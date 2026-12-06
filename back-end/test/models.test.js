const assert = require('node:assert/strict')
const { Types } = require('mongoose')
const User = require('../models/User')
const Item = require('../models/Item')
const Wear = require('../models/Wear')

const userFields = { name: 'Sam', email: '  Sam@Example.com ', passwordHash: 'stored-hash' }
const itemFields = { userId: new Types.ObjectId(), name: 'Shirt', category: 'Tops', price: 25 }
const wearFields = { itemId: new Types.ObjectId(), date: '2024-02-29' }

function invalid(document, path) {
  return assert.rejects(document.validate(), err =>
    err.name === 'ValidationError' && Object.hasOwn(err.errors, path))
}

describe('Mongoose models', () => {
  it('normalizes the email and omits the password hash from JSON', async () => {
    const user = new User(userFields)
    await user.validate()
    assert.equal(user.email, 'sam@example.com')
    assert.equal(Object.hasOwn(user.toJSON(), 'passwordHash'), false)
  })

  it('requires a name, valid email and password hash', async () => {
    for (const [path, value] of [['name', ' '], ['email', 'invalid'], ['passwordHash', undefined]]) {
      await invalid(new User({ ...userFields, [path]: value }), path)
    }
  })

  it('accepts a free item with an owner and an optional purchase date', async () => {
    const item = new Item({ ...itemFields, price: '0', purchaseDate: '' })
    await item.validate()
    assert.equal(item.price, 0)
    assert.equal(item.purchaseDate, null)
  })

  it('rejects missing ownership, invalid item fields and impossible dates', async () => {
    for (const [path, value] of [
      ['userId', undefined], ['userId', 'bad-id'], ['name', ' '], ['category', 'unknown'],
      ['price', -1], ['price', Infinity], ['price', true], ['purchaseDate', '2025-02-29'],
    ]) {
      await invalid(new Item({ ...itemFields, [path]: value }), path)
    }
  })

  it('accepts one logged wear and a bulk estimate against the same item', async () => {
    const logged = new Wear({ ...wearFields, type: 'logged' })
    const estimate = new Wear({ ...wearFields, type: 'estimate', count: '3' })
    await logged.validate()
    await estimate.validate()
    assert.equal(logged.count, undefined)
    assert.equal(logged.period, undefined)
    assert.equal(estimate.count, 3)
    assert.equal(estimate.period, 'all-time')
    estimate.period = 'last-year'
    await estimate.validate()
  })

  it('requires an item, a real calendar date and a known wear type', async () => {
    for (const [path, value] of [['itemId', undefined], ['date', '2025-02-29'], ['type', 'other']]) {
      await invalid(new Wear({ ...wearFields, type: 'logged', [path]: value }), path)
    }
  })

  it('reserves estimate fields for estimates and checks the count and period', async () => {
    for (const count of [undefined, 0, -1, 2.5, Number.MAX_SAFE_INTEGER + 1, true]) {
      await invalid(new Wear({ ...wearFields, type: 'estimate', count }), 'count')
    }
    await invalid(new Wear({ ...wearFields, type: 'estimate', count: 2, period: 'unknown' }), 'period')
    await invalid(new Wear({ ...wearFields, type: 'logged', count: 4 }), 'count')
    await invalid(new Wear({ ...wearFields, type: 'logged', period: 'this-year' }), 'period')
  })
})
