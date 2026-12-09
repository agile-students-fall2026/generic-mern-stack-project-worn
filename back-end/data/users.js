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

async function register({ email, password }) {
  const normalized = normalizeEmail(email)
  const user = await User.create({
    email: normalized, name: normalized.split('@')[0], passwordHash: hashPassword(password),
  })
  return { user, token: signToken(user) }
}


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


async function endSession() {}

async function updatePassword(userId, password) {
  const user = await User.findOneAndUpdate(
    { _id: userId },
    { $set: { passwordHash: hashPassword(password) }, $inc: { tokenVersion: 1 } },
    { returnDocument: 'after' },
  ).select('+tokenVersion').orFail()
  return signToken(user)
}

function updateEmail(userId, email) {
  return User.findByIdAndUpdate(userId, { email: normalizeEmail(email) }, { new: true, runValidators: true }).orFail()
}

function updatePhoto(userId, photoUrl) {
  return User.findByIdAndUpdate(userId, { photoUrl }, { new: true, runValidators: true }).orFail()
}


async function createPasswordReset(email) {
  const token = crypto.randomBytes(32).toString('hex')
  const user = await User.findOneAndUpdate(
    { email: normalizeEmail(email) },
    { $set: { resetTokenDigest: digest(token), resetTokenExpires: new Date(Date.now() + RESET_LINK_MINUTES * 60 * 1000) } },
    { returnDocument: 'after' },
  )
  return user ? { user, token } : null
}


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
  createPasswordReset, resetPassword, deleteUser, updatePhoto,
}