const { expect } = require('chai')
const request = require('supertest')
const app = require('./support/app').testApp()
const users = require('./support/users')

function forgotPassword(email = 'demo@worn.app') {
  return request(app).post('/api/auth/forgot-password').send({ email })
}

function resetPassword(body) {
  return request(app).post('/api/auth/reset-password').send(body)
}

function logIn(password) {
  return request(app).post('/api/auth/login').send({ email: 'demo@worn.app', password })
}

describe('Forgot password reset link', () => {
  let originalLog
  let logged

  beforeEach(() => {
    users.resetUsers()
    logged = []
    originalLog = console.log
    console.log = message => logged.push(message)
  })

  afterEach(() => {
    console.log = originalLog
  })

  function linkToken() {
    const line = logged.find(message => message.includes('/profile/reset-password?token='))
    return line.split('token=')[1]
  }

  it('prints a reset link for an existing account only', async () => {
    await forgotPassword('nobody@example.com').expect(200)
    expect(logged).to.be.empty

    await forgotPassword().expect(200)
    expect(linkToken()).to.match(/^[a-f0-9]{64}$/)
  })

  it('sets a new password with the link token', async () => {
    await forgotPassword()
    const response = await resetPassword({
      token: linkToken(), newPassword: 'freshpass1', confirmPassword: 'freshpass1',
    }).expect(200)

    expect(response.body.message).to.equal('Password updated. You can log in now.')
    await logIn('password123').expect(401)
    await logIn('freshpass1').expect(200)
  })

  it('only works once', async () => {
    await forgotPassword()
    const token = linkToken()
    await resetPassword({ token, newPassword: 'freshpass1', confirmPassword: 'freshpass1' }).expect(200)

    const response = await resetPassword({ token, newPassword: 'freshpass2', confirmPassword: 'freshpass2' })
      .expect(400)
    expect(response.body.message).to.equal('This reset link is invalid or has expired.')
  })

  it('logs out sessions that were open before the reset', async () => {
    const oldToken = (await logIn('password123')).body.token
    await forgotPassword()
    await resetPassword({ token: linkToken(), newPassword: 'freshpass1', confirmPassword: 'freshpass1' })

    await request(app).get('/api/profile').set('Authorization', `Bearer ${oldToken}`).expect(401)
  })

  it('rejects an unknown token', async () => {
    await resetPassword({ token: 'not-a-real-token', newPassword: 'freshpass1', confirmPassword: 'freshpass1' })
      .expect(400)
  })

  it('validates the new password before using the token', async () => {
    await forgotPassword()
    const token = linkToken()

    let response = await resetPassword({ token, newPassword: 'short', confirmPassword: 'short' }).expect(400)
    expect(response.body.message).to.equal('Use at least 8 characters.')

    response = await resetPassword({ token, newPassword: 'freshpass1', confirmPassword: 'different1' }).expect(400)
    expect(response.body.message).to.equal("Passwords don't match.")

    await resetPassword({ token, newPassword: 'freshpass1', confirmPassword: 'freshpass1' }).expect(200)
  })
})