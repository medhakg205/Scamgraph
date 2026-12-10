async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  const state = tab ? await chrome.storage.session.get(String(tab.id)) : null
  const result = state?.[String(tab.id)]
  const status = document.getElementById('status')
  const url = document.getElementById('url')
  const details = document.getElementById('details')
  const report = document.getElementById('report')
  const { controlledDemoHost, frontendBaseUrl } = globalThis.ScamGraphConfig
  let tabTarget = ''
  try {
    const displayUrl = new URL(tab?.url)
    displayUrl.username = ''
    displayUrl.password = ''
    displayUrl.search = ''
    displayUrl.hash = ''
    tabTarget = displayUrl.origin === 'null' ? `${displayUrl.protocol}//${displayUrl.pathname}` : `${displayUrl.origin}${displayUrl.pathname}`
  } catch {
    tabTarget = ''
  }
  url.textContent = tabTarget || 'Unknown website'
  report.href = new URL('/workspace/report', frontendBaseUrl).href

  let isControlledDemo = false
  try {
    const activeUrl = new URL(tab?.url)
    isControlledDemo = activeUrl.protocol === 'https:' && activeUrl.hostname === controlledDemoHost
  } catch {
    isControlledDemo = false
  }
  details.replaceChildren()
  if (!isControlledDemo) {
    status.textContent = 'Not assessed'
    details.textContent = `Unsupported scope. Only ${controlledDemoHost} is checked in this demonstration.`
    return
  }
  if (!result || result.tabUrl !== tabTarget || result.status === 'checking') {
    status.textContent = 'Checking...'
    return
  }
  if (result.status === 'api-unavailable') {
    status.textContent = 'Check unavailable'
    details.textContent = 'The website was not assessed because the check service did not return a result.'
    return
  }
  const levels = ['low', 'suspicious', 'dangerous']
  if (result.status !== 'complete' || !levels.includes(result.level)
      || typeof result.known !== 'boolean' || typeof result.tabUrl !== 'string'
      || typeof result.score !== 'number' || !Number.isFinite(result.score) || result.score < 0 || result.score > 100
      || !Array.isArray(result.reasons) || !result.reasons.every((reason) => typeof reason === 'string')) {
    status.textContent = 'Check unavailable'
    details.textContent = 'The check service returned an invalid result; this website was not assessed.'
    return
  }
  const assessmentType = result.known
    ? 'Previously reported website'
    : 'Previously unseen website · structural assessment'
  status.textContent = `${assessmentType} · ${result.level} risk · ${result.score}/100`
  status.className = `status ${result.level}`
  details.replaceChildren(...result.reasons.map((reason) => {
    const paragraph = document.createElement('p')
    paragraph.textContent = reason
    return paragraph
  }))
}

init().catch(() => {
  document.getElementById('status').textContent = 'Check unavailable'
  document.getElementById('details').textContent = 'The active tab could not be read; this website was not assessed.'
})
