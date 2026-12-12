export type RiskLevel = 'low' | 'suspicious' | 'dangerous'
export type ReportCategory = 'internship' | 'phishing' | 'rental' | 'payment' | 'event' | 'other'
export type GraphRiskLevel = RiskLevel | 'unknown'

export interface Risk {
  score: number
  level: RiskLevel
  reasons: string[]
}

export interface Indicators {
  urls: string[]
  phones: string[]
  emails: string[]
  payment_ids: string[]
}

export interface ScamReport {
  id: string
  category: ReportCategory
  text: string
  indicators: Indicators
  risk: Risk
  campaign_id: string | null
  created_at: string
}

export interface Campaign {
  id: string
  label: string
  report_ids: string[]
  report_count: number
}

export interface GraphRiskAssessment {
  score: number
  level: GraphRiskLevel
  reasons: string[]
}

export interface GraphNode {
  id: string
  type: string
  label: string
  risk?: GraphRiskLevel | GraphRiskAssessment | null
  category?: ReportCategory | null
  campaign_id?: string | null
}

export interface GraphEdge {
  source: string
  target: string
  reason: string
  weight?: number
}

export interface GraphData {
  nodes: GraphNode[]
  edges: GraphEdge[]
  campaigns: Campaign[]
}

export interface SubmitReportInput {
  category: ReportCategory
  text: string
  url?: string
}

export interface CheckResult {
  url: string
  known: boolean
  score: number
  level: RiskLevel
  reasons: string[]
}
