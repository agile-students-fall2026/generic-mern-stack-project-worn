function isCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function castNumber(value) {
  if (value == null || value === '') return null
  if (typeof value === 'number') return value
  if (typeof value === 'string' && value.trim()) return Number(value)
  throw new TypeError('Expected a number')
}

module.exports = { isCalendarDate, castNumber }
