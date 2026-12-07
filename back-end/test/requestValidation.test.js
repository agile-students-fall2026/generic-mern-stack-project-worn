const request = require('supertest')
const { expect } = require('chai')
const app = require('../app')

describe('request validation', () => {
  it('returns the first signup error without echoing credentials', async () => {
    await request(app).post('/api/auth/signup')
      .send({ email: ['sam@example.com'], password: 12345678 })
      .expect(400, { message: 'Enter a valid email address.' })
  })

  it('rejects a malformed edit before changing the item', async () => {
    const path = '/api/items/item-2'
    const before = await request(app).get(path).expect(200)
    await request(app).post(path + '/edit')
      .send({ ...before.body, name: 'Changed', price: [25] })
      .expect(200, { error: 'name, price and category are required' })
    const after = await request(app).get(path).expect(200)
    expect(after.body).to.deep.equal(before.body)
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

  it('rejects an impossible wear date and accepts a leap day', async () => {
    const path = '/api/items/item-2/wears'
    await request(app).post(path).send({ date: '2025-02-29' })
      .expect(400, { message: 'date must be a real date in YYYY-MM-DD format' })
    const wear = await request(app).post(path).send({ date: '2024-02-29' }).expect(201)
    expect(wear.body.date).to.equal('2024-02-29')
    await request(app).delete('/api/wears/' + wear.body.id).expect(200)
  })
})
