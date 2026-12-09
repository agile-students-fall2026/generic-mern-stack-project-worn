const request = require('supertest')
const { expect } = require('chai')
const app = require('./support/app').signedInApp()

describe('request validation', () => {
  it('returns the first signup error without echoing credentials', async () => {
    await request(app).post('/api/auth/signup')
      .send({ email: ['sam@example.com'], password: 12345678 })
      .expect(400, { message: 'Enter a valid email address.' })
  })

  it('rejects a malformed edit before changing the item', async () => {
    const path = '/api/items/item-2'
    const before = await request(app).get('/api/items').expect(200)
    const itemBefore = before.body.find(item => item.id === 'item-2')
    await request(app).post(path + '/edit')
      .send({ ...itemBefore, name: 'Changed', price: [25] })
      .expect(200, { error: 'name, price and category are required' })
    const after = await request(app).get('/api/items').expect(200)
    expect(after.body.find(item => item.id === 'item-2')).to.deep.equal(itemBefore)
  })

  it('rejects array and unsafe integer estimates without adding to history', async () => {
    const path = '/api/items/item-2'
    const before = await request(app).get(path + '/wears')
    for (const count of [[3], Number.MAX_SAFE_INTEGER + 1]) {
      await request(app).post(path + '/bulk-log').send({ count })
        .expect(200, { error: 'estimated wears must be a positive whole number' })
    }
    const after = await request(app).get(path + '/wears')
    expect(after.body).to.deep.equal(before.body)
  })

  it('rejects an impossible wear date', async () => {
    const path = '/api/items/item-2/wears'
    await request(app).post(path).send({ date: '2025-02-29' })
      .expect(400, { message: 'date must be a real date in YYYY-MM-DD format' })
  })
})