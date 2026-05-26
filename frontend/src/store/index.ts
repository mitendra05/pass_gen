import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface User {
  id: string
  email: string
  created_at: string
}

interface AuthStore {
  user: User | null
  token: string | null
  sessionPin: string | null
  setAuth: (user: User, token: string) => void
  setSessionPin: (pin: string) => void
  clearSessionPin: () => void
  logout: () => void
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      sessionPin: null,
      setAuth: (user, token) => {
        localStorage.setItem('pg_token', token)
        set({ user, token })
      },
      setSessionPin: (pin) => set({ sessionPin: pin }),
      clearSessionPin: () => set({ sessionPin: null }),
      logout: () => {
        localStorage.removeItem('pg_token')
        localStorage.removeItem('pg_user')
        set({ user: null, token: null, sessionPin: null })
      },
    }),
    {
      name: 'pg_auth',
      partialize: (state) => ({ user: state.user, token: state.token }),
    },
  ),
)

interface UIStore {
  selectedId: string | null
  sidebarCategory: string
  searchQuery: string
  isAddModalOpen: boolean
  isGeneratorOpen: boolean
  setSelectedId: (id: string | null) => void
  setSidebarCategory: (cat: string) => void
  setSearchQuery: (q: string) => void
  setAddModalOpen: (open: boolean) => void
  setGeneratorOpen: (open: boolean) => void
}

export const useUIStore = create<UIStore>((set) => ({
  selectedId: null,
  sidebarCategory: 'all',
  searchQuery: '',
  isAddModalOpen: false,
  isGeneratorOpen: false,
  setSelectedId: (id) => set({ selectedId: id }),
  setSidebarCategory: (cat) => set({ sidebarCategory: cat, selectedId: null }),
  setSearchQuery: (q) => set({ searchQuery: q }),
  setAddModalOpen: (open) => set({ isAddModalOpen: open }),
  setGeneratorOpen: (open) => set({ isGeneratorOpen: open }),
}))
