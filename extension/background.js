importScripts('config.js')

const { apiBaseUrl, controlledDemoHost } = globalThis.ScamGraphConfig
const API_BASE_URL = new URL(apiBaseUrl).toString().replace(/\/+$/, '')
const tabKey = (tabId) => String(tabId)

function isControlledDemo(rawUrl) {
  try {
    const url = new URL(rawUrl)
    return url.protocol === 'https:' && url.hostname === controlledDemoHost
  } catch {
    return false
  }
}

function parseCheckResult(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid check response.')
  }
  const { level, score, reasons } = value
  if (!['low', 'suspicious', 'dangerous'].includes(level)
      || typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 100
      || !Array.isArray(reasons) || !reasons.every((reason) => typeof reason === 'string')) {
    throw new Error('Invalid check response.')
  }
  return { level, score, reasons }
}

async function setTabResult(tabId, result) {
  await chrome.storage.session.set({ [tabKey(tabId)]: result })
}

async function checkTab(tabId, rawUrl) {
  try {
    const url = new URL(rawUrl)
    const response = await fetch(`${API_BASE_URL}/check?url=${encodeURIComponent(`${url.origin}${url.pathname}`)}`, {
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) throw new Error(`Check failed: ${response.status}`)
    const result = parseCheckResult(await response.json())
    const currentTab = await chrome.tabs.get(tabId).catch(() => null)
    if (currentTab?.url !== rawUrl) return
    await setTabResult(tabId, { status: 'complete', url: rawUrl, ...result })
    await chrome.action.setBadgeText({ tabId, text: result.level === 'dangerous' ? '!' : result.level === 'suspicious' ? '?' : '' })
    await chrome.action.setBadgeBackgroundColor({ tabId, color: result.level === 'dangerous' ? '#a84d45' : result.level === 'suspicious' ? '#d7a934' : '#115e80' })
  } catch {
    const currentTab = await chrome.tabs.get(tabId).catch(() => null)
    if (currentTab?.url !== rawUrl) return
    await setTabResult(tabId, { status: 'api-unavailable', url: rawUrl })
    await chrome.action.setBadgeText({ tabId, text: '?' })
  }
}

async function handleTabUpdate(tabId, changeInfo, tab) {
  if (changeInfo.url || changeInfo.status === 'loading') {
    await chrome.storage.session.remove(tabKey(tabId))
    await chrome.action.setBadgeText({ tabId, text: '' })
  }
  if (!tab.url || !isControlledDemo(tab.url)) return
  if (changeInfo.status === 'loading') {
    await setTabResult(tabId, { status: 'checking', url: tab.url })
  }
  if (changeInfo.status === 'complete') {
    await checkTab(tabId, tab.url)
  }
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  void handleTabUpdate(tabId, changeInfo, tab).catch((error) => {
    console.error('ScamGraph could not update the tab status.', error)
  })
})

chrome.tabs.onRemoved.addListener((tabId) => {
  void chrome.storage.session.remove(tabKey(tabId)).catch((error) => {
    console.error('ScamGraph could not clear the closed tab state.', error)
  })
})
