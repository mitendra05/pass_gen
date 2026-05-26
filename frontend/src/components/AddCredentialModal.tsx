import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { X, Eye, EyeOff, RefreshCw, Sparkles } from 'lucide-react'
import toast from 'react-hot-toast'
import { credentialsApi, aiApi } from '../lib/api'
import { useAuthStore } from '../store'

interface Props {
  onClose: () => void
}

export default function AddCredentialModal({ onClose }: Props) {
  const { sessionPin } = useAuthStore()
  const queryClient = useQueryClient()
  const [showPwd, setShowPwd] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [strength, setStrength] = useState(0)
  const [aiSuggestion, setAiSuggestion] = useState('')

  const [form, setForm] = useState({
    title: '',
    username: '',
    password: '',
    url: '',
    notes: '',
    category: 'password',
    favorite: false,
    tags: '',
    pin: sessionPin || '',
  })

  const mutation = useMutation({
    mutationFn: () => credentialsApi.create(form as any),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['credentials'] })
      toast.success('Password saved!')
      onClose()
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Failed to save')
    },
  })

  const handleGeneratePwd = async () => {
    setGenerating(true)
    try {
      const res = await credentialsApi.generatePassword({ length: 20, upper: true, digits: true, symbols: true })
      setForm((f) => ({ ...f, password: res.data.password }))
      setStrength(res.data.strength)
    } finally {
      setGenerating(false)
    }
  }

  const handleAnalyze = async () => {
    if (!form.password) return
    setAnalyzing(true)
    try {
      const res = await aiApi.analyze(form.password)
      const d = res.data
      setStrength(d.score)
      if (d.analysis) {
        setAiSuggestion(d.analysis)
      } else if (d.suggestions?.length) {
        setAiSuggestion(d.suggestions.join(' • '))
      }
    } finally {
      setAnalyzing(false)
    }
  }

  const handleSmartCategorize = async () => {
    if (!form.title) return
    try {
      const res = await aiApi.categorize(form.title, form.url)
      if (res.data.result) {
        try {
          const parsed = JSON.parse(res.data.result)
          if (parsed.category) setForm((f) => ({ ...f, category: parsed.category }))
          if (parsed.tags?.length) setForm((f) => ({ ...f, tags: parsed.tags.join(', ') }))
          toast.success('AI categorized!')
        } catch {}
      }
    } catch {}
  }

  const strengthColor = strength >= 80 ? 'bg-apple-green' : strength >= 50 ? 'bg-apple-orange' : 'bg-apple-red'

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="glass-card w-full max-w-md max-h-[90vh] overflow-y-auto"
      >
        <div className="p-5">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-semibold">New Password</h2>
            <button onClick={onClose} className="p-1.5 rounded-xl glass text-white/60 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              mutation.mutate()
            }}
            className="space-y-3"
          >
            <div className="flex gap-3">
              <div className="flex-1">
                <label className="text-white/50 text-xs mb-1 block">Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. GitHub"
                  className="input-field"
                />
              </div>
              <button
                type="button"
                onClick={handleSmartCategorize}
                title="AI categorize"
                className="mt-5 p-3 glass rounded-xl text-apple-blue hover:bg-apple-blue/10"
              >
                <Sparkles className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="text-white/50 text-xs mb-1 block">Username / Email</label>
              <input
                value={form.username}
                onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                placeholder="user@example.com"
                className="input-field"
              />
            </div>

            <div>
              <label className="text-white/50 text-xs mb-1 block">Password</label>
              <div className="relative flex gap-2">
                <div className="relative flex-1">
                  <input
                    value={form.password}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, password: e.target.value }))
                      setAiSuggestion('')
                    }}
                    type={showPwd ? 'text' : 'password'}
                    placeholder="Enter or generate"
                    className="input-field pr-10 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40"
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleGeneratePwd}
                  disabled={generating}
                  className="p-3 glass rounded-xl text-white/60 hover:text-white"
                >
                  <RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={handleAnalyze}
                  disabled={analyzing || !form.password}
                  className="p-3 glass rounded-xl text-apple-blue hover:bg-apple-blue/10 disabled:opacity-40"
                >
                  <Sparkles className={`w-4 h-4 ${analyzing ? 'animate-pulse' : ''}`} />
                </button>
              </div>

              {strength > 0 && (
                <div className="mt-2">
                  <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-500 ${strengthColor}`} style={{ width: `${strength}%` }} />
                  </div>
                  <p className="text-[11px] text-white/40 mt-1">Strength: {strength}/100</p>
                </div>
              )}
              {aiSuggestion && (
                <p className="text-[11px] text-apple-blue mt-1.5">{aiSuggestion}</p>
              )}
            </div>

            <div>
              <label className="text-white/50 text-xs mb-1 block">Website URL</label>
              <input
                value={form.url}
                onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
                placeholder="https://example.com"
                className="input-field"
              />
            </div>

            <div>
              <label className="text-white/50 text-xs mb-1 block">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="input-field"
              >
                <option value="password">Password</option>
                <option value="card">Card</option>
                <option value="note">Note</option>
                <option value="wifi">Wi-Fi</option>
              </select>
            </div>

            <div>
              <label className="text-white/50 text-xs mb-1 block">Tags (comma separated)</label>
              <input
                value={form.tags}
                onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
                placeholder="work, social, banking"
                className="input-field"
              />
            </div>

            <div>
              <label className="text-white/50 text-xs mb-1 block">Notes</label>
              <textarea
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Any extra notes..."
                rows={2}
                className="input-field resize-none"
              />
            </div>

            <div>
              <label className="text-white/50 text-xs mb-1 block">Your PIN (to encrypt)</label>
              <input
                required
                type="password"
                value={form.pin}
                onChange={(e) => setForm((f) => ({ ...f, pin: e.target.value.replace(/\D/g, '') }))}
                placeholder="Your vault PIN"
                inputMode="numeric"
                className="input-field"
              />
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.favorite}
                onChange={(e) => setForm((f) => ({ ...f, favorite: e.target.checked }))}
                className="w-4 h-4 rounded accent-apple-blue"
              />
              <span className="text-white/60 text-sm">Mark as favorite</span>
            </label>

            <div className="flex gap-3 pt-2">
              <button type="button" onClick={onClose} className="btn-ghost flex-1">
                Cancel
              </button>
              <button type="submit" disabled={mutation.isPending} className="btn-primary flex-1">
                {mutation.isPending ? 'Saving...' : 'Save Password'}
              </button>
            </div>
          </form>
        </div>
      </motion.div>
    </div>
  )
}
