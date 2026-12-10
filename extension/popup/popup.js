async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  const state = tab ? await chrome.storage.session.get(String(tab.id)) : null
  const result = state?.[String(tab.id)]
  const status = document.getElementById('status')
  const url = document.getElementById('url')
  const details = document.getElementById('details')
  const report = document.getElementById('report')
  const warning = document.getElementById('warning')
  const actions = document.getElementById('warning-actions')
  const actionError = document.getElementById('action-error')
  warning.hidden = true
  actions.hidden = true
  actionError.hidden = true
  status.className = 'status checking'
  const { frontendBaseUrl } = globalThis.ScamGraphConfig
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

  const target = globalThis.scamGraphCheckTarget(tab?.url)
  document.getElementById('fixture').hidden = !target?.fixture
  details.replaceChildren()
  if (!target) {
    status.textContent = 'Not assessed'
    details.textContent = 'Unsupported scope. Only approved demonstration websites are checked.'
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
  if (result.reasons.length) {
    const evidence = document.createElement('details')
    const summary = document.createElement('summary')
    summary.textContent = target.fixture ? 'View fixture reasons' : 'View assessment evidence'
    evidence.append(summary, ...result.reasons.map((reason) => {
      const paragraph = document.createElement('p')
      paragraph.textContent = reason
      return paragraph
    }))
    details.append(evidence)
  }

  if (result.level === 'low' || result.dismissed) return

  warning.hidden = false
  actions.hidden = false

  const runAction = (id, action) => {
    document.getElementById(id).onclick = async () => {
      actionError.hidden = true
      try {
        const current = await chrome.tabs.get(tab.id)
        const latest = (await chrome.storage.session.get(String(tab.id)))[String(tab.id)]
        if (globalThis.scamGraphCheckTarget(current.url)?.url !== target.url || latest?.tabUrl !== target.url
          || latest?.status !== 'complete' || latest.dismissed || !['suspicious', 'dangerous'].includes(latest.level)) {
          throw new Error('The active assessment changed.')
        }
        await action(latest)
      } catch {
        actionError.textContent = 'The action could not be completed. Reopen ScamGraph and try again.'
        actionError.hidden = false
      }
    }
  }
  runAction('leave', async () => {
    await chrome.tabs.update(tab.id, { url: 'chrome://newtab/' })
    window.close()
  })
  runAction('continue', async (latest) => {
    await chrome.storage.session.set({ [String(tab.id)]: { ...latest, dismissed: true } })
    warning.hidden = true
    actions.hidden = true
    status.focus()
  })
}

function refresh() {
  void init().catch(() => {
    document.getElementById('warning').hidden = true
    document.getElementById('warning-actions').hidden = true
    document.getElementById('status').className = 'status'
    document.getElementById('status').textContent = 'Check unavailable'
    document.getElementById('details').textContent = 'The active tab could not be read; this website was not assessed.'
  })
}

chrome.storage.onChanged.addListener((_changes, area) => {
  if (area === 'session') refresh()
})
refresh()
