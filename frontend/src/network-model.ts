import type { Campaign, GraphData, GraphEdge, GraphNode, GraphRiskAssessment, GraphRiskLevel } from './types'

const palette = ['#11665e', '#594485', '#944a20', '#245b83', '#8f3d62', '#526326']
const neutral = '#586779'
const compareIds = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true })

export const nodeKey = (id: string) => 'node:' + id

function campaignColour(index: number) {
  return palette[index] ?? 'hsl(' + Math.round(index * 137.508) % 360 + ', 52%, 33%)'
}

export function evidenceParts(reason: string) {
  return reason.split(/;\s+|\.\s+(?=(?:Shared |Supporting wording |Similar wording ))/i)
    .filter(part => part.trim())
    .map(text => ({
      text,
      kind: /^(?:supporting wording|similar wording)/i.test(text) ? 'Wording support'
        : /^shared (?:phone number|payment (?:identifier|id)|email address|full URL|website)\b/i.test(text)
          ? 'Exact shared evidence' : 'Evidence',
    }))
}

export function riskDetails(risk: GraphNode['risk']): { level: GraphRiskLevel; score?: number; reasons: string[] } {
  const assessment = risk && typeof risk === 'object' ? risk as GraphRiskAssessment : undefined
  const level = assessment?.level ?? (typeof risk === 'string' ? risk : 'unknown')
  return { level, score: level === 'unknown' ? undefined : assessment?.score, reasons: assessment?.reasons ?? [] }
}

interface PositionedReport {
  key: string
  node: GraphNode
  campaign?: Campaign
  isolated: boolean
  groupKey: string
  color: string
  position: { x: number; y: number }
}

interface PositionedEdge {
  key: string
  edge: GraphEdge
  source: string
  target: string
}

interface GraphGroup {
  key: string
  title: string
  color: string
  nodes: GraphNode[]
}

export function prepareNetwork(graph: GraphData) {
  const byId = new Map(graph.nodes.map(node => [node.id, node]))
  const campaignByReport = new Map<string, Campaign>()
  const campaigns = [...graph.campaigns].sort((a, b) => compareIds(a.id, b.id))
  const groups = new Map<string, GraphGroup>()
  const peers = new Map(graph.nodes.map(node => [node.id, new Set<string>()]))
  const occurrences = new Map<string, number>()
  const edges: PositionedEdge[] = []
  for (const edge of graph.edges) {
    if (!byId.has(edge.source) || !byId.has(edge.target) || edge.source === edge.target) continue
    peers.get(edge.source)?.add(edge.target)
    peers.get(edge.target)?.add(edge.source)
    const pair = JSON.stringify([edge.source, edge.target].sort())
    const rank = occurrences.get(pair) ?? 0
    occurrences.set(pair, rank + 1)
    edges.push({ key: 'edge:' + pair + ':' + rank, source: nodeKey(edge.source), target: nodeKey(edge.target), edge })
  }
  for (const [index, campaign] of campaigns.entries()) {
    const key = 'campaign:' + campaign.id
    groups.set(key, { key, title: campaign.id.toUpperCase() + ' · ' + campaign.report_count + ' reports', color: campaignColour(index), nodes: [] })
    for (const id of campaign.report_ids) {
      if (byId.has(id) && !campaignByReport.has(id)) campaignByReport.set(id, campaign)
    }
  }
  groups.set('unassigned', { key: 'unassigned', title: 'Unassigned evidence', color: neutral, nodes: [] })
  groups.set('isolates', { key: 'isolates', title: 'Isolated reports', color: neutral, nodes: [] })
  for (const node of [...graph.nodes].sort((a, b) => compareIds(a.id, b.id))) {
    const campaign = campaignByReport.get(node.id)
    const key = campaign ? 'campaign:' + campaign.id : peers.get(node.id)?.size ? 'unassigned' : 'isolates'
    groups.get(key)?.nodes.push(node)
  }

  const activeGroups = [...groups.values()].filter(group => group.nodes.length)
  const widths = activeGroups.map(group => {
    const count = group.nodes.length
    const grid = group.key === 'isolates' || count > 20
    const content = grid ? Math.ceil(Math.sqrt(count)) * 62 : count < 3 ? count * 62 : 2 * Math.max(44, count * 10)
    return Math.max(156, content + 72)
  })
  const rowWidth = Math.max(460, Math.max(...widths, 0), Math.sqrt(widths.reduce((sum, width) => sum + width * width, 0)) * 1.45)
  const nodes: PositionedReport[] = []
  let x = 0
  let y = 0
  let rowHeight = 0
  activeGroups.forEach((group, groupIndex) => {
    const size = group.nodes.length
    const width = widths[groupIndex]
    if (x && x + width > rowWidth) { x = 0; y += rowHeight + 80; rowHeight = 0 }
    const grid = group.key === 'isolates' || size > 20
    const columns = grid ? Math.ceil(Math.sqrt(size)) : size
    const radius = Math.max(44, size * 10)
    const height = grid ? Math.ceil(size / columns) * 62 + 48 : size < 3 ? 110 : 2 * radius + 72
    // Start at a low-degree node so paths follow the ring without doubling back.
    const remaining = new Map(group.nodes.map(node => [node.id, node]))
    const ordered: GraphNode[] = []
    const seeds = [...group.nodes].sort((a, b) => (peers.get(a.id)?.size ?? 0) - (peers.get(b.id)?.size ?? 0))
    for (const seed of seeds) {
      if (!remaining.delete(seed.id)) continue
      const queue = [seed]
      for (let i = 0; i < queue.length; i++) {
        const node = queue[i]
        ordered.push(node)
        for (const peer of peers.get(node.id) ?? []) {
          const next = remaining.get(peer)
          if (next) { remaining.delete(peer); queue.push(next) }
        }
      }
    }

    ordered.forEach((node, index) => {
      const angle = index * 2 * Math.PI / size - Math.PI / 2
      const position = grid || size < 3
        ? { x: x + 44 + (index % columns) * 62, y: y + 51 + Math.floor(index / columns) * 62 }
        : { x: x + width / 2 + Math.cos(angle) * radius, y: y + height / 2 + Math.sin(angle) * radius }
      nodes.push({
        node, key: nodeKey(node.id), position, groupKey: group.key, color: group.color,
        campaign: campaignByReport.get(node.id), isolated: !peers.get(node.id)?.size,
      })
    })
    x += width + 60
    rowHeight = Math.max(rowHeight, height)
  })

  return {
    nodes, edges, groups: activeGroups, campaignByReport,
    campaigns: campaigns.map((campaign, index) => ({ campaign, color: campaignColour(index) })),
    isolates: nodes.filter(node => node.isolated).length,
    nodesByKey: new Map(nodes.map(node => [node.key, node])),
    edgesByKey: new Map(edges.map(edge => [edge.key, edge])),
  }
}

export type NetworkModel = ReturnType<typeof prepareNetwork>

export function filterNetwork(model: NetworkModel, filter: string) {
  const paymentNodes = new Set(model.nodes.filter(n => n.node.type === 'payment').map(n => n.key))
  if (filter === 'payment') {
    for (const edge of model.edges) {
      const a = model.nodesByKey.get(edge.source)
      const b = model.nodesByKey.get(edge.target)
      if (/payment identifier|shared payment id\b/i.test(edge.edge.reason) || a?.node.type === 'payment' || b?.node.type === 'payment') {
        paymentNodes.add(edge.source)
        paymentNodes.add(edge.target)
      }
    }
  }
  const relatedEvidence = new Set<string>()
  if (filter.startsWith('campaign:')) {
    for (const edge of model.edges) {
      const a = model.nodesByKey.get(edge.source)
      const b = model.nodesByKey.get(edge.target)
      if (a && b && a.groupKey === filter && b.node.type !== 'report') relatedEvidence.add(b.key)
      if (a && b && b.groupKey === filter && a.node.type !== 'report') relatedEvidence.add(a.key)
    }
  }
  const nodes = model.nodes.filter(node =>
    filter === 'all' || (filter === 'payment' && paymentNodes.has(node.key))
    || (filter === 'isolates' && node.isolated) || node.groupKey === filter || relatedEvidence.has(node.key))
  const keys = new Set(nodes.map(node => node.key))
  const edges = model.edges.filter(edge => keys.has(edge.source) && keys.has(edge.target))
  return { nodes, edges, keys: new Set([...keys, ...edges.map(edge => edge.key)]), groups: new Set(nodes.map(node => node.groupKey)) }
}
