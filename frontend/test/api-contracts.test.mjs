import assert from 'node:assert/strict'
import test from 'node:test'
import { ApiError, apiProvider } from '../src/services.ts'

const categories = ['internship', 'phishing', 'rental', 'payment', 'event', 'other']

function makeReport(category, id = 'r1') {
  return {
    id,
    category,
    text: `Fictional ${category} report`,
    indicators: { urls: [], phones: [], emails: [], payment_ids: [] },
    risk: { score: 18, level: 'low', reasons: ['Fixture assessment'] },
    campaign_id: null,
    created_at: '2026-12-09T10:00:00Z',
  }
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function withFetch(handler, run) {
  const originalFetch = globalThis.fetch
  globalThis.fetch = handler
  try {
    return await run()
  } finally {
    globalThis.fetch = originalFetch
  }
}

test('accepts each of the six report categories without remapping', async () => {
  const submittedCategories = []
  await withFetch(async (input, init) => {
    const url = new URL(String(input))
    assert.equal(url.origin, 'http://localhost:8000')
    if (init?.method === 'POST') {
      const submitted = JSON.parse(init.body)
      submittedCategories.push(submitted.category)
      return jsonResponse(makeReport(submitted.category))
    }
    return jsonResponse(categories.map((category, index) => makeReport(category, `r${index + 1}`)))
  }, async () => {
    const reports = await apiProvider.listReports()
    assert.deepEqual(reports.map((report) => report.category), categories)
    for (const category of categories) {
      const report = await apiProvider.submitReport({ category, text: `Fixture ${category}` })
      assert.equal(report.category, category)
    }
    assert.deepEqual(submittedCategories, categories)
  })
})

test('parses the agreed campaign fields from GET /graph', async () => {
  const campaign = { id: 'c1', label: 'Fixture group', report_ids: ['r1', 'r2'], report_count: 2 }
  await withFetch(async () => jsonResponse({ nodes: [], edges: [], campaigns: [campaign] }), async () => {
    const graph = await apiProvider.getGraph()
    assert.deepEqual(graph.campaigns, [campaign])
  })
})

test('preserves report-to-report edges and isolated report nodes from large graphs', async () => {
  const nodes = Array.from({ length: 26 }, (_, index) => ({
    id: `r${index + 1}`,
    type: 'report',
    label: `Fictional report ${index + 1}`,
    risk: { score: 0, level: 'unknown', reasons: ['Risk scoring pending'] },
  }))
  const edges = Array.from({ length: 20 }, (_, index) => ({
    source: `r${index + 1}`,
    target: `r${index + 2}`,
    reason: 'Shared phone number fixture',
  }))
  for (const [source, target] of [[1, 3], [2, 4], [3, 5], [4, 6], [5, 7], [6, 8], [7, 9], [8, 10], [9, 11], [10, 12]]) {
    edges.push({ source: `r${source}`, target: `r${target}`, reason: 'Shared payment identifier fixture' })
  }
  await withFetch(async () => jsonResponse({ nodes, edges, campaigns: [] }), async () => {
    const graph = await apiProvider.getGraph()
    assert.equal(graph.nodes.length, 26)
    assert.equal(graph.edges.length, 30)
    assert.equal(graph.nodes.find((node) => node.id === 'r26').risk.level, 'unknown')
    assert.equal(graph.edges.some((edge) => edge.source === 'r1' && edge.target === 'r2'), true)
    const connectedIds = new Set(graph.edges.flatMap((edge) => [edge.source, edge.target]))
    assert.deepEqual(graph.nodes.filter((node) => !connectedIds.has(node.id)).map((node) => node.id), ['r22', 'r23', 'r24', 'r25', 'r26'])
  })
})

test('preserves known and unseen structural URL assessments and removes credentials and query data', async () => {
  const assessments = [
    { url: 'https://demo.example/login?returned=secret', known: true, score: 82, level: 'dangerous', reasons: ['Previously reported fixture'] },
    { url: 'https://new.example/path', known: false, score: 48, level: 'suspicious', reasons: ['Structural assessment fixture'] },
  ]
  const receivedTargets = []
  await withFetch(async (input) => {
    const requestUrl = new URL(String(input))
    receivedTargets.push(requestUrl.searchParams.get('url'))
    return jsonResponse(assessments[receivedTargets.length - 1])
  }, async () => {
    const known = await apiProvider.checkUrl('https://person:secret@demo.example/login?token=private#section')
    const unseen = await apiProvider.checkUrl('https://new.example/path?account=private')
    assert.equal(known.known, true)
    assert.equal(known.level, 'dangerous')
    assert.equal(known.url, 'https://demo.example/login')
    assert.equal(unseen.known, false)
    assert.equal(unseen.level, 'suspicious')
    assert.equal(receivedTargets[0], 'https://demo.example/login')
    assert.equal(receivedTargets[1], 'https://new.example/path')
  })
})

test('surfaces structured 404 and 422 API errors with status, code, and safe message', async () => {
  await withFetch(async (input) => {
    const path = new URL(String(input)).pathname
    return path === '/reports/r99'
      ? jsonResponse({ error: { code: 'not_found', message: 'Report r99 not found' } }, 404)
      : jsonResponse({ error: { code: 'invalid_input', message: '<invalid> category' } }, 422)
  }, async () => {
    await assert.rejects(apiProvider.getReport('r99'), (error) => {
      assert.ok(error instanceof ApiError)
      assert.equal(error.status, 404)
      assert.equal(error.code, 'not_found')
      assert.equal(error.message, 'Report r99 not found')
      return true
    })
    await assert.rejects(apiProvider.submitReport({ category: 'rental', text: 'Fixture report' }), (error) => {
      assert.ok(error instanceof ApiError)
      assert.equal(error.status, 422)
      assert.equal(error.code, 'invalid_input')
      assert.equal(error.message, '<invalid> category')
      return true
    })
  })
})

test('reports network failures and timeouts explicitly without mock fallback', async () => {
  await withFetch(async () => { throw new TypeError('fetch failed') }, async () => {
    await assert.rejects(apiProvider.listReports(), (error) => {
      assert.ok(error instanceof ApiError)
      assert.equal(error.code, 'network_error')
      return true
    })
  })
  await withFetch(async () => { throw new DOMException('Timed out', 'TimeoutError') }, async () => {
    await assert.rejects(apiProvider.listReports(), (error) => {
      assert.ok(error instanceof ApiError)
      assert.equal(error.code, 'timeout')
      return true
    })
  })
})

test('rejects malformed success and structured error responses', async () => {
  await withFetch(async () => new Response('{not json', { status: 200 }), async () => {
    await assert.rejects(apiProvider.listReports(), (error) => error.code === 'invalid_json')
  })
  await withFetch(async () => jsonResponse([{ ...makeReport('unsupported'), category: 'rental_advertisement' }]), async () => {
    await assert.rejects(apiProvider.listReports(), /Invalid API response: report category/)
  })
  await withFetch(async () => jsonResponse({
    url: 'https://unknown.example',
    known: 'false',
    score: 12,
    level: 'low',
    reasons: [],
  }), async () => {
    await assert.rejects(apiProvider.checkUrl('https://unknown.example'), (error) => error.message.includes('GET /check returned an invalid risk result'))
  })
  await withFetch(async () => jsonResponse({ error: { code: 4, message: null } }, 422), async () => {
    await assert.rejects(apiProvider.listReports(), (error) => {
      assert.ok(error instanceof ApiError)
      assert.equal(error.status, 422)
      assert.equal(error.code, 'http_422')
      return true
    })
  })
})

test('keeps optional campaign, category and edge weight metadata for the inspector', async () => {
  const graph = {
    nodes: [
      { id: 'r1', type: 'report', label: 'event ? r1', category: 'event', campaign_id: 'c1', risk: 'unknown' },
      { id: 'r2', type: 'report', label: 'r2' },
    ],
    edges: [{ source: 'r1', target: 'r2', reason: 'Shared phone number: fictional', weight: 1 }],
    campaigns: [],
  }
  await withFetch(async () => jsonResponse(graph), async () => {
    assert.deepEqual(await apiProvider.getGraph(), graph)
  })
})

test('rejects a malformed graph or a connection to a missing report', async () => {
  await withFetch(async () => jsonResponse({ nodes: [], edges: [] }), async () => {
    await assert.rejects(apiProvider.getGraph(), /must include nodes, edges and campaigns/)
  })
  await withFetch(async () => jsonResponse({
    nodes: [], edges: [{ source: 'r1', target: 'r2', reason: 'Missing endpoints' }], campaigns: [],
  }), async () => {
    await assert.rejects(apiProvider.getGraph(), /references a missing node/)
  })
})
