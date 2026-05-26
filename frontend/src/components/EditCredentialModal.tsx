import { useState, useEffect } from 'react'
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { X, Eye, EyeOff } from 'lucide-react'
import toast from 'react-hot-toast'
import { credentialsApi } from '../lib/api'
import { useAuthStore } from '../store'

interface Props {
  credentialId: string
  onClose: () => void
}

export default function EditCredentialModal({ credentialId, onClose }: Props) {
  const { sessionPin } = useAuthStore()
  const queryClient = useQueryClient()
  const [showPwd, setShowPwd] = useState(false)

  const { data: cred } = useQuery({
    queryKey: ['credential', credentialId],
    queryFn: async () => {
      const res = await credentialsApi.get(credentialId, sessionPin || undefined)
      return res.data
    },
  })

  const [form, setForm] = useState({
    title: '',
    username: '',
    password: '',
    url: '',
    notes: '',
    category: 'password',
    tags: '',
    pin: sessionPin || '',
  })

  useEffect(() => {
    if (cred) {
      setForm({
        title: cred.title || '',
        username: cred.username || '',
        password: cred.password || '',
        url: cred.url || '',
        notes: cred.notes || '',
        category: cred.category || 'password',
        tags: cred.tags || '',
        pin: sessionPin || '',
      })
    }
  }, [cred, sessionPin])

  const mutation = useMutation({
    mutationFn: () => credentialsApi.update(credentialId, form as any),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['credentials'] })
      queryClient.invalidateQueries({ queryKey: ['credential', credentialId] })
      toast.success('Updated!')
      onClose()
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Failed to update')
    },
  })

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-card w-full max-w-md max-h-[90vh] overflow-y-auto"
      >
        <div className="p-5">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-semibold">Edit Password</h2>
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
            <div>
              <label className="text-white/50 text-xs mb-1 block">Title</label>
              <input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="text-white/50 text-xs mb-1 block">Username</label>
              <input
                value={form.username}
                onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="text-white/50 text-xs mb-1 block">Password</label>
              <div className="relative">
                <input
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  type={showPwd ? 'text' : 'password'}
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
            </div>
            <div>
              <label className="text-white/50 text-xs mb-1 block">URL</label>
              <input value={form.url} onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))} className="input-field" />
            </div>
            <div>
              <label className="text-white/50 text-xs mb-1 block">Notes</label>
              <textarea
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                rows={2}
                className="input-field resize-none"
              />
            </div>
            <div>
              <label className="text-white/50 text-xs mb-1 block">Your PIN (to re-encrypt)</label>
              <input
                required
                type="password"
                value={form.pin}
                onChange={(e) => setForm((f) => ({ ...f, pin: e.target.value.replace(/\D/g, '') }))}
                inputMode="numeric"
                className="input-field"
              />
            </div>
            <div className="flex gap-3 pt-2">
              <button type="button" onClick={onClose} className="btn-ghost flex-1">Cancel</button>
              <button type="submit" disabled={mutation.isPending} className="btn-primary flex-1">
                {mutation.isPending ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </motion.div>
    </div>
  )
}
