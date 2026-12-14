const { expect } = require('chai')
const jwt = require('jsonwebtoken')
const request = require('supertest')
const { signToken, readToken } = require('../utils/jwt')
const app = require('./support/app').testApp()

const user = { _id: 'user-1', tokenVersion: 2 }

describe('JWT helper (#129)', () => {
  it('signs a token with only the user id and token version, valid for 7 days', () => {
    const payload = jwt.decode(signToken(user))
    expect(payload).to.have.all.keys('sub', 'v', 'iat', 'exp')
    expect(payload).to.include({ sub: 'user-1', v: 2 })
    expect(payload.exp - payload.iat).to.equal(7 * 24 * 60 * 60)
  })

  it('reads back a token it signed', () => {
    expect(readToken(signToken(user))).to.deep.equal({ userId: 'user-1', version: 2 })
  })

  it('rejects a tampered token', () => {
    const [header, , signature] = signToken(user).split('.')
    const forged = Buffer.from(JSON.stringify({ sub: 'someone-else', v: 2 })).toString('base64url')
    expect(readToken(`${header}.${forged}.${signature}`)).to.equal(null)
  })

  it('rejects a token signed with a different secret', () => {
    expect(readToken(jwt.sign({ sub: 'user-1', v: 2 }, 'wrong-secret'))).to.equal(null)
  })

  it('rejects an expired token', () => {
    const expired = jwt.sign({ sub: 'user-1', v: 2, exp: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET)
    expect(readToken(expired)).to.equal(null)
  })

  it('rejects an unsigned token (alg: none)', () => {
    expect(readToken(jwt.sign({ sub: 'user-1', v: 2 }, null, { algorithm: 'none' }))).to.equal(null)
  })

  it('rejects text that is not a JWT', () => {
    expect(readToken('not-a-token')).to.equal(null)
  })
})

describe('Protected routes without a valid token (#129)', () => {
  const protectedRoutes = [
    ['get', '/api/profile'],
    ['post', '/api/auth/logout'],
    ['get', '/api/items'],
    ['get', '/api/items/1'],
    ['post', '/api/items/new'],
    ['post', '/api/items/1/edit'],
    ['post', '/api/items/1/delete'],
    ['get', '/api/wears'],
    ['post', '/api/items/1/wears'],
    ['delete', '/api/wears/1'],
  ]

  for (const [method, path] of protectedRoutes) {
    it(`${method.toUpperCase()} ${path} responds 401 with no token`, async () => {
      const response = await request(app)[method](path).expect(401)
      expect(response.body.message).to.equal('Please log in again.')
    })
  }

  it('responds 401 to a token signed with a different secret', async () => {
    await request(app)
      .get('/api/items')
      .set('Authorization', `Bearer ${jwt.sign({ sub: 'user-1', v: 0 }, 'wrong-secret')}`)
      .expect(401)
  })

  it('leaves the categories list public', async () => {
    await request(app).get('/api/categories').expect(200)
  })
})
