async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  const state = tab ? await chrome.storage.session.get(String(tab.id)) : null
  const result = state?.[String(tab.id)]
  const status = document.getElementById('status')
  const url = document.getElementById('url')
  const details = document.getElementById('details')
  const report = document.getElementById('report')
  const { controlledDemoHost, frontendBaseUrl } = globalThis.ScamGraphConfig
  url.textContent = tab?.url || 'Unknown website'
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
    details.textContent = 'Only the controlled demo website is checked.'
    return
  }
  if (!result || result.url !== tab.url || result.status === 'checking') {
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
      || typeof result.score !== 'number' || !Number.isFinite(result.score) || result.score < 0 || result.score > 100
      || !Array.isArray(result.reasons) || !result.reasons.every((reason) => typeof reason === 'string')) {
    status.textContent = 'Check unavailable'
    details.textContent = 'The check service returned an invalid result; this website was not assessed.'
    return
  }
  status.textContent = `Risk context: ${result.level} - ${result.score}/100`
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
