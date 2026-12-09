export type RiskLevel = 'low' | 'suspicious' | 'dangerous'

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
  category: 'internship' | 'event' | 'payment' | 'phishing' | 'other'
  text: string
  indicators: Indicators
  risk: Risk
  campaign_id: string | null
  created_at: string
}

export interface Campaign {
  id: string
  name: string
  report_ids: string[]
  shared_indicators: string[]
  reasons: string[]
  categories: string[]
}

export interface GraphNode {
  id: string
  type: 'report' | 'phone' | 'email' | 'url' | 'payment'
  label: string
  risk?: RiskLevel
}

export interface GraphEdge {
  source: string
  target: string
  reason: string
}

export interface GraphData {
  nodes: GraphNode[]
  edges: GraphEdge[]
  campaigns: Campaign[]
}

export interface SubmitReportInput {
  category: ScamReport['category']
  text: string
  url?: string
}
