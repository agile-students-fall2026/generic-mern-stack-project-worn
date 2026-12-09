const mongoose = require('mongoose')
const User = require('../models/User')
const Item = require('../models/Item')
const Wear = require('../models/Wear')

function itemFilter(userId, id) {
  return { userId, _id: mongoose.isObjectIdOrHexString(id) ? id : null }
}

function getItems(userId) {
  return Item.find({ userId })
}

function getItem(userId, itemId) {
  return Item.findOne(itemFilter(userId, itemId))
}

async function getWears(userId, itemId) {
  const filter = itemId === undefined ? { userId } : itemFilter(userId, itemId)
  const ids = await Item.distinct('_id', filter)
  return Wear.find({ itemId: { $in: ids } }).sort({ date: -1, _id: -1 })
}

function createItem(userId, fields, pastWears) {
  return mongoose.connection.transaction(async session => {
    // Serialize item creation with account deletion.
    await User.updateOne({ _id: userId }, { $inc: { __v: 1 } }, { session }).orFail()
    const item = new Item({ ...fields, userId })
    item.imageUrl ||= 'https://picsum.photos/seed/worn-' + item.id + '/600/750'
    await item.save({ session })
    if (pastWears > 0) {
      await new Wear({
        itemId: item._id, type: 'estimate', count: pastWears, date: new Date().toISOString().slice(0, 10),
      }).save({ session })
    }
    return item
  })
}

function editItem(userId, itemId, fields) {
  return Item.findOneAndUpdate(itemFilter(userId, itemId), { $set: fields }, { new: true, runValidators: true })
}

function deleteItem(userId, itemId) {
  return mongoose.connection.transaction(async session => {
    const item = await Item.findOneAndDelete(itemFilter(userId, itemId), { session })
    if (item) await Wear.deleteMany({ itemId: item._id }, { session })
    return item
  })
}

function addWear(userId, itemId, fields) {
  return mongoose.connection.transaction(async session => {
    // A concurrent item deletion must conflict with this write.
    const item = await Item.updateOne(itemFilter(userId, itemId), { $inc: { __v: 1 } }, { session })
    if (!item.matchedCount) return null
    return new Wear({ ...fields, itemId }).save({ session })
  })
}

async function deleteWear(userId, wearId) {
  if (!mongoose.isObjectIdOrHexString(wearId)) return null
  const itemIds = await Item.distinct('_id', { userId })
  return Wear.findOneAndDelete({ _id: wearId, itemId: { $in: itemIds } })
}

module.exports = { getItems, getItem, getWears, createItem, editItem, deleteItem, addWear, deleteWear }
