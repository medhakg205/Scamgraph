import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { setImmediate } from 'node:timers/promises'
import test from 'node:test'
import { createContext, runInContext } from 'node:vm'

const source = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')

test('a superseded check cannot overwrite a newer result for the same URL', async () => {
  const requests = []
  const storage = {}
  let badge = ''
  let current
  let onUpdated
  let holdStorage = false
  let releaseStorage
  const chrome = {
    tabs: {
      get: async () => ({ url: current }),
      onUpdated: { addListener: handler => { onUpdated = handler } },
      onRemoved: { addListener: () => {} },
    },
    storage: { session: {
      set: async entries => {
        Object.assign(storage, entries)
        if (holdStorage) await new Promise(resolve => { releaseStorage = resolve })
      },
      remove: async key => { delete storage[key] },
    } },
    action: {
      setBadgeText: async ({ text }) => { badge = text },
      setBadgeBackgroundColor: async () => {},
    },
  }
  const sandbox = createContext({
    URL, AbortController, AbortSignal, chrome, console,
    importScripts: file => runInContext(source(file), sandbox),
    fetch: (url, { signal }) => new Promise(resolve => requests.push({ url, signal, resolve })),
  })
  runInContext(source('background.js'), sandbox)
  async function navigate(url, status) {
    current = url
    onUpdated(1, { status }, { url })
    await setImmediate()
  }
  const raw = 'http://fictional:private@127.0.0.1:4174/same?token=fictional#part'
  const safe = 'http://127.0.0.1:4174/same'
  await navigate(raw, 'complete')
  await navigate('http://127.0.0.1:4174/other', 'loading')
  await navigate(raw, 'complete')

  assert.equal(requests.length, 2)
  for (const request of requests) {
    assert.equal(new URL(request.url).searchParams.get('url'), safe)
  }
  const outcome = (score, level) => ({
    ok: true, json: async () => ({ url: safe, known: true, score, level, reasons: ['Fictional test'] }),
  })
  requests[1].resolve(outcome(12, 'low'))
  await setImmediate()
  requests[0].resolve(outcome(82, 'dangerous'))
  await setImmediate()
  assert.equal(storage['1'].score, 12)
  assert.equal(badge, '')
  assert.equal(requests[0].signal.aborted, true)

  await navigate(raw, 'complete')
  holdStorage = true
  requests[2].resolve(outcome(82, 'dangerous'))
  await setImmediate()
  assert.equal(storage['1'].score, 82)
  await navigate('https://out-of-scope.example/', 'loading')
  releaseStorage()
  await setImmediate()
  assert.equal(storage['1'], undefined)
  assert.equal(badge, '', 'an assessment finishing after navigation must not restore the badge')
})
