import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Delete, Fingerprint, Lock, Eye, EyeOff } from 'lucide-react'
import toast from 'react-hot-toast'
import { authApi } from '../lib/api'
import { useAuthStore } from '../store'

type Mode = 'unlock' | 'register' | 'login'

export default function AuthPage() {
  const navigate = useNavigate()
  const { setAuth, setSessionPin, user } = useAuthStore()

  const [mode, setMode] = useState<Mode>(user ? 'unlock' : 'register')
  const [email, setEmail] = useState('')
  const [pin, setPin] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPin, setShowPin] = useState(false)
  const [error, setError] = useState('')

  const PINLength = 6

  const handlePinKey = (digit: string) => {
    if (pin.length < PINLength) {
      const next = pin + digit
      setPin(next)
      setError('')
      if (next.length === PINLength && mode === 'unlock') {
        handleUnlock(next)
      }
    }
  }

  const handleDelete = () => setPin((p) => p.slice(0, -1))

  const handleUnlock = async (p = pin) => {
    if (!user) return
    setLoading(true)
    try {
      const res = await authApi.login(user.email, p)
      setAuth(res.data.user, res.data.token)
      setSessionPin(p)
      navigate('/')
    } catch {
      setError('Incorrect PIN. Try again.')
      setPin('')
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pin.length < 4) {
      setError('PIN must be at least 4 digits')
      return
    }
    setLoading(true)
    try {
      const res = await authApi.register(email, pin)
      setAuth(res.data.user, res.data.token)
      setSessionPin(pin)
      toast.success('Account created!')
      navigate('/')
    } catch (err: any) {
      setError(err.response?.data?.error || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await authApi.login(email, pin)
      setAuth(res.data.user, res.data.token)
      setSessionPin(pin)
      toast.success('Welcome back!')
      navigate('/')
    } catch (err: any) {
      setError(err.response?.data?.error || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  const handleBiometric = async () => {
    if (!window.PublicKeyCredential) {
      toast.error('Biometric not supported on this device')
      return
    }
    toast('Use PIN as fallback on this device', { icon: '🔑' })
  }

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background blobs */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-apple-blue/20 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-purple-500/15 rounded-full blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-card p-8 w-full max-w-sm relative z-10"
      >
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-apple-blue rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-apple-blue/30">
            <Lock className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-semibold text-white">PassGen</h1>
          <p className="text-white/50 text-sm mt-1">AI Password Manager</p>
        </div>

        <AnimatePresence mode="wait">
          {/* UNLOCK MODE — PIN pad */}
          {mode === 'unlock' && (
            <motion.div
              key="unlock"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <p className="text-center text-white/60 text-sm mb-6">
                Enter your PIN to unlock
              </p>

              {/* PIN dots */}
              <div className="flex justify-center gap-3 mb-6">
                {Array.from({ length: PINLength }).map((_, i) => (
                  <motion.div
                    key={i}
                    animate={{ scale: i < pin.length ? [1, 1.3, 1] : 1 }}
                    transition={{ duration: 0.15 }}
                    className={`w-4 h-4 rounded-full border-2 transition-all ${
                      i < pin.length
                        ? 'bg-apple-blue border-apple-blue'
                        : 'border-white/30'
                    }`}
                  />
                ))}
              </div>

              {error && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-apple-red text-sm text-center mb-4"
                >
                  {error}
                </motion.p>
              )}

              {/* PIN Pad */}
              <div className="grid grid-cols-3 gap-3 mb-4">
                {['1','2','3','4','5','6','7','8','9'].map((d) => (
                  <motion.button
                    key={d}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => handlePinKey(d)}
                    disabled={loading}
                    className="h-14 rounded-2xl glass text-white text-xl font-light active:bg-white/20 transition-all"
                  >
                    {d}
                  </motion.button>
                ))}
                {/* Biometric */}
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={handleBiometric}
                  className="h-14 rounded-2xl glass text-apple-blue flex items-center justify-center"
                >
                  <Fingerprint className="w-6 h-6" />
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={() => handlePinKey('0')}
                  disabled={loading}
                  className="h-14 rounded-2xl glass text-white text-xl font-light active:bg-white/20 transition-all"
                >
                  0
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={handleDelete}
                  className="h-14 rounded-2xl glass text-white/60 flex items-center justify-center"
                >
                  <Delete className="w-5 h-5" />
                </motion.button>
              </div>

              <button
                onClick={() => setMode('login')}
                className="w-full text-center text-apple-blue text-sm mt-2"
              >
                Sign in with different account
              </button>
            </motion.div>
          )}

          {/* REGISTER / LOGIN forms */}
          {(mode === 'register' || mode === 'login') && (
            <motion.form
              key={mode}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              onSubmit={mode === 'register' ? handleRegister : handleLogin}
              className="space-y-4"
            >
              <div>
                <label className="text-white/60 text-xs mb-1.5 block">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="input-field"
                />
              </div>

              <div>
                <label className="text-white/60 text-xs mb-1.5 block">
                  PIN {mode === 'register' ? '(4–8 digits)' : ''}
                </label>
                <div className="relative">
                  <input
                    type={showPin ? 'text' : 'password'}
                    value={pin}
                    onChange={(e) => {
                      const v = e.target.value.replace(/\D/g, '').slice(0, 8)
                      setPin(v)
                      setError('')
                    }}
                    placeholder="••••••"
                    inputMode="numeric"
                    required
                    className="input-field pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40"
                  >
                    {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-apple-red text-sm">{error}</p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full mt-2"
              >
                {loading ? 'Please wait...' : mode === 'register' ? 'Create Vault' : 'Unlock'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'register' ? 'login' : 'register')
                  setError('')
                  setPin('')
                }}
                className="w-full text-center text-apple-blue text-sm"
              >
                {mode === 'register'
                  ? 'Already have an account? Sign in'
                  : 'New here? Create account'}
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  )
}
