import React, { useState, useEffect, useCallback } from 'react'
import ReactDOM from 'react-dom/client'

const API_BASE = 'http://localhost:8080/api'

interface Credential {
  id: string
  title: string
  username: string
  url: string
  category: string
  password_strength: number
  favorite: boolean
}

interface User {
  id: string
  email: string
}

type View = 'loading' | 'login' | 'vault' | 'page-credentials'

function App() {
  const [view, setView] = useState<View>('loading')
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [credentials, setCredentials] = useState<Credential[]>([])
  const [pageCredentials, setPageCredentials] = useState<Credential[]>([])
  const [currentTab, setCurrentTab] = useState<string>('')
  const [email, setEmail] = useState('')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  useEffect(() => {
    initAuth()
  }, [])

  async function initAuth() {
    const data = await chrome.storage.local.get(['pg_token', 'pg_user'])
    if (data.pg_token && data.pg_user) {
      try {
        const res = await fetch(`${API_BASE}/auth/me`, {
          headers: { Authorization: `Bearer ${data.pg_token}` },
        })
        if (res.ok) {
          const userData = await res.json()
          setToken(data.pg_token)
          setUser(userData)
          await loadCurrentTab(data.pg_token)
          setView('vault')
          return
        }
      } catch {}
    }
    setView('login')
  }

  async function loadCurrentTab(tok: string) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (tab.url) {
      setCurrentTab(tab.url)
      try {
        const res = await fetch(`${API_BASE}/credentials/match?url=${encodeURIComponent(tab.url)}`, {
          headers: { Authorization: `Bearer ${tok}` },
        })
        if (res.ok) {
          const data = await res.json()
          setPageCredentials(data.credentials || [])
        }
      } catch {}
    }
  }

  const loadAllCredentials = useCallback(async (tok: string, q = '') => {
    try {
      const params = q ? `?search=${encodeURIComponent(q)}` : ''
      const res = await fetch(`${API_BASE}/credentials${params}`, {
        headers: { Authorization: `Bearer ${tok}` },
      })
      if (res.ok) {
        const data = await res.json()
        setCredentials(data.credentials || [])
      }
    } catch {}
  }, [])

  useEffect(() => {
    if (token && view === 'vault') {
      loadAllCredentials(token, search)
    }
  }, [token, view, search, loadAllCredentials])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, pin }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Login failed')

      await chrome.storage.local.set({ pg_token: data.token, pg_user: data.user })
      setToken(data.token)
      setUser(data.user)
      await loadCurrentTab(data.token)
      setView('vault')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleLogout() {
    await chrome.storage.local.remove(['pg_token', 'pg_user'])
    setToken(null)
    setUser(null)
    setView('login')
  }

  async function handleAutofill(cred: Credential) {
    if (!token) return
    try {
      const res = await fetch(`${API_BASE}/credentials/${cred.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
      if (tab.id) {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: (username: string, password: string) => {
            const inputs = document.querySelectorAll<HTMLInputElement>('input')
            let filledUser = false, filledPwd = false
            for (const input of Array.from(inputs)) {
              const type = input.type.toLowerCase()
              const name = (input.name + input.id + input.autocomplete).toLowerCase()
              if (!filledUser && (type === 'email' || type === 'text' || name.includes('user') || name.includes('email'))) {
                const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
                setter?.call(input, username)
                input.dispatchEvent(new Event('input', { bubbles: true }))
                input.dispatchEvent(new Event('change', { bubbles: true }))
                filledUser = true
              } else if (!filledPwd && type === 'password') {
                const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
                setter?.call(input, password)
                input.dispatchEvent(new Event('input', { bubbles: true }))
                input.dispatchEvent(new Event('change', { bubbles: true }))
                filledPwd = true
              }
              if (filledUser && filledPwd) break
            }
          },
          args: [cred.username, data.password || ''],
        })
        window.close()
      }
    } catch {}
  }

  async function copyUsername(cred: Credential) {
    await navigator.clipboard.writeText(cred.username)
    setCopiedId(cred.id + '_u')
    setTimeout(() => setCopiedId(null), 1500)
  }

  const strengthColor = (s: number) =>
    s >= 80 ? '#30d158' : s >= 50 ? '#ff9500' : '#ff3b30'

  // LOGIN VIEW
  if (view === 'login') {
    return (
      <div style={{ padding: '24px' }}>
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <div style={{
            width: 48, height: 48, background: '#0071e3', borderRadius: 14,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 12px', boxShadow: '0 4px 20px rgba(0,113,227,0.4)'
          }}>
            <LockIcon />
          </div>
          <h1 style={{ fontSize: 18, fontWeight: 600 }}>PassGen</h1>
          <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', marginTop: 4 }}>Sign in to your vault</p>
        </div>

        <form onSubmit={handleLogin}>
          <input
            type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="Email" required
            style={inputStyle}
          />
          <input
            type="password" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            placeholder="PIN" inputMode="numeric" required
            style={{ ...inputStyle, marginTop: 8 }}
          />
          {error && <p style={{ color: '#ff3b30', fontSize: 12, marginTop: 8 }}>{error}</p>}
          <button type="submit" disabled={loading} style={btnPrimaryStyle}>
            {loading ? 'Signing in...' : 'Unlock Vault'}
          </button>
        </form>

        <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', textAlign: 'center', marginTop: 12 }}>
          Make sure PassGen server is running on localhost:8080
        </p>
      </div>
    )
  }

  if (view === 'loading') {
    return (
      <div style={{ padding: 24, textAlign: 'center', color: 'rgba(255,255,255,0.4)' }}>
        <p>Loading...</p>
      </div>
    )
  }

  // VAULT VIEW
  const domain = currentTab ? currentTab.replace(/^https?:\/\//, '').split('/')[0] : ''
  const filteredCreds = credentials.filter((c) =>
    !search || c.title.toLowerCase().includes(search.toLowerCase()) ||
    c.username.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div>
      {/* Header */}
      <div style={{
        padding: '14px 16px', borderBottom: '1px solid rgba(255,255,255,0.07)',
        display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(0,0,0,0.4)'
      }}>
        <div style={{
          width: 32, height: 32, background: '#0071e3', borderRadius: 10,
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
        }}>
          <LockIcon size={14} />
        </div>
        <div style={{ flex: 1, overflow: 'hidden' }}>
          <p style={{ fontSize: 13, fontWeight: 600 }}>PassGen</p>
          <p style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {user?.email}
          </p>
        </div>
        <button onClick={handleLogout} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.4)', fontSize: 11 }}>
          Lock
        </button>
      </div>

      {/* Page credentials */}
      {pageCredentials.length > 0 && (
        <div style={{ padding: '12px 14px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
          <p style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            For {domain}
          </p>
          {pageCredentials.map((cred) => (
            <div key={cred.id} style={credRowStyle}>
              <div style={{ flex: 1, overflow: 'hidden' }}>
                <p style={{ fontSize: 13, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cred.title}</p>
                <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cred.username}</p>
              </div>
              <button onClick={() => handleAutofill(cred)} style={btnSmallStyle}>Fill</button>
            </div>
          ))}
        </div>
      )}

      {/* Search */}
      <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
        <input
          type="text" value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search passwords..."
          style={{ ...inputStyle, marginTop: 0 }}
        />
      </div>

      {/* All credentials */}
      <div style={{ maxHeight: 280, overflowY: 'auto', padding: '8px 14px' }}>
        {filteredCreds.length === 0 ? (
          <p style={{ textAlign: 'center', color: 'rgba(255,255,255,0.3)', fontSize: 12, padding: '20px 0' }}>
            {search ? 'No results' : 'No passwords saved'}
          </p>
        ) : (
          filteredCreds.map((cred) => (
            <div key={cred.id} style={{ ...credRowStyle, marginBottom: 4 }}>
              <div style={{ flex: 1, overflow: 'hidden' }}>
                <p style={{ fontSize: 13, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cred.title}</p>
                <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cred.username}</p>
                <div style={{ width: 60, height: 2, background: 'rgba(255,255,255,0.1)', borderRadius: 2, marginTop: 4 }}>
                  <div style={{ width: `${cred.password_strength}%`, height: '100%', borderRadius: 2, background: strengthColor(cred.password_strength) }} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                <button onClick={() => copyUsername(cred)} style={btnSmallStyle}>
                  {copiedId === cred.id + '_u' ? '✓' : 'Copy'}
                </button>
                <button onClick={() => handleAutofill(cred)} style={{ ...btnSmallStyle, background: '#0071e3' }}>
                  Fill
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      <div style={{ padding: '10px 14px', borderTop: '1px solid rgba(255,255,255,0.07)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)' }}>{credentials.length} passwords</p>
        <a href="http://localhost:5173" target="_blank" rel="noreferrer" style={{ fontSize: 11, color: '#0071e3', textDecoration: 'none' }}>
          Open App ↗
        </a>
      </div>
    </div>
  )
}

function LockIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  )
}

const inputStyle: React.CSSProperties = {
  width: '100%', background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)',
  color: 'white', borderRadius: 10, padding: '10px 12px', fontSize: 13,
  outline: 'none', marginTop: 0,
}

const btnPrimaryStyle: React.CSSProperties = {
  width: '100%', background: '#0071e3', color: 'white', border: 'none',
  borderRadius: 10, padding: '11px', fontSize: 14, fontWeight: 500,
  cursor: 'pointer', marginTop: 12,
}

const btnSmallStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.1)', color: 'white', border: 'none',
  borderRadius: 8, padding: '5px 10px', fontSize: 11, cursor: 'pointer',
}

const credRowStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 10,
  padding: '8px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.04)',
  marginBottom: 4, transition: 'background 0.1s',
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
