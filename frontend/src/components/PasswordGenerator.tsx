import { useState } from 'react'
import { motion } from 'framer-motion'
import { X, RefreshCw, Copy, Check } from 'lucide-react'
import toast from 'react-hot-toast'
import { credentialsApi } from '../lib/api'

interface Props {
  onClose: () => void
}

export default function PasswordGenerator({ onClose }: Props) {
  const [password, setPassword] = useState('')
  const [strength, setStrength] = useState(0)
  const [copied, setCopied] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [opts, setOpts] = useState({ length: 20, upper: true, digits: true, symbols: true })

  const generate = async () => {
    setGenerating(true)
    try {
      const res = await credentialsApi.generatePassword(opts)
      setPassword(res.data.password)
      setStrength(res.data.strength)
      setCopied(false)
    } finally {
      setGenerating(false)
    }
  }

  const copy = async () => {
    if (!password) return
    await navigator.clipboard.writeText(password)
    setCopied(true)
    toast.success('Copied to clipboard!')
    setTimeout(() => setCopied(false), 2000)
  }

  const strengthColor = strength >= 80 ? 'bg-apple-green text-apple-green' : strength >= 50 ? 'bg-apple-orange text-apple-orange' : 'bg-apple-red text-apple-red'
  const strengthLabel = strength >= 80 ? 'Excellent' : strength >= 60 ? 'Strong' : strength >= 40 ? 'Fair' : 'Weak'

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-card w-full max-w-sm p-5"
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold">Password Generator</h2>
          <button onClick={onClose} className="p-1.5 rounded-xl glass text-white/60 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Password display */}
        <div className="glass rounded-xl p-4 mb-4 min-h-[56px] flex items-center justify-between gap-3">
          <p className="font-mono text-sm text-white flex-1 break-all">
            {password || <span className="text-white/30">Click generate...</span>}
          </p>
          <button onClick={copy} disabled={!password} className="shrink-0 p-1.5 text-white/50 hover:text-white">
            {copied ? <Check className="w-4 h-4 text-apple-green" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>

        {strength > 0 && (
          <div className="mb-4">
            <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden mb-1.5">
              <div className={`h-full rounded-full transition-all duration-500 ${strengthColor.split(' ')[0]}`} style={{ width: `${strength}%` }} />
            </div>
            <div className="flex justify-between text-xs">
              <span className={strengthColor.split(' ')[1]}>{strengthLabel}</span>
              <span className="text-white/40">{strength}/100</span>
            </div>
          </div>
        )}

        {/* Options */}
        <div className="space-y-3 mb-5">
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span className="text-white/60">Length</span>
              <span className="text-white font-medium">{opts.length}</span>
            </div>
            <input
              type="range"
              min={8}
              max={64}
              value={opts.length}
              onChange={(e) => setOpts((o) => ({ ...o, length: parseInt(e.target.value) }))}
              className="w-full accent-apple-blue"
            />
          </div>

          {[
            { key: 'upper', label: 'Uppercase letters' },
            { key: 'digits', label: 'Numbers' },
            { key: 'symbols', label: 'Symbols' },
          ].map(({ key, label }) => (
            <label key={key} className="flex items-center justify-between cursor-pointer">
              <span className="text-white/60 text-sm">{label}</span>
              <div
                onClick={() => setOpts((o) => ({ ...o, [key]: !o[key as keyof typeof o] }))}
                className={`relative w-10 h-6 rounded-full transition-colors ${
                  opts[key as keyof typeof opts] ? 'bg-apple-blue' : 'bg-white/20'
                }`}
              >
                <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
                  opts[key as keyof typeof opts] ? 'translate-x-5' : 'translate-x-1'
                }`} />
              </div>
            </label>
          ))}
        </div>

        <button onClick={generate} disabled={generating} className="btn-primary w-full flex items-center justify-center gap-2">
          <RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
          {generating ? 'Generating...' : 'Generate Password'}
        </button>
      </motion.div>
    </div>
  )
}
