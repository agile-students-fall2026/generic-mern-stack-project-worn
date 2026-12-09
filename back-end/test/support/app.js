const express = require('express')
const { createApp } = require('../../app')
const { items } = require('../../data/items')
const { createCollection } = require('./memoryStore')
const users = require('./users')

function testApp() {
  const closet = createCollection(items.map(item => ({ ...item, userId: 'user-1' })), 'item')
  const history = createCollection([], 'wear')
  const store = {
    getItems: owner => closet.getAll().filter(item => item.userId === owner),
    getItem: (owner, id) => store.getItems(owner).find(item => item.id === id),
    getWears: (owner, id) => history.getAll().filter(wear =>
      (!id || wear.itemId === id) && store.getItem(owner, wear.itemId)),
    createItem(owner, fields, pastWears) {
      const item = closet.add({ ...fields, userId: owner, imageUrl: fields.imageUrl || '/static/images/item-placeholder.svg' })
      if (pastWears > 0) store.addWear(owner, item.id, { type: 'estimate', count: pastWears, period: 'all-time' })
      return item
    },
    editItem: (owner, id, fields) => store.getItem(owner, id) && closet.update(id, fields),
    deleteItem(owner, id) {
      if (!store.getItem(owner, id)) return null
      for (const wear of store.getWears(owner, id)) history.remove(wear.id)
      return closet.remove(id)
    },
    addWear: (owner, itemId, fields) => store.getItem(owner, itemId) && history.add({ ...fields, itemId }),
    deleteWear: (owner, id) => store.getWears(owner).some(wear => wear.id === id) && history.remove(id),
  }
  return createApp({ users, store })
}

function signedInApp() {
  const app = express()
  app.use((req, res, next) => {
    req.headers.authorization ??= 'Bearer ' + users.createSession('user-1')
    next()
  })
  return app.use(testApp())
}

module.exports = { testApp, signedInApp }
