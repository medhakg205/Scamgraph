export const NEUTRAL = "#a0adbd";
const CAMPAIGN_COLORS = ["#62dfcc", "#bfa7ff", "#ffc278", "#f69cbb", "#8cbcff"];

export async function loadGraph(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Graph request failed (HTTP ${response.status}).`);
  }
  return response.json();
}

export function prepareGraph(graph) {
  if (!graph || ![graph.nodes, graph.edges, graph.campaigns].every(Array.isArray)) {
    throw new Error("The graph must contain nodes, edges, and campaigns arrays.");
  }
  const reports = new Map(graph.nodes.map(report => [report.id, report]));
  const connected = new Set();
  const membership = new Map();
  const campaigns = graph.campaigns.map((campaign, index) => {
    const color = CAMPAIGN_COLORS[index] ?? `hsl(${Math.round(index * 137.508) % 360}, 72%, 70%)`;
    const entry = { ...campaign, color };
    for (const reportId of campaign.report_ids) membership.set(reportId, entry);
    return entry;
  });
  const edges = graph.edges.map((edge, index) => {
    if (!reports.has(edge.source) || !reports.has(edge.target)) {
      throw new Error("A connection refers to a missing report.");
    }
    connected.add(edge.source);
    connected.add(edge.target);
    return {
      group: "edges",
      data: {
        id: `edge:${index}`,
        source: `report:${edge.source}`,
        target: `report:${edge.target}`,
        edge,
      },
    };
  });
  const nodes = graph.nodes.map(report => {
    const campaign = membership.get(report.id);
    return {
      group: "nodes",
      data: {
        id: `report:${report.id}`,
        reportId: report.id,
        report,
        campaign,
        isolated: !connected.has(report.id),
        color: campaign?.color ?? NEUTRAL,
      },
    };
  });
  return {
    campaigns,
    elements: [...nodes, ...edges],
    totals: {
      reports: nodes.length,
      connections: edges.length,
      campaigns: campaigns.length,
      isolated: nodes.filter(node => node.data.isolated).length,
    },
  };
}

export function matchesFilter(node, filter) {
  return filter === "all"
    || (filter === "isolated" && node.isolated)
    || (node.campaign != null && filter === `campaign:${node.campaign.id}`);
}

export function reportRisk(risk) {
  if (!risk?.level || risk.level.toLowerCase() === "unknown") {
    return "Unassessed";
  }
  return risk.score == null ? risk.level : `${risk.level} · Score ${risk.score}`;
}
