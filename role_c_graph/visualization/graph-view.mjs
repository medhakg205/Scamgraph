import { matchesFilter } from "./graph-data.mjs";

const styles = [
  {
    selector: "node",
    style: {
      label: "data(reportId)",
      color: "#0c1420",
      "background-color": "data(color)",
      "border-color": "#dae6f9",
      "border-opacity": 0.3,
      "border-width": 1,
      "font-size": 12,
      "font-weight": 700,
      "text-halign": "center",
      "text-valign": "center",
      width: 34,
      height: 34,
    },
  },
  {
    selector: "edge",
    style: { width: 1.8, "line-color": "#7286a4", "curve-style": "straight", opacity: 0.72 },
  },
  {
    selector: "node:selected",
    style: { "border-color": "#fff", "border-opacity": 1, "border-width": 3 },
  },
  { selector: "edge:selected", style: { width: 4, "line-color": "#fff", opacity: 1 } },
];

export function mountNetwork(cytoscape, container, elements, onSelect) {
  const cy = cytoscape({
    container,
    elements,
    style: styles,
    layout: { name: "cose", animate: false, nodeDimensionsIncludeLabels: true },
    minZoom: 0.08,
    maxZoom: 3,
    selectionType: "single",
  });

  let visible = cy.elements();
  function fit() {
    if (visible.length) cy.fit(visible, 42);
  }

  cy.on("tap", event => {
    const target = event.target;
    if (target === cy) {
      cy.elements(":selected").unselect();
      onSelect(null);
    } else {
      onSelect(target.data());
    }
  });
  fit();

  return {
    fit,
    destroy() {
      cy.destroy();
    },
    zoom(factor) {
      cy.zoom({
        level: cy.zoom() * factor,
        renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
      });
    },
    filter(value) {
      const nodes = cy.nodes().filter(node => matchesFilter(node.data(), value));
      const edges = cy.edges().filter(edge => nodes.has(edge.source()) && nodes.has(edge.target()));
      visible = nodes.union(edges);
      cy.batch(() => {
        cy.elements(":selected").unselect();
        cy.elements().difference(visible).hide();
        visible.show();
      });
      onSelect(null);
      fit();
      return {
        reports: nodes.length,
        connections: edges.length,
      };
    },
  };
}
