const { Schema, model } = require('mongoose')
const { categories } = require('../data/categories')
const { castNumber, isCalendarDate } = require('./fields')

const itemSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true },
  category: { type: String, required: true, enum: categories },
  price: { type: Number, required: true, cast: castNumber, min: 0, validate: Number.isFinite },
  purchaseDate: {
    type: String, default: null,
    set: value => value === '' ? null : value,
    validate: value => value == null || isCalendarDate(value),
  },
  imageUrl: { type: String, default: null },
}, { toJSON: { virtuals: true } })

module.exports = model('Item', itemSchema)
