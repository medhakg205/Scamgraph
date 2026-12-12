import assert from 'node:assert/strict'
import { test } from 'node:test'
import { evidenceParts, filterNetwork, nodeKey, prepareNetwork, riskDetails } from '../src/network-model.ts'

const graph = {
  nodes: [
    { id: 'r10', type: 'report', label: 'Long report', risk: { level: 'unknown', score: 0, reasons: ['Pending'] } },
    { id: 'r2', type: 'report', label: 'A report' },
    { id: 'r3', type: 'report', label: 'Other report' },
    { id: 'r4', type: 'report', label: 'Fourth report' },
    { id: 'isolate', type: 'report', label: 'Isolate' },
    { id: 'payment', type: 'payment', label: 'Payment evidence' },
  ],
  campaigns: [
    { id: 'c1', label: 'First group', report_ids: ['r10', 'r2'], report_count: 2 },
    { id: 'c2', label: 'Second group', report_ids: ['r3', 'r4'], report_count: 2 },
  ],
  edges: [
    { source: 'r10', target: 'r2', reason: 'Shared phone number: fictional' },
    { source: 'r3', target: 'r4', reason: 'Shared phone number: fictional' },
    { source: 'r2', target: 'payment', reason: 'Shared payment identifier: fictional' },
  ],
}

test('groups places and filters reports by server campaign membership and actual degree', () => {
  const model = prepareNetwork(graph)
  assert.equal(model.isolates, 1)
  assert.notEqual(model.nodesByKey.get(nodeKey('r2')).color, model.nodesByKey.get(nodeKey('r4')).color)
  assert.equal(model.nodesByKey.get(nodeKey('r2')).campaign.id, 'c1')
  assert.equal(model.nodesByKey.get(nodeKey('r4')).campaign.id, 'c2')
  assert.equal(model.nodesByKey.get(nodeKey('isolate')).groupKey, 'isolates')
  const campaign = filterNetwork(model, 'campaign:c1')
  assert.deepEqual(new Set(campaign.nodes.map(n => n.node.id)), new Set(['r2', 'r10', 'payment']))
  assert.equal(campaign.edges.length, 2)
  assert.equal(filterNetwork(model, 'payment').edges.length, 1)
  assert.equal(filterNetwork(model, 'isolates').nodes[0].node.id, 'isolate')
  assert.equal(new Set(model.nodes.map(n => JSON.stringify(n.position))).size, model.nodes.length)
})

test('edge identity distinguishes matching reason text and survives filtering', () => {
  const model = prepareNetwork(graph)
  assert.equal(model.edges[0].edge.reason, model.edges[1].edge.reason)
  assert.notEqual(model.edges[0].key, model.edges[1].key)
  assert.equal(filterNetwork(model, 'campaign:c2').edges[0].key, model.edges[1].key)
})

test('preserves separate wording, exact and unclassified evidence', () => {
  assert.deepEqual(evidenceParts('Shared full URL: https://form.example/demo; Supporting wording similarity (score 0.91); Imported data'),
    [
      { text: 'Shared full URL: https://form.example/demo', kind: 'Exact shared evidence' },
      { text: 'Supporting wording similarity (score 0.91)', kind: 'Wording support' },
      { text: 'Imported data', kind: 'Evidence' },
    ])
  assert.equal(evidenceParts('Shared phone number 123. Similar wording (91%).')[1].kind, 'Wording support')
})

test('empty and single-report graphs and unassessed scores renderable without metadata', () => {
  assert.equal(prepareNetwork({ nodes: [], edges: [], campaigns: [] }).nodes.length, 0)
  const model = prepareNetwork({ nodes: [graph.nodes[0]], edges: [], campaigns: [] })
  assert.equal(model.isolates, 1)
  assert.equal(filterNetwork(model, 'payment').nodes.length, 0)
  assert.deepEqual(riskDetails(model.nodes[0].node.risk), { level: 'unknown', score: undefined, reasons: ['Pending'] })
  assert.equal(riskDetails(null).level, 'unknown')
  assert.equal(riskDetails({ level: 'low', score: 0, reasons: [] }).score, 0)
})
