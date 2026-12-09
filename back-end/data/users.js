const crypto = require('node:crypto')
const mongoose = require('mongoose')
const User = require('../models/User')
const Item = require('../models/Item')
const Wear = require('../models/Wear')
const { normalizeEmail, hashPassword } = require('./accountFields')

function digest(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

function findUserByEmail(email) {
  return User.findOne({ email: normalizeEmail(email) }).select('+passwordHash')
}

async function register({ email, password }) {
  const normalized = normalizeEmail(email)
  const token = crypto.randomBytes(24).toString('hex')
  const user = await User.create({
    email: normalized, name: normalized.split('@')[0], passwordHash: hashPassword(password),
    sessionDigests: [digest(token)],
  })
  return { user, token }
}

async function createSession(userId, passwordHash) {
  const token = crypto.randomBytes(24).toString('hex')
  const result = await User.updateOne({ _id: userId, passwordHash }, { $addToSet: { sessionDigests: digest(token) } })
  return result.matchedCount ? token : null
}

function userForToken(token) {
  return User.findOne({ sessionDigests: digest(token) })
}

function endSession(token) {
  const sessionDigest = digest(token)
  return User.updateOne({ sessionDigests: sessionDigest }, { $pull: { sessionDigests: sessionDigest } })
}

function updatePassword(userId, password, token) {
  const sessionDigest = digest(token)
  return User.updateOne({ _id: userId, sessionDigests: sessionDigest }, {
    $set: { passwordHash: hashPassword(password), sessionDigests: [sessionDigest] },
  }).orFail()
}

function updateEmail(userId, email) {
  return User.findByIdAndUpdate(userId, { email: normalizeEmail(email) }, { new: true, runValidators: true }).orFail()
}

function deleteUser(userId) {
  return mongoose.connection.transaction(async session => {
    await User.deleteOne({ _id: userId }, { session })
    const itemIds = await Item.distinct('_id', { userId }).session(session)
    await Wear.deleteMany({ itemId: { $in: itemIds } }, { session })
    await Item.deleteMany({ userId }, { session })
  })
}

module.exports = { findUserByEmail, register, createSession, userForToken, endSession, updatePassword, updateEmail, deleteUser }
