import type { Campaign, CheckResult, GraphData, GraphRiskLevel, ReportCategory, RiskLevel, ScamReport, SubmitReportInput } from './types'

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
  {
    id: 'r5',
    category: 'rental',
    text: 'A fictional rental listing asks for a deposit before a viewing.',
    indicators: { urls: ['https://homes.fake-rental.example/listing'], phones: [], emails: [], payment_ids: [] },
    risk: { score: 48, level: 'suspicious', reasons: ['Fictional listing requests payment before a viewing'] },
    campaign_id: null,
    created_at: '2026-12-07T15:10:00Z',
  },
]

export const demoCampaigns: Campaign[] = [
  {
    id: 'c1',
    label: 'Shared payment campaign',
    report_ids: ['r1', 'r2', 'r3'],
    report_count: 3,
  },
]

export const demoGraph: GraphData = {
  nodes: [
    { id: 'r1', type: 'report', label: 'Internship report', risk: 'dangerous' },
    { id: 'r2', type: 'report', label: 'Event report', risk: 'suspicious' },
    { id: 'r3', type: 'report', label: 'Payment report', risk: 'dangerous' },
    { id: 'pay1', type: 'payment', label: 'demohr@upi', risk: 'dangerous' },
    { id: 'phone1', type: 'phone', label: '+910000000000', risk: 'dangerous' },
    { id: 'r4', type: 'report', label: 'Phishing report', risk: 'suspicious' },
    { id: 'r5', type: 'report', label: 'Rental report', risk: 'suspicious' },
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
  checkUrl(url: string): Promise<CheckResult>
}

const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL?.replace(/\/+$/, '') || 'http://localhost:8000'
const requestTimeoutMs = 10000
const reportCategories = new Set<ReportCategory>(['internship', 'phishing', 'rental', 'payment', 'event', 'other'])
const riskLevels = new Set<RiskLevel>(['low', 'suspicious', 'dangerous'])
const graphRiskLevels = new Set<GraphRiskLevel>(['low', 'suspicious', 'dangerous', 'unknown'])

export class ApiError extends Error {
  readonly status: number | null
  readonly code: string

  constructor(status: number | null, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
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

function isReportCategory(value: unknown): value is ReportCategory {
  return typeof value === 'string' && reportCategories.has(value as ReportCategory)
}

function isRiskLevel(value: unknown): value is RiskLevel {
  return typeof value === 'string' && riskLevels.has(value as RiskLevel)
}

function safeErrorMessage(value: string): string {
  return [...value].filter((character) => {
    const code = character.charCodeAt(0)
    return code > 31 && code !== 127
  }).join('').trim().slice(0, 500)
}

function sanitizeCheckUrl(value: string): string {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error('URL checks require an absolute HTTP or HTTPS URL.')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('URL checks support HTTP and HTTPS URLs only.')
  }
  url.username = ''
  url.password = ''
  url.search = ''
  url.hash = ''
  return `${url.origin}${url.pathname}`
}

function parseReport(value: unknown): ScamReport {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.text !== 'string' || typeof value.category !== 'string' || !isRecord(value.indicators) || !isRecord(value.risk)) {
    throw new Error('Invalid API response: report is missing required fields.')
  }
  const risk = value.risk
  if (!isReportCategory(value.category) || typeof risk.score !== 'number' || !Number.isFinite(risk.score) || risk.score < 0 || risk.score > 100 || !isRiskLevel(risk.level)) {
    throw new Error('Invalid API response: report category or risk fields are invalid.')
  }
  const indicators = value.indicators
  if (typeof value.created_at !== 'string' || !(typeof value.campaign_id === 'string' || value.campaign_id === null)) {
    throw new Error('Invalid API response: report date or campaign ID is invalid.')
  }
  return {
    id: value.id,
    category: value.category,
    text: value.text,
    indicators: {
      urls: stringArray(indicators.urls, 'indicators.urls'),
      phones: stringArray(indicators.phones, 'indicators.phones'),
      emails: stringArray(indicators.emails, 'indicators.emails'),
      payment_ids: stringArray(indicators.payment_ids, 'indicators.payment_ids'),
    },
    risk: { score: risk.score, level: risk.level, reasons: stringArray(risk.reasons, 'risk.reasons') },
    campaign_id: value.campaign_id,
    created_at: value.created_at,
  }
}

function parseCampaign(value: unknown): Campaign {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.label !== 'string'
      || typeof value.report_count !== 'number' || !Number.isInteger(value.report_count) || value.report_count < 0) {
    throw new Error('Invalid API response: campaign ID, label or report_count is invalid.')
  }
  return {
    id: value.id,
    label: value.label,
    report_ids: stringArray(value.report_ids, 'campaign.report_ids'),
    report_count: value.report_count,
  }
}

async function request(path: string, init?: RequestInit): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      signal: init?.signal ?? AbortSignal.timeout(requestTimeoutMs),
      headers: { Accept: 'application/json', ...init?.headers },
    })
  } catch (reason: unknown) {
    const timedOut = isRecord(reason) && reason.name === 'TimeoutError'
    throw new ApiError(null, timedOut ? 'timeout' : 'network_error', timedOut
      ? 'The ScamGraph API request timed out.'
      : 'Could not connect to the ScamGraph API.')
  }
  if (!response.ok) {
    let body: unknown
    try {
      body = await response.json() as unknown
    } catch {
      body = null
    }
    if (isRecord(body) && isRecord(body.error)
        && typeof body.error.code === 'string' && typeof body.error.message === 'string') {
      const code = /^[a-z0-9][a-z0-9_.-]{0,63}$/i.test(body.error.code) ? body.error.code : `http_${response.status}`
      const message = safeErrorMessage(body.error.message)
      throw new ApiError(response.status, code, message || `ScamGraph API request failed (${response.status}).`)
    }
    throw new ApiError(response.status, `http_${response.status}`, `ScamGraph API request failed (${response.status}).`)
  }
  try {
    return await response.json() as unknown
  } catch {
    throw new ApiError(null, 'invalid_json', 'ScamGraph API returned invalid JSON.')
  }
}

export const apiProvider: DataProvider = {
  async listReports() {
    const response = await request('/reports')
    if (!Array.isArray(response)) throw new Error('Invalid API response: GET /reports must return an array.')
    return response.map(parseReport)
  },
  async getReport(id) {
    return parseReport(await request(`/reports/${encodeURIComponent(id)}`))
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
      if (!isRecord(node) || typeof node.id !== 'string' || typeof node.type !== 'string' || !node.type.trim() || typeof node.label !== 'string') {
        throw new Error('Invalid API response: graph contains an invalid node.')
      }
      let risk: GraphData['nodes'][number]['risk']
      if (node.risk === null) {
        risk = null
      } else if (node.risk !== undefined && typeof node.risk === 'string' && graphRiskLevels.has(node.risk as GraphRiskLevel)) {
        risk = node.risk as GraphRiskLevel
      } else if (isRecord(node.risk)) {
        const level = node.risk.level
        if (typeof node.risk.score !== 'number' || !Number.isFinite(node.risk.score) || node.risk.score < 0 || node.risk.score > 100
            || typeof level !== 'string' || !graphRiskLevels.has(level as GraphRiskLevel)) {
          throw new Error('Invalid API response: graph node risk assessment is invalid.')
        }
        risk = { score: node.risk.score, level: level as GraphRiskLevel, reasons: stringArray(node.risk.reasons, 'graph node risk.reasons') }
      } else if (node.risk !== undefined) {
        throw new Error('Invalid API response: graph node risk level is invalid.')
      }
      return {
        id: node.id, label: node.label, type: node.type,
        ...(node.risk !== undefined ? { risk } : {}),
        ...(isReportCategory(node.category) || node.category === null ? { category: node.category } : {}),
        ...(typeof node.campaign_id === 'string' || node.campaign_id === null ? { campaign_id: node.campaign_id } : {}),
      }
    })
    const edges = response.edges.map((edge): GraphData['edges'][number] => {
      if (!isRecord(edge) || typeof edge.source !== 'string' || typeof edge.target !== 'string' || typeof edge.reason !== 'string') {
        throw new Error('Invalid API response: graph contains an invalid edge.')
      }
      return {
        source: edge.source, target: edge.target, reason: edge.reason,
        ...(typeof edge.weight === 'number' && Number.isInteger(edge.weight) && edge.weight > 0 ? { weight: edge.weight } : {}),
      }
    })
    const nodeIds = new Set(nodes.map((node) => node.id))
    if (edges.some((edge) => !nodeIds.has(edge.source) || !nodeIds.has(edge.target))) {
      throw new Error('Invalid API response: graph edge references a missing node.')
    }
    return { nodes, edges, campaigns: response.campaigns.map(parseCampaign) }
  },
  async checkUrl(url) {
    const safeUrl = sanitizeCheckUrl(url)
    const response = await request(`/check?url=${encodeURIComponent(safeUrl)}`)
    if (!isRecord(response) || typeof response.url !== 'string' || typeof response.known !== 'boolean'
        || typeof response.score !== 'number' || !Number.isFinite(response.score) || response.score < 0 || response.score > 100
        || !isRiskLevel(response.level)) {
      throw new Error('Invalid API response: GET /check returned an invalid risk result.')
    }
    let assessedUrl: string
    try {
      assessedUrl = sanitizeCheckUrl(response.url)
    } catch {
      throw new Error('Invalid API response: GET /check returned an invalid URL.')
    }
    return { url: assessedUrl, known: response.known, level: response.level, score: response.score, reasons: stringArray(response.reasons, 'reasons') }
  },
}

export const mockMode = import.meta.env?.VITE_USE_MOCK_API !== 'false'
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
      risk: { score, level, reasons: score > 70 ? ['Payment identifier appears in the submitted text', 'Payment request language'] : ['No strong shared indicator detected in this mock submission'] },
      campaign_id: null,
      created_at: new Date().toISOString(),
    }
    mockReports.unshift(report)
    return report
  },
  async listCampaigns() { return demoCampaigns },
  async getGraph() { return demoGraph },
  async checkUrl(url) {
    const safeUrl = sanitizeCheckUrl(url)
    const known = safeUrl.includes('fake') || safeUrl.includes('demo')
    return {
      url: safeUrl,
      known,
      level: known ? 'dangerous' : 'low',
      score: known ? 82 : 18,
      reasons: known
        ? ['Controlled demo URL fixture matched', 'Illustrative suspicious payment context']
        : ['No structural indicators triggered in this mock assessment; this is not a safety guarantee.'],
    }
  },
}

export const provider: DataProvider = mockMode ? mockProvider : apiProvider
