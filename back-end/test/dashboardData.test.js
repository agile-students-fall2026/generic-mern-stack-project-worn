const { useAtlasAccount } = require('./support/atlas')
const chai = require("chai")
const chaiHttp = require("chai-http")
const { randomUUID } = require("node:crypto")
const server = require("../app")
const users = require("../data/users")
const Item = require("../models/Item")
const Wear = require("../models/Wear")

chai.use(chaiHttp)
chai.should()

// The dashboard screens get all of their numbers from GET /api/items and
// GET /api/wears, then add them up in the browser. These tests check that
// those routes return what the dashboard needs, and only for the signed-in account.

async function registerTestAccount() {
  const { user, token } = await users.register({ email: randomUUID() + "@example.com", password: randomUUID() })
  return { id: user._id, authorization: "Bearer " + token }
}

describe("Dashboard data routes", () => {
  const account = useAtlasAccount()

  // These hooks are nested so they finish before useAtlasAccount closes the database connection.
  describe("with data from more than one account", () => {
    let otherAccount
    let emptyAccount
    let shirt
    let boots
    let otherItem

    before(async function () {
      this.timeout(10000)
      otherAccount = await registerTestAccount()
      emptyAccount = await registerTestAccount()

      shirt = await Item.create({ userId: account.id, name: "Dashboard shirt", category: "Tops", price: 40 })
      boots = await Item.create({ userId: account.id, name: "Dashboard boots", category: "Shoes", price: 60 })
      otherItem = await Item.create({ userId: otherAccount.id, name: "Someone else's coat", category: "Outerwear", price: 200 })

      // The shirt has 2 logged wears, the boots have an estimate of 10 wears.
      await Wear.create({ itemId: shirt._id, type: "logged", date: "2026-12-01" })
      await Wear.create({ itemId: shirt._id, type: "logged", date: "2026-12-02" })
      await Wear.create({ itemId: boots._id, type: "estimate", count: 10, period: "all-time", date: "2026-12-03" })
      await Wear.create({ itemId: otherItem._id, type: "logged", date: "2026-12-04" })
    })

    after(async function () {
      this.timeout(10000)
      // Deleting an account also deletes its items and wears.
      if (otherAccount) await users.deleteUser(otherAccount.id)
      if (emptyAccount) await users.deleteUser(emptyAccount.id)
    })

    it("it should not let a logged-out visitor read the items or the wears", async () => {
      const items = await chai.request(server).get("/api/items")
      items.should.have.status(401)

      const wears = await chai.request(server).get("/api/wears")
      wears.should.have.status(401)
    })

    it("it should respond with only the signed-in account's items", async () => {
      const res = await chai.request(server).get("/api/items").set("Authorization", account.authorization)
      res.should.have.status(200)
      res.body.should.be.a("array")
      res.body.length.should.equal(2)

      const names = res.body.map(item => item.name).sort()
      names.should.deep.equal(["Dashboard boots", "Dashboard shirt"])
    })

    it("it should respond with the item fields the dashboard adds up", async () => {
      const res = await chai.request(server).get("/api/items").set("Authorization", account.authorization)
      const item = res.body.find(found => found.name === "Dashboard shirt")

      item.should.have.property("id", shirt.id)
      item.should.have.property("category", "Tops")
      item.should.have.property("price", 40) // price should be a number, not a string
    })

    it("it should respond with the wears for all of the account's items", async () => {
      const res = await chai.request(server).get("/api/wears").set("Authorization", account.authorization)
      res.should.have.status(200)
      res.body.should.be.a("array")
      res.body.length.should.equal(3)

      const logged = res.body.filter(wear => wear.type === "logged")
      const estimates = res.body.filter(wear => wear.type === "estimate")
      logged.length.should.equal(2)
      estimates.length.should.equal(1)
      estimates[0].should.have.property("itemId", boots.id)
      estimates[0].should.have.property("count", 10)
    })

    it("it should give the totals the dashboard shows", async () => {
      const items = await chai.request(server).get("/api/items").set("Authorization", account.authorization)
      const wears = await chai.request(server).get("/api/wears").set("Authorization", account.authorization)

      let totalSpend = 0
      items.body.forEach(item => {
        totalSpend += item.price
      })

      // A logged wear counts as 1, an estimate counts as its count.
      let totalWears = 0
      wears.body.forEach(wear => {
        totalWears += wear.type === "estimate" ? wear.count : 1
      })

      totalSpend.should.equal(100)
      totalWears.should.equal(12)
    })

    it("it should not include another account's items or wears", async () => {
      const items = await chai.request(server).get("/api/items").set("Authorization", account.authorization)
      items.body.forEach(item => {
        item.id.should.not.equal(otherItem.id)
      })

      const wears = await chai.request(server).get("/api/wears").set("Authorization", account.authorization)
      wears.body.forEach(wear => {
        wear.itemId.should.not.equal(otherItem.id)
      })
    })

    it("it should show the other account only its own data", async () => {
      const items = await chai.request(server).get("/api/items").set("Authorization", otherAccount.authorization)
      items.body.length.should.equal(1)
      items.body[0].should.have.property("id", otherItem.id)

      const wears = await chai.request(server).get("/api/wears").set("Authorization", otherAccount.authorization)
      wears.body.length.should.equal(1)
      wears.body[0].should.have.property("itemId", otherItem.id)
    })

    it("it should respond with empty lists for an account with no items", async () => {
      const items = await chai.request(server).get("/api/items").set("Authorization", emptyAccount.authorization)
      items.should.have.status(200)
      items.body.should.deep.equal([])

      const wears = await chai.request(server).get("/api/wears").set("Authorization", emptyAccount.authorization)
      wears.should.have.status(200)
      wears.body.should.deep.equal([])
    })

    it("it should respond with the categories the closet summary uses", async () => {
      const res = await chai.request(server).get("/api/categories").set("Authorization", account.authorization)
      res.should.have.status(200)
      res.body.should.be.a("array")
      res.body.should.include.members(["Tops", "Bottoms", "Shoes", "Outerwear"])
    })
  })
})