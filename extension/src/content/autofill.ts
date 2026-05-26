// Content script: detects login forms and triggers auto-fill suggestions

interface Credential {
  id: string
  title: string
  username: string
  url: string
  favicon_url: string
}

let suggestionUI: HTMLElement | null = null

function isLoginForm(form: HTMLFormElement): boolean {
  return !!form.querySelector('input[type="password"]')
}

function findLoginForms(): HTMLFormElement[] {
  return Array.from(document.querySelectorAll('form')).filter(isLoginForm)
}

function createSuggestionUI(credentials: Credential[], targetInput: HTMLInputElement) {
  removeSuggestionUI()

  const container = document.createElement('div')
  container.id = '__passgen_suggestions__'
  container.style.cssText = `
    position: fixed;
    z-index: 2147483647;
    background: rgba(20, 20, 22, 0.95);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
    border: 1px solid rgba(255,255,255,0.12);
    border-radius: 14px;
    padding: 8px;
    min-width: 260px;
    max-width: 320px;
    box-shadow: 0 8px 32px rgba(0,0,0,0.6);
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  `

  const rect = targetInput.getBoundingClientRect()
  const top = rect.bottom + window.scrollY + 4
  const left = rect.left + window.scrollX

  container.style.top = `${top}px`
  container.style.left = `${left}px`

  const header = document.createElement('div')
  header.style.cssText = 'font-size: 11px; color: rgba(255,255,255,0.4); padding: 4px 8px 8px; display: flex; align-items: center; gap: 6px;'
  header.innerHTML = `
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#0071e3" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
      <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
    </svg>
    PassGen — Saved Passwords
  `
  container.appendChild(header)

  credentials.forEach((cred) => {
    const item = document.createElement('button')
    item.style.cssText = `
      width: 100%;
      background: none;
      border: none;
      cursor: pointer;
      padding: 8px 10px;
      border-radius: 10px;
      display: flex;
      align-items: center;
      gap: 10px;
      color: white;
      transition: background 0.1s;
    `

    item.addEventListener('mouseenter', () => {
      item.style.background = 'rgba(255,255,255,0.08)'
    })
    item.addEventListener('mouseleave', () => {
      item.style.background = 'none'
    })

    const favicon = document.createElement('img')
    const domain = cred.url ? cred.url.replace(/^https?:\/\//, '').split('/')[0] : ''
    favicon.src = domain
      ? `https://www.google.com/s2/favicons?domain=${domain}&sz=24`
      : 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>'
    favicon.style.cssText = 'width: 24px; height: 24px; border-radius: 6px; flex-shrink: 0;'
    favicon.onerror = () => { favicon.style.display = 'none' }

    const info = document.createElement('div')
    info.style.cssText = 'text-align: left; flex: 1; overflow: hidden;'

    const title = document.createElement('div')
    title.textContent = cred.title
    title.style.cssText = 'font-size: 13px; font-weight: 500; color: white; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;'

    const username = document.createElement('div')
    username.textContent = cred.username
    username.style.cssText = 'font-size: 11px; color: rgba(255,255,255,0.45); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;'

    info.appendChild(title)
    info.appendChild(username)
    item.appendChild(favicon)
    item.appendChild(info)

    item.addEventListener('click', async () => {
      removeSuggestionUI()
      const tabs = await chrome.runtime.sendMessage({ type: 'GET_TOKEN' })
      if (!tabs.token) return

      chrome.runtime.sendMessage({
        type: 'AUTOFILL',
        tabId: undefined,
        credential: { username: cred.username, password: '__needs_decrypt__' },
      })

      const response = await fetch(`http://localhost:8080/api/credentials/${cred.id}`, {
        headers: { Authorization: `Bearer ${tabs.token}` },
      })
      if (!response.ok) return

      const data = await response.json()
      fillForm(cred.username, data.password || '')
    })

    container.appendChild(item)
  })

  const closeBtn = document.createElement('button')
  closeBtn.textContent = 'Dismiss'
  closeBtn.style.cssText = `
    width: 100%; background: none; border: none; cursor: pointer;
    padding: 6px; color: rgba(255,255,255,0.3); font-size: 11px;
    margin-top: 4px; border-top: 1px solid rgba(255,255,255,0.05);
    padding-top: 8px;
  `
  closeBtn.addEventListener('click', removeSuggestionUI)
  container.appendChild(closeBtn)

  document.body.appendChild(container)
  suggestionUI = container
}

function fillForm(username: string, password: string) {
  const inputs = document.querySelectorAll<HTMLInputElement>('input')
  let filledUser = false
  let filledPwd = false

  for (const input of Array.from(inputs)) {
    const type = input.type.toLowerCase()
    const name = (input.name + input.id + input.autocomplete + input.placeholder).toLowerCase()

    if (!filledUser && (type === 'email' || type === 'text' || name.includes('user') || name.includes('email') || name.includes('login'))) {
      nativeInputValueSetter(input, username)
      filledUser = true
      continue
    }
    if (!filledPwd && type === 'password') {
      nativeInputValueSetter(input, password)
      filledPwd = true
    }
    if (filledUser && filledPwd) break
  }
}

function nativeInputValueSetter(input: HTMLInputElement, value: string) {
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
  nativeInputValueSetter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

function removeSuggestionUI() {
  if (suggestionUI) {
    suggestionUI.remove()
    suggestionUI = null
  }
}

// Watch for login forms and attach focus listeners
function attachListeners() {
  const forms = findLoginForms()
  forms.forEach((form) => {
    const inputs = form.querySelectorAll<HTMLInputElement>('input[type="text"], input[type="email"], input:not([type])')
    inputs.forEach((input) => {
      if (input.dataset.passgenAttached) return
      input.dataset.passgenAttached = 'true'

      input.addEventListener('focus', async () => {
        const res = await chrome.runtime.sendMessage({
          type: 'FETCH_CREDENTIALS',
          url: window.location.href,
        })
        if (res.credentials && res.credentials.length > 0) {
          createSuggestionUI(res.credentials, input)
        }
      })
    })
  })
}

// Initial attach
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', attachListeners)
} else {
  attachListeners()
}

// Watch for dynamically added forms (SPAs)
const observer = new MutationObserver(() => attachListeners())
observer.observe(document.body, { childList: true, subtree: true })

// Close suggestions on click outside
document.addEventListener('click', (e) => {
  if (suggestionUI && !suggestionUI.contains(e.target as Node)) {
    removeSuggestionUI()
  }
})
