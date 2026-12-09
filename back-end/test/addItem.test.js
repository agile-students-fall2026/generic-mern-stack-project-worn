const chai = require("chai")
const chaiHttp = require("chai-http")
const mongoose = require("mongoose")
const { connectTestDb, ensureDemoUser } = require("./helpers/db")
const server = require("../app")
const Item = require("../models/Item")
const Wear = require("../models/Wear")

chai.use(chaiHttp)
chai.should()

describe("POST request to /api/items/new route", () => {
  let madeIds = []

  before(async function () {
    this.timeout(10000)
    await connectTestDb()
    await ensureDemoUser()
  })

  after(async function () {
    this.timeout(10000)
    await Wear.deleteMany({ itemId: madeIds })
    await Item.deleteMany({ _id: madeIds })
    await mongoose.disconnect()
  })

  it("it should respond with the new item when everything is filled in", done => {
    chai
      .request(server)
      .post("/api/items/new")
      .send({
        name: "Green hoodie",
        category: "Tops",
        price: "45",
        purchaseDate: "2026-10-01",
        imageUrl: "https://picsum.photos/seed/worn-hoodie/600/750",
        pastWears: 0
      })
      .end((err, res) => {
        madeIds.push(res.body.id)
        res.should.have.status(200)
        res.body.should.be.a("object")
        res.body.should.have.property("id")
        res.body.should.have.property("name", "Green hoodie")
        res.body.should.have.property("category", "Tops")
        res.body.should.have.property("price", 45)
        done()
      })
  })

  it("it should give the item a default photo and no date when those are left empty", done => {
    chai
      .request(server)
      .post("/api/items/new")
      .send({ name: "Black boots", category: "Shoes", price: "90", purchaseDate: "", imageUrl: null })
      .end((err, res) => {
        madeIds.push(res.body.id)
        res.should.have.status(200)
        res.body.should.have.property("purchaseDate", null)
        res.body.should.have.property("imageUrl")
        res.body.imageUrl.should.be.a("string")
        done()
      })
  })

  it("it should save the past wears in the database", async () => {
    const res = await chai
      .request(server)
      .post("/api/items/new")
      .send({ name: "Old jeans", category: "Bottoms", price: "60", pastWears: "25" })

    madeIds.push(res.body.id)
    res.should.have.status(200)
    res.body.should.have.property("name", "Old jeans")

    const savedWears = await Wear.find({ itemId: res.body.id })
    savedWears.length.should.equal(1)
    savedWears[0].count.should.equal(25)
  })

  it("it should save the new item in the database", async () => {
    const res = await chai
      .request(server)
      .post("/api/items/new")
      .send({ name: "Red scarf", category: "Outerwear", price: "20" })

    madeIds.push(res.body.id)

    const savedItem = await Item.findById(res.body.id)
    savedItem.name.should.equal("Red scarf")
    savedItem.price.should.equal(20)
  })

  it("it should respond with an error when the category is not a real one", done => {
    chai
      .request(server)
      .post("/api/items/new")
      .send({ name: "Blue cap", category: "Hats", price: "15" })
      .end((err, res) => {
        res.should.have.status(200)
        res.body.should.have.property("error", "could not save item")
        done()
      })
  })

  it("it should respond with an error when the name is missing", done => {
    chai
      .request(server)
      .post("/api/items/new")
      .send({ category: "Tops", price: "10" })
      .end((err, res) => {
        res.should.have.status(200)
        res.body.should.have.property("error", "name, price and category are required")
        done()
      })
  })

  it("it should respond with an error when the price is missing", done => {
    chai
      .request(server)
      .post("/api/items/new")
      .send({ name: "Blue cap", category: "Tops" })
      .end((err, res) => {
        res.should.have.status(200)
        res.body.should.have.property("error", "name, price and category are required")
        done()
      })
  })

  it("it should respond with an error when the category is missing", done => {
    chai
      .request(server)
      .post("/api/items/new")
      .send({ name: "Blue cap", price: "15" })
      .end((err, res) => {
        res.should.have.status(200)
        res.body.should.have.property("error", "name, price and category are required")
        done()
      })
  })
})
