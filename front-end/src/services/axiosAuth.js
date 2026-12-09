// Some pages call axios directly instead of the api.js helper. These
// interceptors give those requests the same login behaviour: send the saved
// token, and forget it if the server rejects it.
import axios from 'axios'
import { clearToken, getToken } from './token.js'

axios.interceptors.request.use(config => {
  const token = getToken()
  if (token && !config.headers.has('Authorization')) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }
  return config
})

axios.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 401 && getToken()) clearToken()
    return Promise.reject(error)
  },
)
