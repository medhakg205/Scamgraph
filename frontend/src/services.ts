import type { Campaign, GraphData, RiskLevel, ScamReport, SubmitReportInput } from './types'

const now = '2026-12-08T10:00:00Z'

export const demoReports: ScamReport[] = [
  {
    id: 'r1',
    category: 'internship',
    text: 'Your internship is confirmed. Pay a registration fee to demohr@upi.',
    indicators: { urls: ['https://apply.fake-intern.example'], phones: ['+910000000000'], emails: ['hr@fake-intern.example'], payment_ids: ['demohr@upi'] },
    risk: { score: 82, level: 'dangerous', reasons: ['Payment request for an interview or offer', 'Phone number appears in multiple reports'] },
    campaign_id: 'c1',
    created_at: now,
  },
  {
    id: 'r2',
    category: 'event',
    text: 'Reserve your event pass by sending the booking fee to demohr@upi.',
    indicators: { urls: ['https://tickets.fake-event.example'], phones: ['+910000000000'], emails: ['events@fake-event.example'], payment_ids: ['demohr@upi'] },
    risk: { score: 68, level: 'suspicious', reasons: ['Shared payment identifier', 'Urgent payment request'] },
    campaign_id: 'c1',
    created_at: '2026-12-08T09:20:00Z',
  },
  {
    id: 'r3',
    category: 'payment',
    text: 'Send a refundable verification payment to demohr@upi before noon.',
    indicators: { urls: [], phones: ['+910000000001'], emails: [], payment_ids: ['demohr@upi'] },
    risk: { score: 74, level: 'dangerous', reasons: ['Shared payment identifier', 'Short deadline pressure'] },
    campaign_id: 'c1',
    created_at: '2026-12-08T08:45:00Z',
  },
  {
    id: 'r4',
    category: 'phishing',
    text: 'This message requests account verification through an unfamiliar link.',
    indicators: { urls: ['https://verify.fake-account.example'], phones: [], emails: ['support@fake-account.example'], payment_ids: [] },
    risk: { score: 45, level: 'suspicious', reasons: ['Unverified account-verification link'] },
    campaign_id: null,
    created_at: '2026-12-07T16:30:00Z',
  },
]

export const demoCampaigns: Campaign[] = [
  {
    id: 'c1',
    name: 'Shared payment campaign',
    report_ids: ['r1', 'r2', 'r3'],
    shared_indicators: ['demohr@upi', '+910000000000'],
    reasons: ['Three reports share demohr@upi.', 'Two reports share the same phone number.'],
    categories: ['internship', 'event', 'payment'],
  },
]

export const demoGraph: GraphData = {
  nodes: [
    { id: 'r1', type: 'report', label: 'Internship report', risk: 'dangerous' },
    { id: 'r2', type: 'report', label: 'Event report', risk: 'suspicious' },
    { id: 'r3', type: 'report', label: 'Payment report', risk: 'dangerous' },
    { id: 'pay1', type: 'payment', label: 'demohr@upi', risk: 'dangerous' },
    { id: 'phone1', type: 'phone', label: '+910000000000', risk: 'dangerous' },
  ],
  edges: [
    { source: 'r1', target: 'pay1', reason: 'Both reports contain demohr@upi' },
    { source: 'r2', target: 'pay1', reason: 'Shared payment identifier' },
    { source: 'r3', target: 'pay1', reason: 'Shared payment identifier' },
    { source: 'r1', target: 'phone1', reason: 'Shared phone number' },
    { source: 'r2', target: 'phone1', reason: 'Shared phone number' },
  ],
  campaigns: demoCampaigns,
}

const mockReports = [...demoReports]
let nextMockReportId = mockReports.length + 1

export interface DataProvider {
  listReports(): Promise<ScamReport[]>
  getReport(id: string): Promise<ScamReport | undefined>
  submitReport(input: SubmitReportInput): Promise<ScamReport>
  listCampaigns(): Promise<Campaign[]>
  getGraph(): Promise<GraphData>
  checkUrl(url: string): Promise<{ level: RiskLevel; score: number; reasons: string[] }>
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') || 'http://localhost:8000'
const requestTimeoutMs = 10000

class ApiRequestError extends Error {
  readonly status: number

  constructor(status: number, statusText: string) {
    super(`ScamGraph API request failed (${status} ${statusText}).`)
    this.status = status
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function stringArray(value: unknown, field: string): string[] {
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
    throw new Error(`Invalid API response: "${field}" must be an array of strings.`)
  }
  return value
}

function parseReport(value: unknown): ScamReport {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.text !== 'string' || typeof value.category !== 'string' || !isRecord(value.indicators) || !isRecord(value.risk)) {
    throw new Error('Invalid API response: report is missing required fields.')
  }
  const categories: ScamReport['category'][] = ['internship', 'event', 'payment', 'phishing', 'other']
  const levels: RiskLevel[] = ['low', 'suspicious', 'dangerous']
  const risk = value.risk
  if (!categories.includes(value.category as ScamReport['category']) || typeof risk.score !== 'number' || !Number.isFinite(risk.score) || risk.score < 0 || risk.score > 100 || !levels.includes(risk.level as RiskLevel)) {
    throw new Error('Invalid API response: report category or risk fields are invalid.')
  }
  const indicators = value.indicators
  if (typeof value.created_at !== 'string' || !(typeof value.campaign_id === 'string' || value.campaign_id === null)) {
    throw new Error('Invalid API response: report date or campaign ID is invalid.')
  }
  return {
    id: value.id,
    category: value.category as ScamReport['category'],
    text: value.text,
    indicators: {
      urls: stringArray(indicators.urls, 'indicators.urls'),
      phones: stringArray(indicators.phones, 'indicators.phones'),
      emails: stringArray(indicators.emails, 'indicators.emails'),
      payment_ids: stringArray(indicators.payment_ids, 'indicators.payment_ids'),
    },
    risk: { score: risk.score, level: risk.level as RiskLevel, reasons: stringArray(risk.reasons, 'risk.reasons') },
    campaign_id: value.campaign_id,
    created_at: value.created_at,
  }
}

function parseCampaign(value: unknown): Campaign {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.name !== 'string') {
    throw new Error('Invalid API response: campaign is missing its ID or name.')
  }
  return {
    id: value.id,
    name: value.name,
    report_ids: stringArray(value.report_ids, 'campaign.report_ids'),
    shared_indicators: stringArray(value.shared_indicators, 'campaign.shared_indicators'),
    reasons: stringArray(value.reasons, 'campaign.reasons'),
    categories: stringArray(value.categories, 'campaign.categories'),
  }
}

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    signal: init?.signal ?? AbortSignal.timeout(requestTimeoutMs),
    headers: { Accept: 'application/json', ...init?.headers },
  })
  if (!response.ok) {
    throw new ApiRequestError(response.status, response.statusText)
  }
  try {
    return await response.json() as unknown
  } catch {
    throw new Error('ScamGraph API returned invalid JSON.')
  }
}

export const apiProvider: DataProvider = {
  async listReports() {
    const response = await request('/reports')
    if (!Array.isArray(response)) throw new Error('Invalid API response: GET /reports must return an array.')
    return response.map(parseReport)
  },
  async getReport(id) {
    try {
      const response = await request(`/reports/${encodeURIComponent(id)}`)
      if (response === null) return undefined
      return parseReport(response)
    } catch (reason) {
      if (reason instanceof ApiRequestError && reason.status === 404) return undefined
      throw reason
    }
  },
  async submitReport(input) {
    return parseReport(await request('/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }))
  },
  async listCampaigns() {
    const graph = await this.getGraph()
    return graph.campaigns
  },
  async getGraph() {
    const response = await request('/graph')
    if (!isRecord(response) || !Array.isArray(response.nodes) || !Array.isArray(response.edges) || !Array.isArray(response.campaigns)) {
      throw new Error('Invalid API response: GET /graph must include nodes, edges and campaigns arrays.')
    }
    const nodes = response.nodes.map((node): GraphData['nodes'][number] => {
      if (!isRecord(node) || typeof node.id !== 'string' || typeof node.label !== 'string' || !['report', 'phone', 'email', 'url', 'payment'].includes(String(node.type))) {
        throw new Error('Invalid API response: graph contains an invalid node.')
      }
      if (node.risk !== undefined && !['low', 'suspicious', 'dangerous'].includes(String(node.risk))) {
        throw new Error('Invalid API response: graph node risk level is invalid.')
      }
      return { id: node.id, label: node.label, type: node.type as GraphData['nodes'][number]['type'], ...(typeof node.risk === 'string' ? { risk: node.risk as RiskLevel } : {}) }
    })
    const edges = response.edges.map((edge): GraphData['edges'][number] => {
      if (!isRecord(edge) || typeof edge.source !== 'string' || typeof edge.target !== 'string' || typeof edge.reason !== 'string') {
        throw new Error('Invalid API response: graph contains an invalid edge.')
      }
      return { source: edge.source, target: edge.target, reason: edge.reason }
    })
    const nodeIds = new Set(nodes.map((node) => node.id))
    if (edges.some((edge) => !nodeIds.has(edge.source) || !nodeIds.has(edge.target))) {
      throw new Error('Invalid API response: graph edge references a missing node.')
    }
    return { nodes, edges, campaigns: response.campaigns.map(parseCampaign) }
  },
  async checkUrl(url) {
    const response = await request(`/check?url=${encodeURIComponent(url)}`)
    if (!isRecord(response) || typeof response.score !== 'number' || !Number.isFinite(response.score) || response.score < 0 || response.score > 100 || !['low', 'suspicious', 'dangerous'].includes(String(response.level))) {
      throw new Error('Invalid API response: GET /check returned an invalid risk result.')
    }
    return { level: response.level as RiskLevel, score: response.score, reasons: stringArray(response.reasons, 'reasons') }
  },
}

export const mockMode = import.meta.env.VITE_USE_MOCK_API !== 'false'
export const mockProvider: DataProvider = {
  async listReports() { return [...mockReports] },
  async getReport(id) { return mockReports.find((report) => report.id === id) },
  async submitReport(input) {
    const score = input.text.toLowerCase().includes('demohr@upi') ? 82 : 38
    const level: RiskLevel = score >= 70 ? 'dangerous' : score >= 40 ? 'suspicious' : 'low'
    const report: ScamReport = {
      id: `r${nextMockReportId++}`,
      category: input.category,
      text: input.text,
      indicators: {
        urls: input.url ? [input.url] : [],
        phones: [],
        emails: [],
        payment_ids: input.text.includes('demohr@upi') ? ['demohr@upi'] : [],
      },
      risk: { score, level, reasons: score > 70 ? ['Shared payment identifier pattern', 'Payment request language'] : ['No strong shared indicator detected in this mock submission'] },
      campaign_id: input.text.includes('demohr@upi') ? 'c1' : null,
      created_at: new Date().toISOString(),
    }
    mockReports.unshift(report)
    return report
  },
  async listCampaigns() { return demoCampaigns },
  async getGraph() { return demoGraph },
  async checkUrl(url) {
    const dangerous = url.includes('fake') || url.includes('demo')
    return dangerous
      ? { level: 'dangerous', score: 82, reasons: ['Controlled demo URL flag', 'Shared suspicious payment context'] }
      : { level: 'low', score: 18, reasons: ['No suspicious indicators found in mock mode'] }
  },
}

export const provider: DataProvider = mockMode ? mockProvider : apiProvider
