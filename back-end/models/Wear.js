const { Schema, model } = require('mongoose')
const { WEAR_PERIODS } = require('../validators')
const { castNumber, isCalendarDate } = require('./fields')

function isEstimate() {
  return this.type === 'estimate'
}

const wearSchema = new Schema({
  itemId: { type: Schema.Types.ObjectId, ref: 'Item', required: true, index: true },
  type: { type: String, enum: ['logged', 'estimate'], required: true },
  date: { type: String, required: true, validate: isCalendarDate },
  count: {
    type: Number, cast: castNumber, required: isEstimate, min: 1,
    validate(value) {
      return isEstimate.call(this) && Number.isSafeInteger(value)
    },
  },
  period: {
    type: String, enum: WEAR_PERIODS, required: isEstimate,
    default() { return isEstimate.call(this) ? 'all-time' : undefined },
    validate: isEstimate,
  },
}, { toJSON: { virtuals: true } })

module.exports = model('Wear', wearSchema)
