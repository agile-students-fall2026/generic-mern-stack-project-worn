const crypto = require('node:crypto')
const mongoose = require('mongoose')
const User = require('../models/User')
const Item = require('../models/Item')
const Wear = require('../models/Wear')
const { normalizeEmail, hashPassword } = require('./accountFields')
const { signToken, readToken } = require('../utils/jwt')

const RESET_LINK_MINUTES = 30

function digest(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

function findUserByEmail(email) {
  return User.findOne({ email: normalizeEmail(email) }).select('+passwordHash')
}

// #130 Sign Up: save the user and hand back a JWT
async function register({ email, password }) {
  const normalized = normalizeEmail(email)
  const user = await User.create({
    email: normalized, name: normalized.split('@')[0], passwordHash: hashPassword(password),
  })
  return { user, token: signToken(user) }
}

// #131 Log In: sign a JWT, unless the password changed since it was checked
async function createSession(userId, passwordHash) {
  const user = await User.findOne({ _id: userId, passwordHash }).select('+tokenVersion')
  return user ? signToken(user) : null
}

async function userForToken(token) {
  const claims = readToken(token)
  if (!claims || !mongoose.isObjectIdOrHexString(claims.userId)) return null
  const user = await User.findOne({ _id: claims.userId }).select('+tokenVersion')
  if (!user || (user.tokenVersion ?? 0) !== claims.version) return null
  return user
}

// JWTs live in the browser, so logging out is the front-end deleting its token.
async function endSession() {}

// #143 Reset Password: new password, every old token stops working, and the
// caller gets a fresh token so this device stays logged in.
async function updatePassword(userId, password) {
  const user = await User.findOneAndUpdate(
    { _id: userId },
    { $set: { passwordHash: hashPassword(password) }, $inc: { tokenVersion: 1 } },
    { returnDocument: 'after' },
  ).select('+tokenVersion').orFail()
  return signToken(user)
}

// #142 Edit Email
function updateEmail(userId, email) {
  return User.findByIdAndUpdate(userId, { email: normalizeEmail(email) }, { new: true, runValidators: true }).orFail()
}

// #144 Forgot Password, step 1: a one-time reset token. Only its hash is stored.
async function createPasswordReset(email) {
  const token = crypto.randomBytes(32).toString('hex')
  const user = await User.findOneAndUpdate(
    { email: normalizeEmail(email) },
    { $set: { resetTokenDigest: digest(token), resetTokenExpires: new Date(Date.now() + RESET_LINK_MINUTES * 60 * 1000) } },
    { returnDocument: 'after' },
  )
  return user ? { user, token } : null
}

// #144 Forgot Password, step 2: use the token once to set a new password.
async function resetPassword(token, password) {
  const user = await User.findOneAndUpdate(
    { resetTokenDigest: digest(token), resetTokenExpires: { $gt: new Date() } },
    {
      $set: { passwordHash: hashPassword(password) },
      $unset: { resetTokenDigest: 1, resetTokenExpires: 1 },
      $inc: { tokenVersion: 1 },
    },
    { returnDocument: 'after' },
  )
  return Boolean(user)
}

function deleteUser(userId) {
  return mongoose.connection.transaction(async session => {
    await User.deleteOne({ _id: userId }, { session })
    const itemIds = await Item.distinct('_id', { userId }).session(session)
    await Wear.deleteMany({ itemId: { $in: itemIds } }, { session })
    await Item.deleteMany({ userId }, { session })
  })
}

module.exports = {
  findUserByEmail, register, createSession, userForToken, endSession, updatePassword, updateEmail,
  createPasswordReset, resetPassword, deleteUser,
}