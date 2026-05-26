import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, Plus, LogOut, Settings, Key, CreditCard,
  FileText, Wifi, Star, Shield, RefreshCw, Copy,
  Eye, EyeOff, Edit2, Trash2, ExternalLink, Sparkles,
  ChevronRight, Globe, Lock
} from 'lucide-react'
import toast from 'react-hot-toast'
import { credentialsApi, aiApi, type Credential } from '../lib/api'
import { useAuthStore, useUIStore } from '../store'
import AddCredentialModal from '../components/AddCredentialModal'
import PasswordGenerator from '../components/PasswordGenerator'
import EditCredentialModal from '../components/EditCredentialModal'

const CATEGORIES = [
  { id: 'all', label: 'All', icon: Key },
  { id: 'password', label: 'Passwords', icon: Key },
  { id: 'card', label: 'Cards', icon: CreditCard },
  { id: 'note', label: 'Notes', icon: FileText },
  { id: 'wifi', label: 'Wi-Fi', icon: Wifi },
  { id: 'favorites', label: 'Favorites', icon: Star },
]

function StrengthBar({ score }: { score: number }) {
  const color = score >= 80 ? 'bg-apple-green' : score >= 50 ? 'bg-apple-orange' : 'bg-apple-red'
  return (
    <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
      <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${score}%` }} />
    </div>
  )
}

function FaviconOrIcon({ url, title }: { url?: string; title: string }) {
  const [failed, setFailed] = useState(false)
  const domain = url ? url.replace(/^https?:\/\//, '').split('/')[0] : ''

  if (domain && !failed) {
    return (
      <img
        src={`https://www.google.com/s2/favicons?domain=${domain}&sz=32`}
        alt={title}
        onError={() => setFailed(true)}
        className="w-8 h-8 rounded-lg object-contain"
      />
    )
  }
  return (
    <div className="w-8 h-8 rounded-lg bg-apple-blue/20 flex items-center justify-center">
      <Globe className="w-4 h-4 text-apple-blue" />
    </div>
  )
}

export default function VaultPage() {
  const { user, logout, sessionPin } = useAuthStore()
  const { selectedId, sidebarCategory, searchQuery, isAddModalOpen, isGeneratorOpen,
    setSelectedId, setSidebarCategory, setSearchQuery, setAddModalOpen, setGeneratorOpen } = useUIStore()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [revealedPwd, setRevealedPwd] = useState('')
  const [aiTip, setAiTip] = useState('')
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['credentials', sidebarCategory, searchQuery],
    queryFn: async () => {
      const params: Record<string, any> = {}
      if (sidebarCategory !== 'all' && sidebarCategory !== 'favorites') params.category = sidebarCategory
      if (sidebarCategory === 'favorites') params.favorite = true
      if (searchQuery) params.search = searchQuery
      const res = await credentialsApi.list(params)
      return res.data.credentials as Credential[]
    },
  })

  const selectedCred = data?.find((c) => c.id === selectedId)

  const deleteMutation = useMutation({
    mutationFn: (id: string) => credentialsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['credentials'] })
      setSelectedId(null)
      toast.success('Deleted')
    },
  })

  const handleRevealPassword = async () => {
    if (!selectedCred || !sessionPin) {
      toast.error('Session expired. Please re-enter your PIN.')
      return
    }
    if (showPassword) {
      setShowPassword(false)
      setRevealedPwd('')
      return
    }
    try {
      const res = await credentialsApi.get(selectedCred.id, sessionPin)
      setRevealedPwd(res.data.password || '')
      setShowPassword(true)
    } catch {
      toast.error('Failed to decrypt password')
    }
  }

  const copyToClipboard = async (text: string, label = 'Copied') => {
    await navigator.clipboard.writeText(text)
    toast.success(label)
  }

  const fetchAITip = async () => {
    try {
      const res = await aiApi.tip()
      setAiTip(res.data.tip)
    } catch {
      setAiTip('Keep your passwords unique and enable 2FA everywhere.')
    }
  }

  const credentials = data ?? []
  const counts = {
    all: credentials.length,
    password: credentials.filter((c) => c.category === 'password').length,
    card: credentials.filter((c) => c.category === 'card').length,
    note: credentials.filter((c) => c.category === 'note').length,
    wifi: credentials.filter((c) => c.category === 'wifi').length,
    favorites: credentials.filter((c) => c.favorite).length,
  }

  return (
    <div className="h-screen bg-[#0a0a0a] flex overflow-hidden text-white">
      {/* Sidebar */}
      <aside className="w-52 shrink-0 flex flex-col bg-black/40 border-r border-white/5">
        <div className="p-5 border-b border-white/5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-apple-blue rounded-xl flex items-center justify-center shadow-lg shadow-apple-blue/30">
              <Lock className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold">PassGen</p>
              <p className="text-[10px] text-white/40 truncate max-w-[100px]">{user?.email}</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {CATEGORIES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setSidebarCategory(id)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm transition-all ${
                sidebarCategory === id
                  ? 'bg-apple-blue text-white'
                  : 'text-white/60 hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="w-4 h-4" />
                {label}
              </span>
              <span className={`text-[11px] ${sidebarCategory === id ? 'text-white/70' : 'text-white/30'}`}>
                {counts[id as keyof typeof counts] ?? 0}
              </span>
            </button>
          ))}
        </nav>

        <div className="p-3 border-t border-white/5 space-y-1">
          <button
            onClick={() => setGeneratorOpen(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-white/60 hover:bg-white/5 hover:text-white transition-all"
          >
            <Shield className="w-4 h-4" />
            Generator
          </button>
          <button
            onClick={logout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-white/60 hover:bg-white/5 hover:text-apple-red transition-all"
          >
            <LogOut className="w-4 h-4" />
            Lock
          </button>
        </div>
      </aside>

      {/* List panel */}
      <div className="w-72 shrink-0 flex flex-col border-r border-white/5 bg-[#111111]">
        {/* Search */}
        <div className="p-3 border-b border-white/5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="w-full bg-white/5 text-white placeholder-white/30 rounded-xl pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-apple-blue border border-white/5"
            />
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center h-32">
              <RefreshCw className="w-5 h-5 text-white/30 animate-spin" />
            </div>
          ) : credentials.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-center px-4">
              <Key className="w-10 h-10 text-white/20 mb-3" />
              <p className="text-white/40 text-sm">No passwords yet</p>
              <button
                onClick={() => setAddModalOpen(true)}
                className="mt-3 text-apple-blue text-sm flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Add first entry
              </button>
            </div>
          ) : (
            <div className="p-2 space-y-0.5">
              {credentials.map((cred) => (
                <motion.button
                  key={cred.id}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  onClick={() => {
                    setSelectedId(cred.id)
                    setShowPassword(false)
                    setRevealedPwd('')
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-xl transition-all group flex items-center gap-3 ${
                    selectedId === cred.id
                      ? 'bg-apple-blue/20 ring-1 ring-apple-blue/40'
                      : 'hover:bg-white/5'
                  }`}
                >
                  <FaviconOrIcon url={cred.url} title={cred.title} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate text-white">{cred.title}</p>
                    <p className="text-xs text-white/40 truncate">{cred.username}</p>
                  </div>
                  {cred.favorite && <Star className="w-3 h-3 text-apple-yellow shrink-0" />}
                  <ChevronRight className="w-4 h-4 text-white/20 group-hover:text-white/40 shrink-0" />
                </motion.button>
              ))}
            </div>
          )}
        </div>

        {/* Add button */}
        <div className="p-3 border-t border-white/5">
          <button
            onClick={() => setAddModalOpen(true)}
            className="btn-primary w-full flex items-center justify-center gap-2 text-sm py-2.5"
          >
            <Plus className="w-4 h-4" />
            Add Password
          </button>
        </div>
      </div>

      {/* Detail panel */}
      <main className="flex-1 overflow-y-auto p-6">
        <AnimatePresence mode="wait">
          {!selectedCred ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="h-full flex flex-col items-center justify-center text-center"
            >
              <div className="w-20 h-20 bg-white/5 rounded-3xl flex items-center justify-center mb-4">
                <Key className="w-9 h-9 text-white/20" />
              </div>
              <h2 className="text-xl font-semibold text-white/40">Select a password</h2>
              <p className="text-white/25 text-sm mt-2">
                Choose from the list or add a new one
              </p>

              {/* AI Tip */}
              <div className="mt-8 max-w-sm">
                <button
                  onClick={fetchAITip}
                  className="flex items-center gap-2 text-apple-blue text-sm mx-auto mb-3"
                >
                  <Sparkles className="w-4 h-4" />
                  Get AI Security Tip
                </button>
                {aiTip && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="glass-card p-4 text-sm text-white/70 text-center"
                  >
                    {aiTip}
                  </motion.div>
                )}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key={selectedCred.id}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              className="max-w-xl"
            >
              {/* Header */}
              <div className="flex items-start justify-between mb-6">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center">
                    <FaviconOrIcon url={selectedCred.url} title={selectedCred.title} />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold">{selectedCred.title}</h2>
                    <p className="text-white/50 text-sm">{selectedCred.category}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setEditingId(selectedCred.id)}
                    className="p-2 rounded-xl glass text-white/60 hover:text-white"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm('Delete this password?')) {
                        deleteMutation.mutate(selectedCred.id)
                      }
                    }}
                    className="p-2 rounded-xl glass text-white/60 hover:text-apple-red"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Fields */}
              <div className="space-y-3">
                {selectedCred.username && (
                  <FieldRow
                    label="Username"
                    value={selectedCred.username}
                    onCopy={() => copyToClipboard(selectedCred.username, 'Username copied')}
                  />
                )}

                {/* Password */}
                <div className="glass-card p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-white/50 text-xs uppercase tracking-wider">Password</span>
                    <div className="flex gap-2">
                      <button
                        onClick={handleRevealPassword}
                        className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      {showPassword && revealedPwd && (
                        <button
                          onClick={() => copyToClipboard(revealedPwd, 'Password copied')}
                          className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-white font-mono text-sm">
                    {showPassword && revealedPwd ? revealedPwd : '••••••••••••'}
                  </p>
                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] text-white/40 mb-1">
                      <span>Strength</span>
                      <span>{selectedCred.password_strength}/100</span>
                    </div>
                    <StrengthBar score={selectedCred.password_strength} />
                  </div>
                </div>

                {selectedCred.url && (
                  <div className="glass-card p-4 flex items-center justify-between">
                    <div>
                      <p className="text-white/50 text-xs uppercase tracking-wider mb-1">Website</p>
                      <p className="text-white text-sm truncate max-w-xs">{selectedCred.url}</p>
                    </div>
                    <a
                      href={selectedCred.url.startsWith('http') ? selectedCred.url : `https://${selectedCred.url}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-xl glass text-apple-blue"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                )}

                {selectedCred.notes && (
                  <FieldRow label="Notes" value={selectedCred.notes} />
                )}

                {selectedCred.tags && (
                  <div className="glass-card p-4">
                    <p className="text-white/50 text-xs uppercase tracking-wider mb-2">Tags</p>
                    <div className="flex flex-wrap gap-2">
                      {selectedCred.tags.split(',').map((tag) => (
                        <span key={tag} className="px-2.5 py-1 bg-white/10 rounded-full text-xs text-white/70">
                          {tag.trim()}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="text-xs text-white/30 px-1 mt-2 space-y-1">
                  <p>Added {new Date(selectedCred.created_at).toLocaleDateString()}</p>
                  {selectedCred.last_used_at && (
                    <p>Last used {new Date(selectedCred.last_used_at).toLocaleDateString()}</p>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Modals */}
      {isAddModalOpen && <AddCredentialModal onClose={() => setAddModalOpen(false)} />}
      {isGeneratorOpen && <PasswordGenerator onClose={() => setGeneratorOpen(false)} />}
      {editingId && (
        <EditCredentialModal
          credentialId={editingId}
          onClose={() => setEditingId(null)}
        />
      )}
    </div>
  )
}

function FieldRow({ label, value, onCopy }: { label: string; value: string; onCopy?: () => void }) {
  return (
    <div className="glass-card p-4 flex items-center justify-between">
      <div className="flex-1 min-w-0 mr-3">
        <p className="text-white/50 text-xs uppercase tracking-wider mb-1">{label}</p>
        <p className="text-white text-sm truncate">{value}</p>
      </div>
      {onCopy && (
        <button onClick={onCopy} className="p-2 rounded-xl hover:bg-white/10 text-white/50 hover:text-white">
          <Copy className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}
