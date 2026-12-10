import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import cytoscape from "cytoscape";
import { matchesFilter, NEUTRAL, prepareGraph, reportRisk } from "./graph-data.mjs";
import { mountNetwork } from "./graph-view.mjs";

function demoGraph() {
  return JSON.parse(readFileSync(new URL("./graph.json", import.meta.url), "utf8"));
}

test("exported demo renders the expected reports, edges, campaigns and isolates in Cytoscape", () => {
  const exported = demoGraph();
  const model = prepareGraph(exported);
  const cy = cytoscape({ headless: true, elements: model.elements });
  try {
    assert.deepEqual(model.totals, { reports: 26, connections: 30, campaigns: 3, isolated: 5 });
    assert.equal(cy.nodes().length, 26);
    assert.equal(cy.edges().length, 30);
    for (const campaign of model.campaigns) {
      const members = cy.nodes().filter(node => matchesFilter(node.data(), `campaign:${campaign.id}`));
      assert.deepEqual(members.map(node => node.data("reportId")).sort(), campaign.report_ids);
    }
    assert.equal(new Set(model.campaigns.map(campaign => campaign.color)).size, 3);
    const isolated = cy.nodes().filter(node => matchesFilter(node.data(), "isolated"));
    assert.equal(isolated.length, 5);
    assert.ok(isolated.every(node => node.degree() === 0 && node.data("color") === NEUTRAL));
    assert.ok(cy.nodes().every(node => matchesFilter(node.data(), "all")));
    assert.deepEqual(cy.edges().map(edge => edge.data("edge")), exported.edges);
  } finally {
    cy.destroy();
  }
});

test("switching filters updates Cytoscape visibility and restores the full graph", () => {
  let cy;
  const createGraph = options => {
    cy = cytoscape({ ...options, headless: true, styleEnabled: true, layout: { name: "grid" } });
    return cy;
  };
  const network = mountNetwork(createGraph, undefined, prepareGraph(demoGraph()).elements, () => {});
  try {
    for (const [filter, reports, connections] of [["campaign:c1", 7, 12], ["isolated", 5, 0], ["all", 26, 30]]) {
      assert.deepEqual(network.filter(filter), { reports, connections });
      assert.equal(cy.nodes(":visible").length, reports);
      assert.equal(cy.edges(":visible").length, connections);
    }
  } finally {
    network.destroy();
  }
});

test("empty graphs and malformed payloads have distinct outcomes", () => {
  assert.deepEqual(prepareGraph({ nodes: [], edges: [], campaigns: [] }).elements, []);
  assert.throws(() => prepareGraph({}), /arrays/);
  assert.throws(
    () => prepareGraph({ nodes: [], edges: [{ source: "missing", target: "unknown" }], campaigns: [] }),
    /missing report/
  );
});

test("pending risk is shown as unassessed even if the placeholder score is zero", () => {
  assert.equal(reportRisk({ level: "unknown", score: 0 }), "Unassessed");
  assert.equal(reportRisk(null), "Unassessed");
  assert.equal(reportRisk({ level: "suspicious", score: 45 }), "suspicious · Score 45");
});
