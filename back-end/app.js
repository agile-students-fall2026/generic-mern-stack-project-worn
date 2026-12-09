const express = require("express")
const path = require("node:path")
const multer = require("multer")
const authRoutes = require("./routes/auth")
const profileRoutes = require("./routes/profile")
const { apiNotFound, errorHandler } = require("./middleware/errors")
const validate = require("./validators")
const Item = require("./models/Item")
const Wear = require("./models/Wear")
const User = require("./models/User")
const demoUser = require("./data/demoUser")
const app = express()

app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.use("/static", express.static(path.join(__dirname, "public")))
app.use("/api/auth", authRoutes)
app.use("/api/profile", profileRoutes)

const storage = multer.diskStorage({
  destination: path.join(__dirname, "public", "uploads"),
  filename: function (req, file, cb) {
    cb(null, file.fieldname + "-" + Date.now() + path.extname(file.originalname))
  },
})
const upload = multer({ storage: storage })

async function findItem(id) {
  try {
    return await Item.findById(id)
  } catch (err) {
    return null
  }
}

let categories = ["Tops", "Bottoms", "Shoes", "Outerwear"]

let items = [
  { id: "item-1", name: "White oxford shirt", category: "Tops", price: 68, purchaseDate: "2025-03-14", imageUrl: "https://picsum.photos/seed/worn-item-1/600/750" },
  { id: "item-2", name: "Grey crewneck sweater", category: "Tops", price: 95, purchaseDate: "2024-11-02", imageUrl: "https://picsum.photos/seed/worn-item-2/600/750" },
  { id: "item-3", name: "Black graphic tee", category: "Tops", price: 28, purchaseDate: "2026-06-20", imageUrl: "https://picsum.photos/seed/worn-item-3/600/750" },
  { id: "item-4", name: "Linen button-down", category: "Tops", price: 54, purchaseDate: "2026-05-08", imageUrl: "https://picsum.photos/seed/worn-item-4/600/750" },
  { id: "item-5", name: "Raw denim jeans", category: "Bottoms", price: 140, purchaseDate: "2024-09-18", imageUrl: "https://picsum.photos/seed/worn-item-5/600/750" },
  { id: "item-6", name: "Khaki chinos", category: "Bottoms", price: 72, purchaseDate: "2025-08-30", imageUrl: "https://picsum.photos/seed/worn-item-6/600/750" },
  { id: "item-7", name: "Black wool trousers", category: "Bottoms", price: 160, purchaseDate: "2026-02-11", imageUrl: "https://picsum.photos/seed/worn-item-7/600/750" },
  { id: "item-8", name: "White leather sneakers", category: "Shoes", price: 120, purchaseDate: "2025-04-05", imageUrl: "https://picsum.photos/seed/worn-item-8/600/750" },
  { id: "item-9", name: "Chelsea boots", category: "Shoes", price: 210, purchaseDate: "2025-10-22", imageUrl: "https://picsum.photos/seed/worn-item-9/600/750" },
  { id: "item-10", name: "Running shoes", category: "Shoes", price: 135, purchaseDate: "2026-01-15", imageUrl: "https://picsum.photos/seed/worn-item-10/600/750" },
  { id: "item-11", name: "Navy wool coat", category: "Outerwear", price: 320, purchaseDate: "2024-12-01", imageUrl: "https://picsum.photos/seed/worn-item-11/600/750" },
  { id: "item-12", name: "Denim jacket", category: "Outerwear", price: 98, purchaseDate: "2025-06-12", imageUrl: "https://picsum.photos/seed/worn-item-12/600/750" },
  { id: "item-13", name: "Rain shell", category: "Outerwear", price: 150, purchaseDate: "2026-09-28", imageUrl: "https://picsum.photos/seed/worn-item-13/600/750" },
]

let wears = []
let nextWearNumber = 1

app.get("/api/categories", (req, res) => {
  res.json(categories)
})

app.get("/api/items", (req, res) => {
  res.json(items)
})

app.get("/api/wears", async (req, res) => {
  let foundWears = []

  try {
    if (req.query.itemId) {
      foundWears = await Wear.find({ itemId: req.query.itemId })
    } else {
      foundWears = await Wear.find()
    }
  } catch (err) {
    foundWears = []
  }

  res.json(foundWears)
})

app.get("/api/items/:itemId", async (req, res) => {
  const foundItem = await findItem(req.params.itemId)

  if (foundItem) {
    res.json(foundItem)
  } else {
    res.status(404).json({ message: "item not found" })
  }
})

app.delete("/api/wears/:id", async (req, res) => {
  let removed = null

  try {
    removed = await Wear.findByIdAndDelete(req.params.id)
  } catch (err) {
    removed = null
  }

  if (!removed) {
    res.status(404).json({ message: "wear not found" })
    return
  }

  res.json({ id: removed.id })
})

function requireItem(onMissing) {
  return (req, res, next) => {
    const item = items.find(item => item.id === req.params.itemId)
    if (!item) return onMissing(res)
    res.locals.item = item
    next()
  }
}

const requireClosetItem = requireItem(res => res.json({ error: "item not found" }))

app.post("/api/items/:itemId/wears", validate.logWear, async (req, res) => {
  const foundItem = await findItem(req.params.itemId)

  if (!foundItem) {
    res.status(404).json({ message: "item not found" })
    return
  }

  const date = req.body?.date || new Date().toISOString().slice(0, 10)

  const newWear = new Wear({
    itemId: foundItem._id,
    type: "logged",
    date: date,
  })
  await newWear.save()

  res.status(201).json(newWear)
})

app.post("/api/items/new", upload.single("photo"), validate.addItem, async (req, res) => {
  const user = await User.findOne({ email: demoUser.email })

  if (!user) {
    res.json({ error: "demo user not found, run npm run seed first" })
    return
  }

  let imageUrl = req.body.imageUrl
  if (req.file) {
    imageUrl = "/static/uploads/" + req.file.filename
  }

  const newItem = new Item({
    userId: user._id,
    name: req.body.name,
    category: req.body.category,
    price: req.body.price,
    purchaseDate: req.body.purchaseDate || null,
    imageUrl: imageUrl,
  })

  if (!newItem.imageUrl) {
    newItem.imageUrl = "https://picsum.photos/seed/worn-" + newItem._id + "/600/750"
  }

  try {
    await newItem.save()
  } catch (err) {
    res.json({ error: "could not save item" })
    return
  }

  if (req.body.pastWears && Number(req.body.pastWears) > 0) {
    const newWear = new Wear({
      itemId: newItem._id,
      type: "estimate",
      period: "all-time",
      count: req.body.pastWears,
      date: new Date().toISOString().slice(0, 10),
    })
    await newWear.save()
  }

  res.json(newItem)
})

app.get("/api/items/:itemId/wears", (req, res) => {
    let itemExists = false

    for (let i = 0; i < items.length; i++) {
      if (items[i].id === req.params.itemId) {
        itemExists = true
      }
    }

    if (!itemExists) {
      res.json({ error: "item not found" })
      return
    }

    let itemWears = []

    for (let i = 0; i < wears.length; i++) {
      if (wears[i].itemId === req.params.itemId) {
        itemWears.push(wears[i])
      }
    }

    res.json(itemWears)
  })

  app.post("/api/items/:itemId/bulk-log", requireClosetItem, validate.bulkLog, (req, res) => {
    const count = Number(req.body.count)

    let newWear = {
      id: "wear-" + nextWearNumber,
      itemId: req.params.itemId,
      type: "estimate",
      period: "all-time",
      count: count,
      date: new Date().toISOString().slice(0, 10),
    }
    nextWearNumber = nextWearNumber + 1
    wears.push(newWear)

    res.json(newWear)
  })

app.post("/api/items/:itemId/edit", requireClosetItem, validate.editItem, (req, res) => {
  const item = res.locals.item
  item.name = req.body.name
  item.category = req.body.category
  item.price = Number(req.body.price)
  item.purchaseDate = req.body.purchaseDate
  item.imageUrl = req.body.imageUrl
  res.json(item)
})

app.post("/api/items/:itemId/delete", (req, res) => {
  let newItems = []
  let found = false

  for (let i = 0; i < items.length; i++) {
    if (items[i].id === req.params.itemId) {
      found = true
    } else {
      newItems.push(items[i])
    }
  }

  items = newItems

  if (found) {
    res.json({ id: req.params.itemId, message: "item deleted" })
  } else {
    res.json({ error: "item not found" })
  }
})

app.use("/api", apiNotFound)
app.use(errorHandler)

module.exports = app