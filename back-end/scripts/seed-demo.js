const { createHash } = require('node:crypto')
const mongoose = require('mongoose')
const User = require('../models/User')
const Item = require('../models/Item')
const Wear = require('../models/Wear')
const demoUser = require('../data/demoUser')
const { hashPassword } = require('../data/accountFields')
const { items } = require('../data/items')
const { wears } = require('../data/wears')

function fixtureId(key) {
  const bytes = createHash('sha256').update('worn/demo/' + key).digest()
  return new mongoose.Types.ObjectId(bytes.subarray(0, 12))
}

async function buildDemo() {
  const user = new User({
    _id: fixtureId('user'),
    name: demoUser.name,
    email: demoUser.email,
    passwordHash: hashPassword(demoUser.password),
  })
  const itemIds = new Map(items.map(({ id }) => [id, fixtureId(id)]))
  const demoItems = items.map(({ id, ...fields }) =>
    new Item({ ...fields, _id: itemIds.get(id), userId: user._id }))
  const demoWears = wears.map(({ id, itemId, ...fields }) =>
    new Wear({ ...fields, _id: fixtureId(id), itemId: itemIds.get(itemId) }))

  await Promise.all([user, ...demoItems, ...demoWears].map(doc => doc.validate()))
  return { user, items: demoItems, wears: demoWears }
}

function insertMissing(doc, ownerField) {
  return {
    updateOne: {
      filter: { _id: doc._id, [ownerField]: doc.get(ownerField) },
      update: { $setOnInsert: doc.toObject() },
      upsert: true,
    },
  }
}

async function saveDemo(demo) {
  await Promise.all([User.init(), Item.init(), Wear.init()])
  return mongoose.connection.transaction(async session => {
    const now = new Date()
    const user = await User.updateOne(
      { _id: demo.user._id, email: demo.user.email },
      { $setOnInsert: { ...demo.user.toObject(), createdAt: now, updatedAt: now } },
      { upsert: true, timestamps: false, session },
    )
    const items = await Item.bulkWrite(demo.items.map(item => insertMissing(item, 'userId')), { session })
    const wears = await Wear.bulkWrite(demo.wears.map(wear => insertMissing(wear, 'itemId')), { session })
    return { users: user.upsertedCount, items: items.upsertedCount, wears: wears.upsertedCount }
  })
}

async function main(args) {
  const dryRun = args.length === 1 && args[0] === '--dry-run'
  if (args.length && !dryRun) throw new Error('Usage: npm run seed -- [--dry-run]')
  const demo = await buildDemo()
  if (dryRun) {
    console.log(`Validated 1 demo user, ${demo.items.length} items and ${demo.wears.length} wear records.`)
    return
  }
  require('dotenv').config({ quiet: true })
  const uri = process.env.MONGODB_URI
  if (!uri) throw new Error('Set MONGODB_URI to the demo database URI.')
  try {
    await mongoose.connect(uri)
    const added = await saveDemo(demo)
    console.log(`Inserted ${added.users} users, ${added.items} items and ${added.wears} wear records.`)
  } finally {
    await mongoose.disconnect()
  }
}

if (require.main === module) {
  main(process.argv.slice(2)).catch(error => {
    const message = error.code === 11000 ? 'A seed ID or email belongs to a different record.' : error.message
    console.error('Seed failed:', message.replace(/mongodb(?:\+srv)?:\/\/\S+/gi, '[database URI]'))
    process.exitCode = 1
  })
}

module.exports = { buildDemo, saveDemo }
