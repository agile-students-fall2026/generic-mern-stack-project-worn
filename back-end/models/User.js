const { Schema, model } = require('mongoose')
const { isValidEmail } = require('../validators')

const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: {
    type: String, required: true, trim: true, lowercase: true, unique: true,
    validate: isValidEmail,
  },
  photoUrl: { type: String, default: null },
  tokenVersion: { type: Number, default: 0, select: false },
  resetTokenDigest: { type: String, select: false },
  resetTokenExpires: { type: Date, select: false },
  passwordHash: { type: String, required: true, select: false },
}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform(doc, user) {
      delete user.passwordHash
      delete user.tokenVersion
      delete user.resetTokenDigest
      delete user.resetTokenExpires
      return user
    },
  },
})

module.exports = model('User', userSchema)
