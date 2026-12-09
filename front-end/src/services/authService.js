import { apiRequest } from './api.js'

const TOKEN_KEY = 'worn-token'

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function saveToken(token) {
  try {
    localStorage.setItem(TOKEN_KEY, token)
  } catch {
  }
}

export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
  }
}

export function authHeaders() {
  const token = getToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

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

export function resetPasswordWithToken({ token, newPassword, confirmPassword }) {
  return apiRequest('/api/auth/reset-password', {
    method: 'POST',
    json: { token, newPassword, confirmPassword },
  })
}
