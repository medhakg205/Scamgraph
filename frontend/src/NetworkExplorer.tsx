import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import cytoscape, { type Core, type ElementDefinition, type StylesheetJson } from 'cytoscape'
import { mockMode, provider } from './services'
import type { Campaign, GraphData, ScamReport } from './types'
import { evidenceParts, filterNetwork, prepareNetwork, riskDetails, type NetworkModel } from './network-model'
import './network-explorer.css'

const styles: StylesheetJson = [
  { selector: '.report-node', style: {
    label: 'data(label)', 'background-color': 'data(color)', color: '#fff',
    width: 36, height: 36, 'font-size': 11, 'font-weight': 700,
    'text-halign': 'center', 'text-valign': 'center', 'border-width': 1, 'border-color': '#fff',
  } },
  { selector: '.campaign-group', style: {
    label: 'data(title)', color: 'data(color)', 'background-color': 'data(color)',
    'background-opacity': 0.08, 'border-color': 'data(color)', 'border-opacity': 0.55,
    'border-width': 1, shape: 'round-rectangle', padding: '17px',
    'font-size': 12, 'font-weight': 700, 'text-valign': 'top', 'text-margin-y': -7, events: 'no',
  } },
  { selector: 'edge', style: { width: 2, 'line-color': '#698b9b', 'curve-style': 'bezier' } },
  { selector: '.dimmed', style: { opacity: 0.18 } },
  { selector: '.report-node.focused', style: { 'border-width': 4, 'border-color': '#071e2a' } },
  { selector: 'edge.focused', style: { width: 5, 'line-color': '#075575' } },
]

type LoadState = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; data: GraphData }

function message(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function CampaignLink({ campaign }: { campaign?: Campaign }) {
  return campaign
    ? <Link to={'/workspace/campaigns/' + encodeURIComponent(campaign.id)}>View {campaign.label}</Link>
    : <p>Outside suspected campaigns</p>
}

function ReportInspector({ selection }: { selection: NetworkModel['nodes'][number] }) {
  const { node, campaign } = selection
  const [detail, setDetail] = useState<{ report?: ScamReport; error?: string }>({})
  useEffect(() => {
    if (node.type !== 'report') return
    let active = true
    provider.getReport(node.id).then(report => {
      if (active) setDetail(report ? { report } : { error: 'Report details unavailable.' })
    }).catch((error: unknown) => {
      if (active) setDetail({ error: message(error) })
    })
    return () => { active = false }
  }, [node.id, node.type])

  const report = detail.report
  const risk = riskDetails(report?.risk ?? node.risk)
  const category = report?.category ?? node.category
  return <>
    <h2>Report {node.id}</h2>
    <p>{report?.text ?? node.label}</p>
    {category && <p><b>Category</b> {category}</p>}
    <p><b>Risk</b> <span className={'risk-badge ' + risk.level}>{risk.level === 'unknown' ? 'Unassessed' : risk.level}</span>
      {risk.score !== undefined && <span> {risk.score} / 100</span>}</p>
    {risk.reasons.length > 0 && <ul>{risk.reasons.map((reason, index) => <li key={index}>{reason}</li>)}</ul>}
    {report && <dl className="network-indicators">{Object.entries(report.indicators).map(([kind, values]) =>
      <div key={kind}><dt>{kind.replaceAll('_', ' ')}</dt>
        <dd>{values.length ? values.map((value: string) => <code key={value}>{value}</code>) : 'None detected'}</dd></div>)}</dl>}
    {node.type === 'report' && !report && <p role="status">
      {detail.error ? 'Report details unavailable. ' + detail.error : 'Loading report details…'}
    </p>}
    <CampaignLink campaign={campaign} />
  </>
}

function EdgeInspector({ selection, model }: { selection: NetworkModel['edges'][number]; model: NetworkModel }) {
  const { edge } = selection
  const sourceCampaign = model.campaignByReport.get(edge.source)
  const targetCampaign = model.campaignByReport.get(edge.target)
  return <>
    <h2>{edge.source} ↔ {edge.target}</h2>
    <p><b>Source</b> {edge.source} <b>Target</b> {edge.target}</p>
    <h3>Connection evidence</h3>
    <ul>{evidenceParts(edge.reason).map(({ kind, text }, index) =>
      <li key={index}><b>{kind}</b><br />{text}</li>)}</ul>
    <CampaignLink campaign={sourceCampaign?.id === targetCampaign?.id ? sourceCampaign : undefined} />
  </>
}

function elementsFor(model: NetworkModel): ElementDefinition[] {
  return [
    ...model.groups.map(group => ({
      group: 'nodes' as const, classes: 'campaign-group', grabbable: false, selectable: false,
      data: { id: group.key, title: group.title, color: group.color },
    })),
    ...model.nodes.map(node => ({
      group: 'nodes' as const, classes: 'report-node', position: { ...node.position },
      data: { id: node.key, parent: node.groupKey, label: node.node.id, color: node.color },
    })),
    ...model.edges.map(edge => ({
      group: 'edges' as const, data: { id: edge.key, source: edge.source, target: edge.target },
    })),
  ]
}

function fit(cy: Core, padding = 35) {
  const visible = cy.elements(':visible')
  if (visible.length) cy.fit(visible, padding)
}

function NetworkView({ model }: { model: NetworkModel }) {
  const container = useRef<HTMLDivElement>(null)
  const graph = useRef<Core | null>(null)
  const [filter, setFilter] = useState('all')
  const [item, setItem] = useState('')
  const visible = useMemo(() => filterNetwork(model, filter), [model, filter])
  const selected = visible.keys.has(item) ? item : ''
  const report = model.nodesByKey.get(selected)
  const edge = model.edgesByKey.get(selected)

  useEffect(() => {
    if (!container.current || !model.nodes.length) return
    const cy = cytoscape({
      container: container.current, elements: elementsFor(model), style: styles,
      layout: { name: 'preset', fit: false }, minZoom: 0.04, maxZoom: 3,
      boxSelectionEnabled: false, autounselectify: true,
    })
    graph.current = cy
    cy.on('tap', '.report-node, edge', event => setItem(event.target.id()))
    cy.on('tap', event => { if (event.target === cy) setItem('') })
    const resize = new ResizeObserver(() => {
      cy.resize()
      fit(cy)
    })
    resize.observe(container.current)
    return () => {
      resize.disconnect()
      cy.destroy()
      graph.current = null
    }
  }, [model])

  useEffect(() => {
    const cy = graph.current
    if (!cy) return
    const shown = cy.elements().filter(element => visible.keys.has(element.id()) || visible.groups.has(element.id()))
    cy.batch(() => {
      cy.elements().difference(shown).style('display', 'none')
      shown.style('display', 'element')
    })
    fit(cy)
  }, [visible])

  useEffect(() => {
    const cy = graph.current
    if (!cy) return
    const items = cy.elements('.report-node, edge').filter(element => visible.keys.has(element.id()))
    const chosen = cy.elements().filter(element => element.id() === selected)
    cy.batch(() => {
      cy.elements('.dimmed').removeClass('dimmed')
      cy.elements('.focused').removeClass('focused')
      if (!chosen.length) return
      const near = chosen.nodes().length
        ? chosen.union(chosen.nodes().neighborhood().filter(element => visible.keys.has(element.id())))
        : chosen.union(chosen.edges().connectedNodes())
      items.difference(near).addClass('dimmed')
      near.addClass('focused')
    })
  }, [selected, visible])

  function changeFilter(value: string) {
    setFilter(value)
    setItem('')
  }

  function zoom(factor: number) {
    const cy = graph.current
    if (cy) cy.zoom({ level: cy.zoom() * factor, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } })
  }

  function reset() {
    setFilter('all')
    setItem('')
    const cy = graph.current
    if (!cy) return
    cy.batch(() => {
      for (const node of model.nodes) cy.getElementById(node.key).position({ ...node.position })
    })
    if (filter === 'all') fit(cy)
  }

  return <>
    <div className="network-toolbar network-graph-toolbar">
      <label>Filter <select aria-label="Filter graph" value={filter} onChange={event => changeFilter(event.target.value)}>
        <option value="all">All evidence</option>
        <option value="payment">Payment IDs</option>
        <option value="isolates">Isolated reports</option>
        {model.campaigns.map(({ campaign }) => <option key={campaign.id} value={'campaign:' + campaign.id}>{campaign.label}</option>)}
      </select></label>
      <label>Inspect <select aria-label="Inspect graph item" value={selected} onChange={event => setItem(event.target.value)}>
        <option value="">Choose a report or connection</option>
        <optgroup label="Reports">{visible.nodes.map(node => <option key={node.key} value={node.key}>{node.node.id}</option>)}</optgroup>
        <optgroup label="Connections">{visible.edges.map(({ key, edge }) =>
          <option key={key} value={key}>{edge.source} ↔ {edge.target}</option>)}</optgroup>
      </select></label>
      <div className="network-viewport-controls" aria-label="Viewport controls">
        <button type="button" aria-label="Zoom in" onClick={() => zoom(1.25)}>+</button>
        <button type="button" aria-label="Zoom out" onClick={() => zoom(0.8)}>−</button>
        <button type="button" onClick={() => graph.current && fit(graph.current)}>Fit graph</button>
        <button type="button" onClick={reset}>Reset view</button>
      </div>
    </div>
    <p className="network-totals" role="status">
      {visible.nodes.length} of {model.nodes.length} nodes · {visible.edges.length} of {model.edges.length} connections
      {' · '}{model.campaigns.length} suspected campaigns · {model.isolates} isolated
    </p>
    <div className="network-layout network-explorer-layout">
      <section className="graph-canvas network-graph-panel" aria-label="Report graph">
        <div className="network-graph-stage">
          <div className="network-graph-host" ref={container} role="img" aria-label="ScamGraph evidence network"
            aria-describedby="network-graph-help" />
          {!visible.nodes.length && <p className="graph-message" role="status">No graph evidence matches this filter.</p>}
        </div>
        <ul className="network-campaign-legend" aria-label="Campaign legend">
          {model.campaigns.map(({ campaign, color }) => <li key={campaign.id}>
            <i style={{ backgroundColor: color }} aria-hidden="true" />
            <span>{campaign.label.replace(/\s*\(\d+ reports?\)\s*$/, '')}</span> <b>{campaign.report_count}</b>
          </li>)}
          <li><i className="network-neutral-dot" aria-hidden="true" />Isolated reports <b>{model.isolates}</b></li>
        </ul>
        <p id="network-graph-help">Colours show campaign membership. Risk appears in the inspector. Drag a node to move it, drag the background to pan, or use Inspect to select by keyboard.</p>
      </section>
      <aside className="inspector network-inspector" aria-label="Evidence inspector" aria-live="polite">
        <span>EVIDENCE INSPECTOR</span>
        {report ? <ReportInspector key={report.key} selection={report} />
          : edge ? <EdgeInspector selection={edge} model={model} />
            : <p>Select a report or connection to inspect its evidence.</p>}
      </aside>
    </div>
  </>
}

export default function NetworkExplorer() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' })
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    provider.getGraph().then(data => {
      if (active) setState({ kind: 'ready', data })
    }).catch((error: unknown) => {
      if (active) setState({ kind: 'error', message: message(error) })
    })
    return () => { active = false }
  }, [revision])
  const data = state.kind === 'ready' ? state.data : undefined
  const model = useMemo(() => data ? prepareNetwork(data) : undefined, [data])
  function refresh() {
    setState({ kind: 'loading' })
    setRevision(value => value + 1)
  }

  return <>
    <header className="page-header">
      <div><span>INVESTIGATION WORKSPACE</span><h1>Evidence network.</h1></div>
      <p>{mockMode ? 'Illustrative mock graph.' : 'Backend-provided graph evidence.'}</p>
    </header>
    <div className="network-toolbar"><button type="button" onClick={refresh} disabled={state.kind === 'loading'}>Refresh graph</button></div>
    {state.kind === 'loading' && <p className="graph-message" role="status">Loading graph evidence…</p>}
    {state.kind === 'error' && <p className="form-error" role="alert">Could not load graph: {state.message}</p>}
    {model && (model.nodes.length ? <NetworkView model={model} /> : <p className="graph-message" role="status">No graph evidence is available.</p>)}
  </>
}
