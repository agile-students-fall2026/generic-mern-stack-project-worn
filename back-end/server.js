require("dotenv").config()
const mongoose = require("mongoose")
const server = require("./app")

if (!process.env.MONGODB_URI) {
  console.error("MONGODB_URI is not set. Copy back-end/.env.example to back-end/.env and fill it in.")
  process.exit(1)
}

const port = 3000

mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("Connected to MongoDB")
  })
  .catch(err => {
    console.log("Could not connect to MongoDB")
    console.log(err)
  })

const listener = server.listen(port, function () {
  console.log(`Server running on port: ${port}`)
})

const close = () => {
  listener.close()
}

module.exports = {
  close: close,
}
