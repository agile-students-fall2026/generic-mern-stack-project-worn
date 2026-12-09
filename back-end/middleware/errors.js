function apiNotFound(req, res) {
  res.status(404).json({ message: `No API route for ${req.method} ${req.originalUrl}` })
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err)

  if (err.name === 'MulterError') {
    return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ message: err.message })
  }
  if (err.code === 11000 && err.keyPattern?.email) {
    return res.status(409).json({ message: 'An account with that email already exists.' })
  }
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid field value.' })
  }

  const status = err.status || err.statusCode || 500
  if (status >= 500) {
    console.error(err)
    return res.status(status).json({ message: 'Something went wrong on the server' })
  }
  res.status(status).json({ message: err.message })
}

module.exports = { apiNotFound, errorHandler }