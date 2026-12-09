const { useAtlasAccount } = require('./support/atlas')
const chai = require("chai")
const chaiHttp = require("chai-http")
const fs = require("node:fs/promises")
const path = require("node:path")
const server = require("../app")
const User = require("../models/User")

chai.use(chaiHttp)
chai.should()

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jQf8AAAAASUVORK5CYII=", "base64")
const uploads = path.join(__dirname, "../public/uploads")

describe("Profile photo route", () => {
  const account = useAtlasAccount()
  const savedFiles = []

  async function uploadPng() {
    const res = await chai
      .request(server)
      .post("/api/profile/photo")
      .set("Authorization", account.authorization)
      .attach("photo", PNG, { filename: "me.png", contentType: "image/png" })
    if (res.body.user && res.body.user.photoUrl) {
      savedFiles.push(path.basename(res.body.user.photoUrl))
    }
    return res
  }

  after(async () => {
    for (const filename of savedFiles) {
      await fs.rm(path.join(uploads, filename), { force: true })
    }
  })

  it("it should respond with an error when nobody is logged in", async () => {
    const res = await chai.request(server).post("/api/profile/photo")
    res.should.have.status(401)
    res.body.should.have.property("message", "Please log in again.")
  })

  it("it should show no photo for an account that has not uploaded one", async () => {
    const res = await chai.request(server).get("/api/profile").set("Authorization", account.authorization)
    res.should.have.status(200)
    res.body.user.should.have.property("photoUrl", null)
  })

  it("it should save the photo and respond with its URL", async () => {
    const res = await uploadPng()
    res.should.have.status(200)
    res.body.user.should.have.property("photoUrl")
    res.body.user.photoUrl.should.match(/^\/static\/uploads\/[a-f0-9-]{36}\.png$/)
  })

  it("it should save the photo URL in the database", async () => {
    const res = await uploadPng()
    const savedUser = await User.findById(account.id)
    savedUser.photoUrl.should.equal(res.body.user.photoUrl)
  })

  it("it should serve the uploaded photo", async () => {
    const res = await uploadPng()
    const photo = await chai.request(server).get(res.body.user.photoUrl)
    photo.should.have.status(200)
    photo.type.should.equal("image/png")
  })

  it("it should still have the photo on the next profile request", async () => {
    const res = await uploadPng()
    const profile = await chai.request(server).get("/api/profile").set("Authorization", account.authorization)
    profile.should.have.status(200)
    profile.body.user.should.have.property("photoUrl", res.body.user.photoUrl)
  })

  it("it should replace the photo when a new one is uploaded", async () => {
    const first = await uploadPng()
    const second = await uploadPng()
    second.body.user.photoUrl.should.not.equal(first.body.user.photoUrl)

    const savedUser = await User.findById(account.id)
    savedUser.photoUrl.should.equal(second.body.user.photoUrl)
  })

  it("it should respond with an error when no file is sent", async () => {
    const res = await chai.request(server).post("/api/profile/photo").set("Authorization", account.authorization)
    res.should.have.status(400)
    res.body.should.have.property("message", "Choose a photo to upload.")
  })

  it("it should respond with an error and keep the old photo when the file is not an image", async () => {
    const good = await uploadPng()

    const res = await chai
      .request(server)
      .post("/api/profile/photo")
      .set("Authorization", account.authorization)
      .attach("photo", Buffer.from("just some text"), { filename: "notes.txt", contentType: "text/plain" })
    res.should.have.status(400)
    res.body.should.have.property("message", "Unsupported photo format.")

    const savedUser = await User.findById(account.id)
    savedUser.photoUrl.should.equal(good.body.user.photoUrl)
  })
})