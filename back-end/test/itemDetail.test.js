const { describeOnAtlas, useAtlasAccount } = require('./support/atlas')
const chai = require("chai")
const chaiHttp = require("chai-http")
const mongoose = require("mongoose")
const server = require("../app")
const Item = require("../models/Item")
const Wear = require("../models/Wear")

chai.use(chaiHttp)
chai.should()

describeOnAtlas("Item detail routes", () => {
  const account = useAtlasAccount()
  let testItem
  let otherItem

  before(async function () {
    this.timeout(10000)
    testItem = await Item.create({ userId: account.id, name: "Test shirt", category: "Tops", price: 40 })
    otherItem = await Item.create({ userId: account.id, name: "Test pants", category: "Bottoms", price: 60 })
  })

  it("it should respond with the item when the id is real", async () => {
    const res = await chai.request(server).get("/api/items/" + testItem.id).set("Authorization", account.authorization)
    res.should.have.status(200)
    res.body.should.have.property("name", "Test shirt")
    res.body.should.have.property("price", 40)
  })

  it("it should respond with an error when the id is not real", async () => {
    const res = await chai.request(server).get("/api/items/not-a-real-item").set("Authorization", account.authorization)
    res.should.have.status(404)
    res.body.should.have.property("message", "item not found")
  })

  it("it should respond with an error when the item is not in the database", async () => {
    const res = await chai.request(server).get("/api/items/" + new mongoose.Types.ObjectId()).set("Authorization", account.authorization)
    res.should.have.status(404)
    res.body.should.have.property("message", "item not found")
  })

  it("it should save a wear in the database", async () => {
    const res = await chai.request(server).post("/api/items/" + testItem.id + "/wears").set("Authorization", account.authorization).send({ date: "2026-12-01" })
    res.should.have.status(201)
    res.body.should.have.property("type", "logged")
    res.body.should.have.property("date", "2026-12-01")

    const savedWear = await Wear.findById(res.body.id)
    savedWear.date.should.equal("2026-12-01")
  })

  it("it should accept a leap day and reject a date that does not exist", async () => {
    const bad = await chai.request(server).post("/api/items/" + testItem.id + "/wears").set("Authorization", account.authorization).send({ date: "2025-02-29" })
    bad.should.have.status(400)
    bad.body.should.have.property("message", "date must be a real date in YYYY-MM-DD format")

    const good = await chai.request(server).post("/api/items/" + testItem.id + "/wears").set("Authorization", account.authorization).send({ date: "2024-02-29" })
    good.should.have.status(201)
    good.body.should.have.property("date", "2024-02-29")
  })

  it("it should respond with an error when logging a wear for an item that is not real", async () => {
    const res = await chai.request(server).post("/api/items/not-a-real-item/wears").set("Authorization", account.authorization).send({ date: "2026-12-01" })
    res.should.have.status(404)
    res.body.should.have.property("message", "item not found")
  })

  it("it should only show the wears for the item that was asked for", async () => {
    await chai.request(server).post("/api/items/" + otherItem.id + "/wears").set("Authorization", account.authorization).send({ date: "2026-12-02" })

    const res = await chai.request(server).get("/api/wears?itemId=" + testItem.id).set("Authorization", account.authorization)
    res.should.have.status(200)
    res.body.should.be.a("array")
    res.body.length.should.equal(2)
    for (let i = 0; i < res.body.length; i++) {
      res.body[i].itemId.should.equal(testItem.id)
    }
  })

  it("it should delete a wear and not find it again", async () => {
    const made = await chai.request(server).post("/api/items/" + testItem.id + "/wears").set("Authorization", account.authorization).send({ date: "2026-11-30" })

    const res = await chai.request(server).delete("/api/wears/" + made.body.id).set("Authorization", account.authorization)
    res.should.have.status(200)
    res.body.should.deep.equal({ id: made.body.id })

    const again = await chai.request(server).delete("/api/wears/" + made.body.id).set("Authorization", account.authorization)
    again.should.have.status(404)
    again.body.should.have.property("message", "wear not found")
  })

  it("it should respond with an error when the wear id is not real", async () => {
    const res = await chai.request(server).delete("/api/wears/missing").set("Authorization", account.authorization)
    res.should.have.status(404)
    res.body.should.have.property("message", "wear not found")
  })
})
