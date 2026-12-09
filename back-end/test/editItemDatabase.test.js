const { useAtlasAccount } = require('./support/atlas')
const chai = require("chai")
const chaiHttp = require("chai-http")
const server = require("../app")
const Item = require("../models/Item")
const Wear = require("../models/Wear")

chai.use(chaiHttp)
chai.should()

describe("Edit and delete item routes with the database", () => {
  const account = useAtlasAccount()
  let itemId

  before(async () => {
    const res = await chai
      .request(server)
      .post("/api/items/new").set("Authorization", account.authorization)
      .send({ name: "White oxford shirt", category: "Tops", price: "68" })
    itemId = res.body.id
  })

  it("it should save the changes in the database", async () => {
    await chai
      .request(server)
      .post("/api/items/" + itemId + "/edit").set("Authorization", account.authorization)
      .send({ name: "Blue oxford shirt", category: "Tops", price: "70" })

    const savedItem = await Item.findById(itemId)
    savedItem.name.should.equal("Blue oxford shirt")
    savedItem.price.should.equal(70)
  })

  it("it should delete the item and its wears from the database", async () => {
    await chai
      .request(server)
      .post("/api/items/" + itemId + "/wears").set("Authorization", account.authorization)
      .send({ date: "2026-12-01" })

    await chai
      .request(server)
      .post("/api/items/" + itemId + "/delete").set("Authorization", account.authorization)

    const savedItem = await Item.findById(itemId)
    chai.expect(savedItem).to.equal(null)
    const savedWears = await Wear.find({ itemId: itemId })
    savedWears.length.should.equal(0)
  })
})
