import { apiRequest } from './api.js'
import { authHeaders, clearToken, saveToken } from './token.js'

export { authHeaders, clearToken, getToken, saveToken } from './token.js'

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