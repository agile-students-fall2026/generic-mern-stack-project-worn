const { expect } = require('chai')
const request = require('supertest')
const jwt = require('jsonwebtoken')
const app = require('../app')
const mongoose = require('mongoose')
const { connectTestDb, resetUsers } = require('./helpers/db')

async function logInDemo() {
  const response = await request(app)
    .post('/api/auth/login')
    .send({ email: 'demo@worn.app', password: 'password123' })
  return response.body.token
}

describe('Profile routes', () => {
  before(async function () {
    this.timeout(10000)
    await connectTestDb()
  })

  after(async function () {
    this.timeout(10000)
    await mongoose.disconnect()
  })

  let token

  beforeEach(async () => {
    await resetUsers()
    token = await logInDemo()
  })

  describe('GET /api/profile', () => {
    it('returns the logged-in user', async () => {
      const response = await request(app)
        .get('/api/profile')
        .set('Authorization', `Bearer ${token}`)
        .expect(200)

      expect(response.body.user).to.include({ name: 'Demo User', email: 'demo@worn.app' })
      expect(response.body.user).to.not.have.property('passwordHash')
    })

    it('rejects a request with no token', async () => {
      const response = await request(app).get('/api/profile').expect(401)
      expect(response.body.message).to.equal('Please log in again.')
    })

    it('rejects a token that does not exist', async () => {
      await request(app)
        .get('/api/profile')
        .set('Authorization', 'Bearer made-up-token')
        .expect(401)
    })

    it('rejects a header that is not a Bearer token', async () => {
      await request(app).get('/api/profile').set('Authorization', token).expect(401)
    })

    it('returns a signed JWT that holds only the user id and token version', () => {
      const payload = jwt.decode(token)
      expect(Object.keys(payload).sort()).to.deep.equal(['exp', 'iat', 'sub', 'ver'])
      expect(payload.exp - payload.iat).to.equal(7 * 24 * 60 * 60)
    })

    const rejectedTokens = {
      'a tampered token': () => token.slice(0, -2) + (token.endsWith('aa') ? 'bb' : 'aa'),
      'a token signed with another secret': () => jwt.sign(jwt.decode(token), 'some-other-secret'),
      'an expired token': () => {
        const { sub, ver } = jwt.decode(token)
        return jwt.sign({ sub, ver }, process.env.JWT_SECRET, { expiresIn: -10 })
      },
      'an unsigned token': () => {
        const { sub, ver } = jwt.decode(token)
        return jwt.sign({ sub, ver }, null, { algorithm: 'none' })
      },
    }

    for (const [name, makeToken] of Object.entries(rejectedTokens)) {
      it(`rejects ${name}`, async () => {
        await request(app)
          .get('/api/profile')
          .set('Authorization', `Bearer ${makeToken()}`)
          .expect(401)
      })
    }
  })

  describe('POST /api/auth/logout', () => {
    it('ends the session so the token stops working', async () => {
      await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${token}`)
        .expect(204)

      await request(app)
        .get('/api/profile')
        .set('Authorization', `Bearer ${token}`)
        .expect(401)
    })

    it('rejects a logout with no token', async () => {
      await request(app).post('/api/auth/logout').expect(401)
    })
  })

  describe('DELETE /api/profile', () => {
    it('deletes the account and logs it out', async () => {
      await request(app)
        .delete('/api/profile')
        .set('Authorization', `Bearer ${token}`)
        .expect(204)

      await request(app)
        .get('/api/profile')
        .set('Authorization', `Bearer ${token}`)
        .expect(401)

      await request(app)
        .post('/api/auth/login')
        .send({ email: 'demo@worn.app', password: 'password123' })
        .expect(401)
    })

    it('frees the email so it can sign up again', async () => {
      await request(app)
        .delete('/api/profile')
        .set('Authorization', `Bearer ${token}`)

      await request(app)
        .post('/api/auth/signup')
        .send({ email: 'demo@worn.app', password: 'newpassword' })
        .expect(201)
    })

    it('rejects a delete with no token', async () => {
      await request(app).delete('/api/profile').expect(401)
    })
  })
})
