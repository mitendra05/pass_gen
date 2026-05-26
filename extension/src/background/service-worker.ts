const API_BASE = 'http://localhost:8080/api'

interface StorageData {
  pg_token?: string
  pg_user?: string
}

// Listen for messages from content scripts and popup
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'FETCH_CREDENTIALS') {
    handleFetchCredentials(message.url).then(sendResponse)
    return true
  }
  if (message.type === 'GET_TOKEN') {
    chrome.storage.local.get(['pg_token', 'pg_user']).then((data: StorageData) => {
      sendResponse({ token: data.pg_token, user: data.pg_user })
    })
    return true
  }
  if (message.type === 'SET_TOKEN') {
    chrome.storage.local.set({ pg_token: message.token, pg_user: message.user }).then(() => {
      sendResponse({ success: true })
    })
    return true
  }
  if (message.type === 'LOGOUT') {
    chrome.storage.local.remove(['pg_token', 'pg_user']).then(() => {
      sendResponse({ success: true })
    })
    return true
  }
  if (message.type === 'AUTOFILL') {
    handleAutofill(message.tabId, message.credential)
    sendResponse({ success: true })
    return true
  }
})

async function handleFetchCredentials(url: string) {
  try {
    const data = await chrome.storage.local.get(['pg_token']) as StorageData
    if (!data.pg_token) return { error: 'Not authenticated', credentials: [] }

    const res = await fetch(`${API_BASE}/credentials/match?url=${encodeURIComponent(url)}`, {
      headers: {
        Authorization: `Bearer ${data.pg_token}`,
        'Content-Type': 'application/json',
      },
    })

    if (!res.ok) {
      if (res.status === 401) return { error: 'Session expired', credentials: [] }
      return { error: 'API error', credentials: [] }
    }

    const json = await res.json()
    return { credentials: json.credentials || [] }
  } catch (e) {
    return { error: 'Could not reach PassGen server', credentials: [] }
  }
}

async function handleAutofill(tabId: number, credential: { username: string; password: string }) {
  await chrome.scripting.executeScript({
    target: { tabId },
    func: (username: string, password: string) => {
      const inputs = document.querySelectorAll<HTMLInputElement>('input')
      let filledUser = false
      let filledPwd = false

      for (const input of Array.from(inputs)) {
        const type = input.type.toLowerCase()
        const name = (input.name + input.id + input.autocomplete + input.placeholder).toLowerCase()

        if (!filledUser && (type === 'email' || type === 'text' || name.includes('user') || name.includes('email') || name.includes('login'))) {
          input.value = username
          input.dispatchEvent(new Event('input', { bubbles: true }))
          input.dispatchEvent(new Event('change', { bubbles: true }))
          filledUser = true
          continue
        }
        if (!filledPwd && type === 'password') {
          input.value = password
          input.dispatchEvent(new Event('input', { bubbles: true }))
          input.dispatchEvent(new Event('change', { bubbles: true }))
          filledPwd = true
        }
        if (filledUser && filledPwd) break
      }
    },
    args: [credential.username, credential.password],
  })
}

// Update badge with credential count for current tab
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  const tab = await chrome.tabs.get(tabId)
  if (tab.url) updateBadge(tabId, tab.url)
})

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    updateBadge(tabId, tab.url)
  }
})

async function updateBadge(tabId: number, url: string) {
  if (!url.startsWith('http')) {
    chrome.action.setBadgeText({ text: '', tabId })
    return
  }
  const result = await handleFetchCredentials(url)
  const count = result.credentials?.length || 0
  chrome.action.setBadgeText({ text: count > 0 ? String(count) : '', tabId })
  chrome.action.setBadgeBackgroundColor({ color: '#0071e3', tabId })
}
