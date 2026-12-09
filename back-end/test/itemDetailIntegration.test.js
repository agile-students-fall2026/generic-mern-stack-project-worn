const { expect } = require('chai')
const { describeOnAtlas, useAtlasAccount } = require('./support/atlas')
const Item = require('../models/Item')

describeOnAtlas('Item detail frontend services with Express', () => {
  const account = useAtlasAccount()
  let server
  let services
  let originalFetch
  let testItem

  before(async function () {
    this.timeout(10000)
    services = await import('../../front-end/src/services/closetService.js')
    testItem = await Item.create({ userId: account.id, name: "Test jacket", category: "Outerwear", price: 80 })
  })

  beforeEach(async () => {
    delete require.cache[require.resolve('../app')]
    const app = require('../app')
    server = app.listen(0, '127.0.0.1')
    await new Promise((resolve, reject) => {
      server.once('listening', resolve)
      server.once('error', reject)
    })
    originalFetch = globalThis.fetch
    const base = `http://127.0.0.1:${server.address().port}`
    globalThis.fetch = (url, options = {}) => {
      const headers = new Headers(options.headers)
      headers.set('Authorization', account.authorization)
      return originalFetch(new URL(url, base), { ...options, headers })
    }
  })

  afterEach(async () => {
    globalThis.fetch = originalFetch
    await new Promise(resolve => server.close(resolve))
  })

  it('retrieves an item, logs a wear and deletes it through the frontend services', async () => {
    const item = await services.getItem(testItem.id)
    expect(item).to.include({ id: testItem.id, price: 80 })
    const wear = await services.logWear(testItem.id, '2026-12-01')
    const history = await services.getWears(testItem.id)
    expect(history.length).to.equal(1)
    expect(await services.deleteWear(wear.id)).to.deep.equal({ id: wear.id })
    expect(await services.getWears(testItem.id)).to.deep.equal([])
  })

  it('rejects missing resources with server messages', async () => {
    for (const [action, message] of [
      [() => services.getItem('missing'), 'item not found'],
      [() => services.deleteWear('missing'), 'wear not found'],
    ]) {
      let error
      try { await action() } catch (caught) { error = caught }
      expect(error).to.be.instanceOf(Error)
      expect(error.message).to.equal(message)
    }
  })
})
