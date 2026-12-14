import { escapeHtml, formatValue, loadDatabase } from "./database.js";
import {
  populateVehicleFilters,
  renderDashboard,
  renderTechnicalViewer,
  renderVehicleGrid,
  renderVehicleProfile,
} from "./vehicles.js";
import { initComparison } from "./comparison.js";
import { environmentReportMarkup } from "./simulator.js";
import { initSimulationEngine } from "./simulation-engine.js";
import { simulationReportMarkup } from "./simulation-results.js";

const byId = (id) => document.getElementById(id);
const viewNames = {
  dashboard: "DASHBOARD",
  vehicles: "VEHICLE DATABASE",
  viewer: "TECHNICAL VIEWER",
  comparison: "COMPARISON",
  simulator: "SURVIVABILITY LAB",
  reports: "REPORTS",
};

let database;
let vehicles = [];
let comparison;
let comparisonIds = new Set();
let latestAssessment;
let currentVehicleId;
let currentAngle = "three-quarter";
let toastTimer;

function showView(name) {
  document.querySelectorAll(".view-panel").forEach((panel) => panel.classList.toggle("active", panel.id === `view-${name}`));
  document.querySelectorAll(".nav-link").forEach((button) => button.classList.toggle("active", button.dataset.view === name));
  byId("current-section").textContent = viewNames[name] ?? "DASHBOARD";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showToast(message) {
  const toast = byId("toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2800);
}

function filteredVehicles() {
  const query = byId("vehicle-search").value.trim().toLowerCase();
  const country = byId("country-filter").value;
  const status = byId("vehicle-status-filter").value;
  return vehicles.filter((vehicle) => {
    const matchesQuery = `${vehicle.name} ${vehicle.country} ${vehicle.manufacturer} ${vehicle.operationalStatus.category}`.toLowerCase().includes(query);
    return matchesQuery && (!country || vehicle.country === country) && (!status || vehicle.operationalStatus.category === status);
  });
}

function refreshVehicleGrid() {
  renderVehicleGrid(filteredVehicles(), comparisonIds, {
    onDetails: openVehicleDialog,
    onCompare: (id, checked) => {
      const updated = comparison.setSelection(id, checked);
      if (!updated) refreshVehicleGrid();
    },
  });
}

function openVehicleDialog(vehicle) {
  byId("dialog-title").textContent = vehicle.name;
  byId("dialog-body").innerHTML = renderVehicleProfile(vehicle, comparison.isSelected(vehicle.id));
  byId("vehicle-dialog").showModal();
  byId("dialog-body").querySelectorAll("img").forEach((image) => {
    image.addEventListener("error", () => image.replaceWith(Object.assign(document.createElement("p"), {
      className: "image-fallback",
      textContent: "Illustration unavailable",
    })), { once: true });
  });
  const toggle = byId("dialog-body").querySelector("[data-profile-compare]");
  toggle.addEventListener("change", () => {
    const accepted = comparison.setSelection(vehicle.id, toggle.checked);
    if (!accepted) {
      toggle.checked = comparison.isSelected(vehicle.id);
      showToast("Comparison is limited to four vehicles.");
    }
    refreshVehicleGrid();
  });
}

function selectViewerVehicle(id) {
  currentVehicleId = id;
  byId("viewer-vehicle").value = id;
  renderSelectedViewer();
}

function renderSelectedViewer() {
  const vehicle = vehicles.find((entry) => entry.id === byId("viewer-vehicle").value);
  if (vehicle) {
    currentVehicleId = vehicle.id;
    renderTechnicalViewer(vehicle, currentAngle);
  }
}

function addSelectOptions(select, list) {
  list.forEach((vehicle) => select.add(new Option(`${vehicle.name} — ${vehicle.country}`, vehicle.id)));
}

function reportRows(vehicle) {
  const s = vehicle.specifications;
  const d = s.dimensions;
  return [
    ["Country", vehicle.country],
    ["Manufacturer", vehicle.manufacturer],
    ["Introduction year", formatValue(vehicle.introductionYear)],
    ["Current status", vehicle.operationalStatus.summary],
    ["Combat mass", formatValue(s.combatWeight, "t")],
    ["Crew", formatValue(vehicle.crew.capacity, "people")],
    ["Dimensions", `${formatValue(d.length, "m")} × ${formatValue(d.width, "m")} × ${formatValue(d.height, "m")}`],
    ["Engine", vehicle.engine.type],
    ["Power", formatValue(vehicle.engine.power, "kW")],
    ["Road speed", formatValue(vehicle.mobility.maximumRoadSpeed, "km/h")],
    ["Range", formatValue(vehicle.mobility.operationalRange, "km")],
    ["Main armament", vehicle.armament.mainGun],
    ["Active protection", vehicle.protection.activeProtectionSystem],
    ["NBC protection", vehicle.protection.nbcProtection],
  ];
}

function singleVehicleReport(vehicle) {
  const rows = reportRows(vehicle);
  return `<h2 class="report-title">${escapeHtml(vehicle.name)} — Technical report</h2>
    <p class="report-subtitle">${escapeHtml(vehicle.country)} · Snapshot ${escapeHtml(database.dataset.snapshotDate)} · Confidence ${escapeHtml(vehicle.dataConfidence.overall)}</p>
    <section class="report-section"><h3>Technical profile</h3><div class="report-data-grid">${rows.map(([label, value]) => `<div class="report-data-item"><small>${escapeHtml(label)}</small><b>${escapeHtml(value)}</b></div>`).join("")}</div></section>
    <section class="report-section"><h3>Protection & crew considerations</h3><ul>
      <li><b>Armor:</b> ${escapeHtml(vehicle.protection.armorTechnology)}</li>
      <li><b>APS:</b> ${escapeHtml(vehicle.protection.activeProtectionSystem)}</li>
      <li><b>Fire suppression:</b> ${escapeHtml(vehicle.protection.fireSuppression)}</li>
      <li><b>NBC:</b> ${escapeHtml(vehicle.protection.nbcProtection)}</li>
      ${vehicle.protection.crewProtectionFeatures.map((text) => `<li>${escapeHtml(text)}</li>`).join("")}</ul></section>
    <section class="report-section"><h3>Limitations & reliability</h3><ul>${vehicle.limitations.concat(vehicle.reliabilityConcerns).map((text) => `<li>${escapeHtml(text)}</li>`).join("")}</ul>
      <p class="fine-print">${escapeHtml(vehicle.dataConfidence.notes)}</p></section>
    <section class="report-section"><h3>Sources</h3><ul class="source-list">${vehicle.sources.map((source) => `<li><a href="${escapeHtml(source.url)}">${escapeHtml(source.title)}</a> (${escapeHtml(source.type)})</li>`).join("")}</ul></section>`;
}

function comparisonReport() {
  const selected = comparison.getSelected();
  if (!selected.length) return `<p class="subheading">Select up to four vehicles in Comparison to prepare a comparison report.</p>`;
  const fields = [
    ["Status", (v) => v.operationalStatus.category],
    ["Combat mass", (v) => formatValue(v.specifications.combatWeight, "t")],
    ["Crew", (v) => formatValue(v.crew.capacity, "people")],
    ["Engine", (v) => v.engine.type],
    ["Power", (v) => formatValue(v.engine.power, "kW")],
    ["Road speed", (v) => formatValue(v.mobility.maximumRoadSpeed, "km/h")],
    ["Range", (v) => formatValue(v.mobility.operationalRange, "km")],
    ["Armor", (v) => v.protection.armorTechnology],
    ["APS", (v) => v.protection.activeProtectionSystem],
    ["NBC protection", (v) => v.protection.nbcProtection],
  ];
  return `<h2 class="report-title">Vehicle comparison report</h2><p class="report-subtitle">${selected.length} vehicles · Snapshot ${escapeHtml(database.dataset.snapshotDate)}</p>
    <div class="comparison-table-wrap"><table class="comparison-table"><thead><tr><th>Technical field</th>${selected.map((v) => `<th>${escapeHtml(v.name)}</th>`).join("")}</tr></thead><tbody>
      ${fields.map(([name, get]) => `<tr><td>${escapeHtml(name)}</td>${selected.map((v) => `<td>${escapeHtml(get(v))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

function updateReportPreview() {
  if (!vehicles.length) return;
  const type = byId("report-type").value;
  const vehicleField = byId("report-vehicle-field");
  vehicleField.hidden = type !== "vehicle";
  const preview = byId("report-preview");
  if (type === "vehicle") {
    const vehicle = vehicles.find((entry) => entry.id === byId("report-vehicle").value) ?? vehicles[0];
    preview.innerHTML = singleVehicleReport(vehicle);
  } else if (type === "comparison") {
    preview.innerHTML = comparisonReport();
  } else {
    preview.innerHTML = latestAssessment
      ? simulationReportMarkup(latestAssessment)
      : environmentReportMarkup(null);
  }
}

function wireControls() {
  document.querySelectorAll(".nav-link").forEach((button) => button.addEventListener("click", () => showView(button.dataset.view)));
  document.querySelectorAll("[data-go]").forEach((button) => button.addEventListener("click", () => showView(button.dataset.go)));
  document.querySelectorAll("[data-quick-id]").forEach((button) => button.addEventListener("click", () => {
    selectViewerVehicle(button.dataset.quickId);
    showView("viewer");
  }));
  byId("vehicle-search").addEventListener("input", refreshVehicleGrid);
  byId("country-filter").addEventListener("change", refreshVehicleGrid);
  byId("vehicle-status-filter").addEventListener("change", refreshVehicleGrid);
  byId("viewer-vehicle").addEventListener("change", renderSelectedViewer);
  document.querySelectorAll("[data-view-angle]").forEach((button) => button.addEventListener("click", () => {
    currentAngle = button.dataset.viewAngle;
    document.querySelectorAll("[data-view-angle]").forEach((item) => item.classList.toggle("active", item === button));
    renderSelectedViewer();
  }));
  byId("dialog-close").addEventListener("click", () => byId("vehicle-dialog").close());
  byId("vehicle-dialog").addEventListener("click", (event) => {
    if (event.target === byId("vehicle-dialog")) byId("vehicle-dialog").close();
  });
  byId("report-type").addEventListener("change", updateReportPreview);
  byId("report-vehicle").addEventListener("change", updateReportPreview);
  byId("print-report").addEventListener("click", () => window.print());
  byId("print-current").addEventListener("click", () => window.print());
}

async function initialize() {
  try {
    database = await loadDatabase();
    vehicles = database.vehicles;
    byId("snapshot-date").textContent = database.dataset.snapshotDate;
    byId("data-disclosure").textContent = database.dataset.researchNote;
    byId("loading-state").hidden = true;

    renderDashboard(database);
    populateVehicleFilters(vehicles);
    addSelectOptions(byId("viewer-vehicle"), vehicles);
    addSelectOptions(byId("report-vehicle"), vehicles);
    currentVehicleId = vehicles[0].id;
    byId("viewer-vehicle").value = currentVehicleId;
    renderSelectedViewer();

    comparison = initComparison(vehicles, (selectedIds) => {
      comparisonIds = selectedIds;
      if (vehicles.length) refreshVehicleGrid();
      updateReportPreview();
    });
    initSimulationEngine(vehicles, (result) => {
      latestAssessment = result;
      if (byId("report-type").value === "environment") updateReportPreview();
    });
    byId("scenario-vehicle").value = vehicles[0].id;
    wireControls();
    refreshVehicleGrid();
    updateReportPreview();
  } catch (error) {
    byId("loading-state").hidden = true;
    byId("load-error").hidden = false;
    byId("load-error").textContent = `Unable to start Tank Lab: ${error.message} Check the local JSON path and serve this project over HTTP.`;
  }
}

initialize();
