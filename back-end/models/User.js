const { Schema, model } = require('mongoose')
const { isValidEmail } = require('../validators')

const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: {
    type: String, required: true, trim: true, lowercase: true, unique: true,
    validate: isValidEmail,
  },
  sessionDigests: { type: [String], select: false, default: undefined },
  passwordHash: { type: String, required: true, select: false },
}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform(doc, user) {
      delete user.passwordHash
      delete user.sessionDigests
      return user
    },
  },
})

module.exports = model('User', userSchema)
