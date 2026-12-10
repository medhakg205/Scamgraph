importScripts('config.js')

const pendingChecks = new Map()
const tabKey = (tabId) => String(tabId)

function safeTargetUrl(rawUrl) {
  const url = new URL(rawUrl)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Unsupported URL protocol.')
  }
  url.username = ''
  url.password = ''
  url.search = ''
  url.hash = ''
  return `${url.origin}${url.pathname}`
}

function parseCheckResult(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid check response.')
  }
  const { url, known, level, score, reasons } = value
  if (!['low', 'suspicious', 'dangerous'].includes(level)
      || typeof url !== 'string' || typeof known !== 'boolean'
      || typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 100
      || !Array.isArray(reasons) || !reasons.every((reason) => typeof reason === 'string')) {
    throw new Error('Invalid check response.')
  }
  return { url: safeTargetUrl(url), known, level, score, reasons }
}

async function setTabResult(tabId, result) {
  await chrome.storage.session.set({ [tabKey(tabId)]: result })
}

async function checkTab(tabId, rawUrl, target) {
  const targetUrl = target.url
  pendingChecks.get(tabId)?.abort()
  const request = new AbortController()
  pendingChecks.set(tabId, request)
  try {
    const response = await fetch(`${target.apiBaseUrl.replace(/\/+$/, '')}/check?url=${encodeURIComponent(targetUrl)}`, {
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(5000)]),
    })
    if (!response.ok) throw new Error(`Check failed: ${response.status}`)
    const result = parseCheckResult(await response.json())
    const currentTab = await chrome.tabs.get(tabId).catch(() => null)
    if (currentTab?.url !== rawUrl || pendingChecks.get(tabId) !== request) return
    await setTabResult(tabId, { status: 'complete', tabUrl: targetUrl, ...result })
    if (pendingChecks.get(tabId) !== request) return
    await chrome.action.setBadgeText({ tabId, text: result.level === 'dangerous' ? '!' : result.level === 'suspicious' ? '?' : '' })
    if (pendingChecks.get(tabId) !== request) return
    await chrome.action.setBadgeBackgroundColor({ tabId, color: result.level === 'dangerous' ? '#a84d45' : result.level === 'suspicious' ? '#d7a934' : '#115e80' })
  } catch {
    const currentTab = await chrome.tabs.get(tabId).catch(() => null)
    if (currentTab?.url !== rawUrl || pendingChecks.get(tabId) !== request) return
    await setTabResult(tabId, { status: 'api-unavailable', tabUrl: targetUrl })
    if (pendingChecks.get(tabId) !== request) return
    await chrome.action.setBadgeText({ tabId, text: '?' })
  } finally {
    if (pendingChecks.get(tabId) === request) pendingChecks.delete(tabId)
  }
}

async function handleTabUpdate(tabId, changeInfo, tab) {
  if (changeInfo.url || changeInfo.status === 'loading') {
    pendingChecks.get(tabId)?.abort()
    pendingChecks.delete(tabId)
    await chrome.storage.session.remove(tabKey(tabId))
    await chrome.action.setBadgeText({ tabId, text: '' })
  }
  const target = globalThis.scamGraphCheckTarget(tab.url)
  if (!target) return
  if (changeInfo.status === 'loading') {
    await setTabResult(tabId, { status: 'checking', tabUrl: target.url })
  }
  if (changeInfo.status === 'complete') {
    await checkTab(tabId, tab.url, target)
  }
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  void handleTabUpdate(tabId, changeInfo, tab).catch((error) => {
    console.error('ScamGraph could not update the tab status.', error)
  })
})

chrome.tabs.onRemoved.addListener((tabId) => {
  pendingChecks.get(tabId)?.abort()
  pendingChecks.delete(tabId)
  void chrome.storage.session.remove(tabKey(tabId)).catch((error) => {
    console.error('ScamGraph could not clear the closed tab state.', error)
  })
})
