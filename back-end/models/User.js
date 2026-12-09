const { Schema, model } = require('mongoose')
const { isValidEmail } = require('../validators')

const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: {
    type: String, required: true, trim: true, lowercase: true, unique: true,
    validate: isValidEmail,
  },
  passwordHash: { type: String, required: true, select: false },
  // Bumped on logout and password change so older JWTs stop working.
  tokenVersion: { type: Number, default: 0, select: false },
}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform(doc, user) {
      delete user.passwordHash
      delete user.tokenVersion
      return user
    },
  },
})

module.exports = model('User', userSchema)
