const { body, validationResult } = require('express-validator')

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_LENGTH = 8
const WEAR_PERIODS = ['this-year', 'last-year', 'all-time']

function isValidEmail(email) {
  return typeof email === 'string' && EMAIL_PATTERN.test(email.trim())
}

function isValidPassword(password) {
  return typeof password === 'string' && password.length >= MIN_PASSWORD_LENGTH
}

// Accepts numbers and numeric strings, since form values often arrive as strings.
function isPositiveInteger(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return false
  if (typeof value === 'string' && value.trim() === '') return false
  const number = Number(value)
  return Number.isSafeInteger(number) && number > 0
}

function isValidWearPeriod(period) {
  return WEAR_PERIODS.includes(period)
}

function email(field) {
  return body(field, 'Enter a valid email address.').custom(isValidEmail)
}

function password(field) {
  return body(field, `Use at least ${MIN_PASSWORD_LENGTH} characters.`).custom(isValidPassword)
}

function validationErrors(status, key) {
  return (req, res, next) => {
    const errors = validationResult(req)
    if (errors.isEmpty()) return next()
    res.status(status).json({ [key]: errors.array()[0].msg })
  }
}

const badRequest = validationErrors(400, 'message')
const itemError = validationErrors(200, 'error')
const credentialsRequired = 'Enter your email and password.'
const itemFieldsRequired = 'name, price and category are required'
const itemFields = [
  body('name', itemFieldsRequired).isString().bail().notEmpty({ ignore_whitespace: true }),
  body('category', itemFieldsRequired).isString().bail().notEmpty({ ignore_whitespace: true }),
  body('price', itemFieldsRequired)
    .custom(value => typeof value === 'number' || (typeof value === 'string' && value.trim() !== ''))
    .bail().custom(value => Number.isFinite(Number(value)) && Number(value) >= 0)
    .withMessage('price must be a non-negative number'),
]

const signup = [email('email'), password('password'), badRequest]
const forgotPassword = [email('email'), badRequest]
const login = [
  body('email', credentialsRequired).isString().bail().notEmpty({ ignore_whitespace: true }),
  body('password', credentialsRequired).isString().bail().notEmpty(),
  badRequest,
]
const changeEmail = [
  email('newEmail'),
  body('confirmEmail', "Emails don't match.").isString().bail()
    .custom((value, { req }) => typeof req.body.newEmail === 'string'
      && value.trim().toLowerCase() === req.body.newEmail.trim().toLowerCase()),
  badRequest,
]
const changePassword = [
  password('newPassword'),
  body('confirmPassword', "Passwords don't match.").custom((value, { req }) => value === req.body?.newPassword),
  badRequest,
]
const resetPassword = [
  body('token', 'This reset link is invalid or has expired.').isString().bail().notEmpty(),
  password('newPassword'),
  body('confirmPassword', "Passwords don't match.").custom((value, { req }) => value === req.body?.newPassword),
  badRequest,
]
const addItem = [
  ...itemFields,
  body('pastWears', 'past wears must be a non-negative whole number').optional({ values: 'null' })
    .custom(value => value === '' || value === 0 || value === '0' || isPositiveInteger(value)),
  itemError,
]
const editItem = [...itemFields, itemError]
const bulkLog = [
  body('period', 'invalid estimate period').optional().custom(isValidWearPeriod),
  body('count', 'estimated wears must be a positive whole number').custom(isPositiveInteger),
  itemError,
]
const logWear = [
  body('date', 'date must be a real date in YYYY-MM-DD format').optional({ values: 'falsy' })
    .isString().bail().matches(/^\d{4}-\d{2}-\d{2}$/).bail().isISO8601({ strict: true }),
  badRequest,
]

module.exports = {
  MIN_PASSWORD_LENGTH, WEAR_PERIODS, isValidEmail, isValidPassword, isPositiveInteger, isValidWearPeriod,
  signup, login, forgotPassword, resetPassword, changeEmail, changePassword, addItem, editItem, bulkLog, logWear,
}