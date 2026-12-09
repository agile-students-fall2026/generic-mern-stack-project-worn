import { apiRequest } from './api.js'
import { authHeaders } from './authService.js'

async function closetRequest(path, options = {}) {
  const result = await apiRequest(path, { ...options, headers: authHeaders() })
  if (result?.error) throw new Error(result.error)
  return result
}

const itemPath = id => '/api/items/' + encodeURIComponent(id)

export const getCategories = () => closetRequest('/api/categories')
export const getItems = () => closetRequest('/api/items')
export const getItem = id => closetRequest(itemPath(id))
export function createItem(fields) {
  const payload = fields instanceof FormData ? { body: fields } : { json: fields }
  return closetRequest('/api/items/new', { method: 'POST', ...payload })
}
export function updateItem(id, fields) {
  const payload = fields instanceof FormData ? { body: fields } : { json: fields }
  return closetRequest(itemPath(id) + '/edit', { method: 'POST', ...payload })
}
export const deleteItem = id => closetRequest(itemPath(id) + '/delete', { method: 'POST' })

export async function getWears(itemId) {
  const query = itemId ? '?itemId=' + encodeURIComponent(itemId) : ''
  const wears = await closetRequest('/api/wears' + query)
  return wears.sort((a, b) => b.date.localeCompare(a.date))
}

export const logWear = (id, date) => closetRequest(itemPath(id) + '/wears', { method: 'POST', json: { date } })
export const addWearEstimate = (id, fields) => closetRequest(itemPath(id) + '/bulk-log', { method: 'POST', json: fields })
export const deleteWear = id => closetRequest('/api/wears/' + encodeURIComponent(id), { method: 'DELETE' })