import { apiRequest } from './api'
import { authHeaders, clearToken, saveToken } from './authService'

export async function getProfile() {
  const { user } = await apiRequest('/api/profile', { headers: authHeaders() })
  return user
}

export async function changePassword({ newPassword, confirmPassword }) {
  const result = await apiRequest('/api/profile/password', {
    method: 'POST',
    headers: authHeaders(),
    json: { newPassword, confirmPassword },
  })
  // The server logs out old tokens on a password change and sends a fresh one for this device
  if (result?.token) saveToken(result.token)
  return result
}

export function changeEmail({ newEmail, confirmEmail }) {
  return apiRequest('/api/profile/email', {
    method: 'POST',
    headers: authHeaders(),
    json: { newEmail, confirmEmail },
  })
}

export async function uploadPhoto(file) {
  const formData = new FormData()
  formData.append('photo', file)
  const { user } = await apiRequest('/api/profile/photo', {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  })
  return user
}

export async function deleteAccount() {
  await apiRequest('/api/profile', { method: 'DELETE', headers: authHeaders() })
  clearToken()
}