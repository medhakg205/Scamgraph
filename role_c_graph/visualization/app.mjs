import { loadGraph, NEUTRAL, prepareGraph, reportRisk } from "./graph-data.mjs";
import { mountNetwork } from "./graph-view.mjs";

const byId = id => document.getElementById(id);
const filter = byId("campaign-filter");
const status = byId("graph-status");
const details = byId("details");

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function showDetails(selection) {
  details.replaceChildren();
  if (!selection) {
    details.append(element("p", "Select a report or connection to inspect it."));
    return;
  }
  const fields = element("dl");
  const addField = (label, value) => {
    fields.append(element("dt", label), element("dd", value));
  };
  if (selection.edge) {
    const { source, target, reason } = selection.edge;
    details.append(element("h3", `${source} ↔ ${target}`));
    addField("Source report", source);
    addField("Target report", target);
    addField("Connection reason", reason);
  } else {
    const { report, campaign } = selection;
    details.append(element("h3", `Report ${report.id}`), element("p", report.label));
    addField("Campaign", campaign?.label ?? "No campaign");
    addField("Risk assessment", reportRisk(report.risk));
    if (report.risk?.reasons?.length) addField("Risk notes", report.risk.reasons.join(" "));
  }
  details.append(fields);
}

function addLegendEntry(label, color, count, value) {
  const entry = element("li");
  const swatch = element("span", null, "swatch");
  swatch.style.backgroundColor = color;
  entry.append(swatch, element("span", label), element("span", count, "legend-count"));
  byId("legend").append(entry);
  filter.add(new Option(label, value));
}

async function start(graphUrl) {
  try {
    const model = prepareGraph(await loadGraph(graphUrl));
    for (const [key, total] of Object.entries(model.totals)) byId(key).textContent = total;
    if (model.totals.reports === 0) {
      status.textContent = "No reports in this graph.";
      return;
    }

    const { default: cytoscape } = await import("./node_modules/cytoscape/dist/cytoscape.esm.min.mjs");
    const network = mountNetwork(cytoscape, byId("graph"), model.elements, showDetails);
    for (const campaign of model.campaigns) {
      addLegendEntry(campaign.label, campaign.color, campaign.report_count, `campaign:${campaign.id}`);
    }
    addLegendEntry("Isolated reports", NEUTRAL, model.totals.isolated, "isolated");

    function updateFilter() {
      const { reports, connections } = network.filter(filter.value);
      byId("visible-count").textContent = `${reports} shown · ${connections} connections`;
      status.textContent = "No reports match this filter.";
      status.hidden = reports > 0;
    }
    filter.addEventListener("change", updateFilter);
    byId("zoom-in").addEventListener("click", () => network.zoom(1.25));
    byId("zoom-out").addEventListener("click", () => network.zoom(0.8));
    byId("fit").addEventListener("click", network.fit);
    updateFilter();
    for (const id of ["campaign-filter", "zoom-in", "zoom-out", "fit"]) byId(id).disabled = false;
  } catch (error) {
    status.textContent = `Could not load the graph. Check that npm dependencies are installed and graph.json has been exported. ${error.message}`;
  }
}

start("./graph.json");
