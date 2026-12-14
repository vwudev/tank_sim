import { escapeHtml } from "./database.js";
import { conditionWarning } from "./simulation-protection.js";

const HISTORY_KEY = "tankLab.simulationHistory.v1";
const CONDITION_LABELS = {
  structuralIntegrity: "Structural integrity",
  internalFireProtection: "Internal fire protection",
  environmentalProtection: "Environmental protection",
  crewCompartmentSafety: "Crew compartment safety",
  mobilityAvailability: "Mobility availability",
  electricalSystemAvailability: "Electrical system availability",
  emergencySystemAvailability: "Emergency system availability",
};
const METRIC_LABELS = {
  internalTemperatureEstimateC: "Illustrative interior temperature estimate",
  crewComfortIndicator: "Crew comfort indicator",
  coolingCondition: "Cooling-condition assumption",
  engineStartupIndicator: "Engine-start indicator",
  electricalAvailabilityIndicator: "Electrical availability indicator",
  crewHeatingAssumption: "Crew-heating assumption",
  mechanicalFatigueIndicator: "Mechanical-fatigue indicator",
  equipmentAvailabilityIndicator: "Equipment-availability indicator",
  fireLoadIndicator: "Fire-load indicator",
  detectionAssumption: "Fire-detection assumption",
  suppressionAssumption: "Suppression assumption",
  smokeControlAssumption: "Smoke-control assumption",
  visibilityIndicator: "Visibility indicator",
  filtrationAssumption: "Filtration assumption",
  crewEnvironmentIndicator: "Crew-environment indicator",
  protectionSystemAssumption: "Protection-system assumption",
  sealingAssumption: "Sealing-integrity assumption",
  environmentalIsolationIndicator: "Environmental-isolation indicator",
  engineAvailabilityIndicator: "Engine-availability indicator",
  coolingConditionIndicator: "Cooling-condition indicator",
  mobilityIndicator: "Mobility indicator",
};

const safeNumber = (value) => Number.isFinite(Number(value)) ? Math.round(Number(value) * 10) / 10 : "Unknown";
const byId = (id) => document.getElementById(id);

function systemWarnings(result) {
  return result.conditions
    .filter((condition) => condition.currentCondition < 40)
    .map((condition) => `${condition.label}: normalized indicator below 40/100. This is a theoretical warning flag, not a predicted equipment failure.`);
}

function metricValue(key, value) {
  if (key === "internalTemperatureEstimateC") return `${safeNumber(value)} °C (illustrative estimate)`;
  if (key.endsWith("Assumption") || key.endsWith("Indicator") || key.endsWith("Condition")) return `${safeNumber(value)} / 100`;
  return String(value);
}

function conditionMarkup(condition) {
  return `<article class="condition-card"><div class="condition-head"><b>${escapeHtml(condition.label)}</b><span>${safeNumber(condition.currentCondition)} / 100</span></div>
    <div class="condition-track"><div class="condition-fill ${condition.currentCondition < 40 ? "low" : condition.currentCondition < 75 ? "mid" : ""}" style="width:${condition.currentCondition}%"></div></div>
    <div class="condition-initial">Initial ${safeNumber(condition.initialCondition)} → Current ${safeNumber(condition.currentCondition)} · ${escapeHtml(condition.simulationResult)}</div>
    <p>${escapeHtml(condition.explanation)}</p></article>`;
}

function crewMarkup(crewMember) {
  return `<article class="crew-card"><div class="crew-card-head"><b>${escapeHtml(crewMember.role)}</b><span>${safeNumber(crewMember.theoreticalSafetyCondition)} / 100</span></div>
    <dl><dt>Position</dt><dd>${escapeHtml(crewMember.crewPosition)}</dd>
    <dt>Exposure</dt><dd>${escapeHtml(crewMember.environmentalExposure)}</dd>
    <dt>Profile systems</dt><dd>${escapeHtml(crewMember.availableProtectionSystems.join(" "))}</dd>
    <dt>Evacuation access</dt><dd>${escapeHtml(crewMember.emergencyEvacuationAccessibility)}</dd></dl>
    <p>${escapeHtml(crewMember.explanation)}</p></article>`;
}

export function renderSimulationResults(result) {
  const warnings = systemWarnings(result);
  const metrics = Object.entries(result.environment.metrics);
  const categoryRows = result.conditions.map(conditionMarkup).join("");
  const metricRows = metrics.length ? metrics.map(([key, value]) => `
    <div class="simulation-metric"><small>${escapeHtml(METRIC_LABELS[key] ?? key)}</small><b>${escapeHtml(metricValue(key, value))}</b></div>`).join("")
    : `<p class="fine-print">No derived scenario metrics are available.</p>`;
  const crew = result.crew.map(crewMarkup).join("");
  const assumptions = Object.entries(result.input.parameters).map(([key, value]) => `${key}: ${value}`).join(" · ") || "No scenario-specific inputs";
  const features = [
    ["Fire suppression", result.vehicle.protection.fireSuppression],
    ["NBC protection", result.vehicle.protection.nbcProtection],
    ["APS (context only)", result.vehicle.protection.activeProtectionSystem],
  ];
  return `<div class="simulation-result">
    <div class="assessment-header"><div><p class="eyebrow">THEORETICAL SIMULATION / ${escapeHtml(result.vehicle.country.toUpperCase())}</p>
    <h2>${escapeHtml(result.scenarioLabel)} · ${escapeHtml(result.vehicle.name)}</h2>
    <p class="assessment-context">${escapeHtml(result.input.intensity)} intensity · ${result.input.durationMinutes} min · Completed deterministically from the entered assumptions</p></div>
    <span class="theory-tag">INDICATORS ONLY</span></div>
    <p class="simulation-result-note">No real-world protection rating, injury estimate or survival probability is calculated. Identical inputs produce identical model values.</p>
    <section class="result-section"><div class="result-section-heading"><h3>Vehicle condition overview</h3><span>Normalized theoretical indicator / 100</span></div>
      <div class="condition-grid">${categoryRows}</div></section>
    <section class="result-section"><div class="result-section-heading"><h3>Scenario assessment</h3><span>Influencing parameters shown below</span></div>
      <div class="metric-grid">${metricRows}</div>
      <div class="simulation-explanations"><b>Model explanations</b><ul>${result.environment.explanations.map((text) => `<li>${escapeHtml(text)}</li>`).join("")}</ul>
      <p><b>Input assumptions:</b> ${escapeHtml(assumptions)}</p></div></section>
    <section class="result-section"><div class="result-section-heading"><h3>Protection system context</h3><span>Descriptive source profile</span></div>
      <div class="protection-context">${features.map(([label, text]) => `<div><small>${escapeHtml(label)}</small><p>${escapeHtml(text)}</p></div>`).join("")}</div></section>
    <section class="result-section"><div class="result-section-heading"><h3>Crew compartment assessment</h3><span>${result.crew.length} represented crew entities · no medical prediction</span></div>
      <div class="crew-grid">${crew || `<p class="fine-print">Crew capacity unavailable; no crew entities were fabricated.</p>`}</div></section>
    <section class="result-section"><div class="result-section-heading"><h3>System warning flags</h3><span>Thresholds are display conventions only</span></div>
      ${warnings.length ? `<ul class="warning-list">${warnings.map((warning) => `<li>${escapeHtml(warning)}</li>`).join("")}</ul>` : `<p class="fine-print">No category crossed the display warning threshold. This does not imply real-world system availability.</p>`}</section>
  </div>`;
}

function readHistory() {
  try {
    const records = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");
    return Array.isArray(records)
      ? records.filter((record) => record && typeof record.id === "string" && Array.isArray(record.resultSummary))
      : [];
  } catch {
    return [];
  }
}

function writeHistory(records) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(records.slice(0, 50)));
    return true;
  } catch {
    return false;
  }
}

function historyRecord(result) {
  const now = new Date();
  return {
    id: `${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
    vehicleId: result.vehicle.id,
    vehicleName: result.vehicle.name,
    country: result.vehicle.country,
    scenario: result.scenarioLabel,
    scenarioKey: result.input.scenario,
    runAt: now.toISOString(),
    parameters: result.input,
    resultSummary: result.conditions.map(({ id, initialCondition, currentCondition, simulationResult }) => ({
      id, initialCondition, currentCondition, simulationResult,
    })),
  };
}

function historyComparisonMarkup(records) {
  if (records.length !== 2) return "";
  const first = new Map(records[0].resultSummary.map((row) => [row.id, row]));
  const second = new Map(records[1].resultSummary.map((row) => [row.id, row]));
  const rows = Object.entries(CONDITION_LABELS).map(([id, label]) => {
    const left = first.get(id);
    const right = second.get(id);
    return `<tr><td>${escapeHtml(label)}</td><td>${safeNumber(left?.currentCondition)} / 100</td><td>${safeNumber(right?.currentCondition)} / 100</td></tr>`;
  }).join("");
  return `<div class="history-compare-table"><h3>Previous run comparison</h3>
    <p>${escapeHtml(records[0].vehicleName)} / ${escapeHtml(records[0].scenario)} compared with ${escapeHtml(records[1].vehicleName)} / ${escapeHtml(records[1].scenario)}. These are theoretical indicators only.</p>
    <div class="comparison-table-wrap"><table class="comparison-table"><thead><tr><th>Condition category</th><th>${escapeHtml(records[0].vehicleName)}</th><th>${escapeHtml(records[1].vehicleName)}</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}

export function initSimulationHistory() {
  let selectedHistory = new Set();
  const historyList = byId("history-list");
  const comparison = byId("history-comparison");
  const compareButton = byId("compare-history");
  let statusMessage = "";

  function render() {
    const records = readHistory();
    const selected = records.filter((record) => selectedHistory.has(record.id));
    compareButton.disabled = selected.length !== 2;
    historyList.innerHTML = statusMessage
      ? `<p class="history-message">${escapeHtml(statusMessage)}</p>${historyCards(records)}`
      : historyCards(records);
    comparison.innerHTML = historyComparisonMarkup(selected);
    historyList.querySelectorAll("[data-history-select]").forEach((input) => input.addEventListener("change", () => {
      if (input.checked && selectedHistory.size >= 2) {
        statusMessage = "Select only two runs at a time to compare.";
        input.checked = false;
      } else {
        statusMessage = "";
        if (input.checked) selectedHistory.add(input.value);
        else selectedHistory.delete(input.value);
      }
      render();
    }));
    historyList.querySelectorAll("[data-history-delete]").forEach((button) => button.addEventListener("click", () => {
      const updated = readHistory().filter((record) => record.id !== button.dataset.historyDelete);
      if (!writeHistory(updated)) statusMessage = "Browser storage is unavailable; this record could not be deleted.";
      selectedHistory.delete(button.dataset.historyDelete);
      render();
    }));
  }

  function historyCards(records) {
    if (!records.length) return `<div class="history-empty">No saved simulations in this browser.</div>`;
    return `<div class="history-grid">${records.map((record) => `
      <article class="history-card"><label><input type="checkbox" data-history-select value="${escapeHtml(record.id)}" ${selectedHistory.has(record.id) ? "checked" : ""}>
        <span><b>${escapeHtml(record.vehicleName)}</b><small>${escapeHtml(record.country)} · ${escapeHtml(record.scenario)}</small></span></label>
        <time datetime="${escapeHtml(record.runAt)}">${escapeHtml(new Date(record.runAt).toLocaleString())}</time>
        <span class="history-summary">${record.resultSummary.map((item) => `${escapeHtml(CONDITION_LABELS[item.id] ?? item.id)}: ${safeNumber(item.currentCondition)}`).join(" · ")}</span>
        <button type="button" class="text-button" data-history-delete="${escapeHtml(record.id)}">Delete run</button></article>`).join("")}</div>`;
  }

  compareButton.addEventListener("click", () => {
    const records = readHistory().filter((record) => selectedHistory.has(record.id));
    comparison.innerHTML = historyComparisonMarkup(records);
  });
  byId("clear-history").addEventListener("click", () => {
    const ok = writeHistory([]);
    selectedHistory.clear();
    statusMessage = ok ? "Simulation history cleared." : "Browser storage is unavailable; history could not be cleared.";
    render();
  });

  render();
  return {
    save(result) {
      const records = readHistory();
      records.unshift(historyRecord(result));
      const ok = writeHistory(records);
      statusMessage = ok ? "" : "Browser storage is unavailable; this run could not be saved.";
      render();
      return ok;
    },
    render,
    getRecords: readHistory,
  };
}

export function renderInitialConditions(initialConditions) {
  return Object.entries(CONDITION_LABELS).map(([id, label]) => `
    <div class="result-data-pair"><span>${escapeHtml(label)}</span><b>${safeNumber(initialConditions[id])} / 100</b></div>`).join("");
}

export function simulationReportMarkup(result) {
  if (!result) return "";
  const conditions = result.conditions.map((condition) => `
    <tr><td>${escapeHtml(condition.label)}</td><td>${safeNumber(condition.initialCondition)} / 100</td>
    <td>${safeNumber(condition.currentCondition)} / 100</td><td>${escapeHtml(condition.explanation)}</td></tr>`).join("");
  const metrics = Object.entries(result.environment.metrics).map(([key, value]) => `
    <li><b>${escapeHtml(METRIC_LABELS[key] ?? key)}:</b> ${escapeHtml(metricValue(key, value))}</li>`).join("");
  const parameters = Object.entries(result.input.parameters).map(([key, value]) => `<li>${escapeHtml(key)}: ${escapeHtml(value)}</li>`).join("");
  return `<h2 class="report-title">Theoretical simulation report — ${escapeHtml(result.vehicle.name)}</h2>
    <p class="report-subtitle">${escapeHtml(result.scenarioLabel)} · ${escapeHtml(result.vehicle.country)} · ${escapeHtml(result.input.intensity)} intensity · ${result.input.durationMinutes} min · ${escapeHtml(new Date().toISOString())}</p>
    <p class="simulation-result-note">Educational deterministic model only. These indicators are not measurements, protection ratings, failure probabilities or survival predictions.</p>
    <section class="report-section"><h3>Vehicle condition categories</h3><div class="comparison-table-wrap"><table class="comparison-table"><thead><tr><th>Category</th><th>Initial</th><th>Current</th><th>Explanation</th></tr></thead><tbody>${conditions}</tbody></table></div></section>
    <section class="report-section"><h3>Scenario outputs</h3><ul>${metrics || "<li>No derived metrics.</li>"}</ul><p>${result.environment.explanations.map(escapeHtml).join(" ")}</p></section>
    <section class="report-section"><h3>Input assumptions</h3><ul>${parameters || "<li>No additional scenario parameters.</li>"}</ul>
    <p>Initial category indicators: ${Object.entries(result.input.initialConditions).map(([key, value]) => `${escapeHtml(CONDITION_LABELS[key] ?? key)} ${safeNumber(value)}/100`).join("; ")}</p></section>
    <section class="report-section"><h3>Crew and protection context</h3><p>${escapeHtml(result.vehicle.protection.fireSuppression)}</p><p>${escapeHtml(result.vehicle.protection.nbcProtection)}</p>
    <p>${result.crew.map((member) => `${escapeHtml(member.role)} (${escapeHtml(member.crewPosition)}): ${safeNumber(member.theoreticalSafetyCondition)}/100 indicator. ${escapeHtml(member.emergencyEvacuationAccessibility)}`).join("<br>")}</p></section>
    <section class="report-section"><h3>Vehicle source references</h3><ul class="source-list">${result.vehicle.sources.map((source) => `<li><a href="${escapeHtml(source.url)}">${escapeHtml(source.title)}</a></li>`).join("")}</ul></section>`;
}
