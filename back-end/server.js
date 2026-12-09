require("dotenv").config()
const mongoose = require("mongoose")
const server = require("./app")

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
