import { apiRequest } from './api'
import { authHeaders, clearToken, getToken, saveToken } from './token.js'

export { getToken, saveToken, clearToken, authHeaders }

export async function signUp({ email, password }) {
  const { user, token } = await apiRequest('/api/auth/signup', {
    method: 'POST',
    json: { email: email.trim(), password },
  })
  saveToken(token)
  return user
}

export async function logOut() {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST', headers: authHeaders() })
  } finally {
    clearToken()
  }
}

export async function logIn({ email, password }) {
  const { user, token } = await apiRequest('/api/auth/login', {
    method: 'POST',
    json: { email: email.trim(), password },
  })
  saveToken(token)
  return user
}

export async function forgotPassword(email) {
  await apiRequest('/api/auth/forgot-password', {
    method: 'POST',
    json: { email: email.trim() },
  })
}
