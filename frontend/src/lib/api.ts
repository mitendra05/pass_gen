import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('pg_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('pg_token')
      localStorage.removeItem('pg_user')
      window.location.href = '/auth'
    }
    return Promise.reject(err)
  },
)

export const authApi = {
  register: (email: string, pin: string) =>
    api.post('/auth/register', { email, pin }),
  login: (email: string, pin: string) =>
    api.post('/auth/login', { email, pin }),
  me: () => api.get('/auth/me'),
  updatePIN: (currentPin: string, newPin: string) =>
    api.put('/auth/pin', { current_pin: currentPin, new_pin: newPin }),
}

export const credentialsApi = {
  list: (params?: { category?: string; search?: string; favorite?: boolean }) =>
    api.get('/credentials', { params }),
  getByURL: (url: string) =>
    api.get('/credentials/match', { params: { url } }),
  get: (id: string, pin?: string) =>
    api.get(`/credentials/${id}`, { params: pin ? { pin } : undefined }),
  create: (data: CreateCredentialDto) =>
    api.post('/credentials', data),
  update: (id: string, data: UpdateCredentialDto) =>
    api.put(`/credentials/${id}`, data),
  delete: (id: string) =>
    api.delete(`/credentials/${id}`),
  generatePassword: (opts: GenerateOpts) =>
    api.post('/generate-password', opts),
}

export const aiApi = {
  analyze: (password: string) =>
    api.post('/ai/analyze', { password }),
  categorize: (title: string, url: string) =>
    api.post('/ai/categorize', { title, url }),
  tip: () =>
    api.get('/ai/tip'),
}

export interface Credential {
  id: string
  user_id: string
  title: string
  username: string
  password?: string
  url: string
  notes: string
  category: 'password' | 'card' | 'note' | 'wifi'
  favicon_url: string
  favorite: boolean
  password_strength: number
  tags: string
  last_used_at?: string
  created_at: string
  updated_at: string
}

export interface CreateCredentialDto {
  title: string
  username: string
  password: string
  url: string
  notes: string
  category: string
  favorite: boolean
  tags: string
  pin: string
}

export interface UpdateCredentialDto extends Partial<CreateCredentialDto> {
  pin: string
}

export interface GenerateOpts {
  length: number
  upper: boolean
  digits: boolean
  symbols: boolean
}

export default api
