import { escapeHtml, formatValue, statusIsProgramme } from "./database.js";

const byId = (id) => document.getElementById(id);

function statusBadge(vehicle) {
  const kind = statusIsProgramme(vehicle.operationalStatus.category) ? " programme" : "";
  return `<span class="status-badge${kind}">${escapeHtml(vehicle.operationalStatus.category)}</span>`;
}

function vehicleImage(vehicle, className) {
  const path = escapeHtml(vehicle.imageAssets.referenceIllustration);
  const label = escapeHtml(`${vehicle.name} schematic reference illustration`);
  return `<img class="${className}" src="${path}" alt="${label}" loading="lazy">`;
}

function handleMissingImages(container) {
  container.querySelectorAll("img").forEach((image) => {
    image.addEventListener("error", () => {
      const fallback = document.createElement("div");
      fallback.className = "image-fallback";
      fallback.textContent = "Illustration unavailable";
      image.replaceWith(fallback);
    }, { once: true });
  });
}

export function renderDashboard(database) {
  const vehicles = database.vehicles;
  const operational = vehicles.filter((vehicle) => vehicle.operationalStatus.category === "operational").length;
  const weights = vehicles.map((vehicle) => vehicle.specifications.combatWeight.value).filter(Number.isFinite);
  const averageWeight = weights.length ? `${(weights.reduce((sum, weight) => sum + weight, 0) / weights.length).toFixed(1)} t` : "Unknown";
  const highestPower = Math.max(...vehicles.map((vehicle) => vehicle.engine.power.value).filter(Number.isFinite));
  const stats = [
    ["PLATFORMS TRACKED", vehicles.length, "10 national programmes"],
    ["IN OPERATIONAL SERVICE", operational, "Based on the selected variant"],
    ["MEAN LISTED MASS", averageWeight, "Includes estimated/configuration-dependent values"],
    ["HIGHEST PUBLISHED OUTPUT", `${highestPower} kW`, "Among numeric entries in this dataset"],
  ];
  byId("dashboard-stats").innerHTML = stats.map(([label, value, caption], index) => `
    <article class="stat-card"><div class="stat-top">${label}<span class="stat-icon">${["◫", "◉", "◈", "⌁"][index]}</span></div>
    <strong class="stat-number">${escapeHtml(value)}</strong><div class="stat-caption">${escapeHtml(caption)}</div></article>`).join("");

  const countries = [...vehicles].sort((a, b) => a.country.localeCompare(b.country));
  byId("country-chart").innerHTML = countries.map((vehicle) => `
    <div class="country-item" title="${escapeHtml(vehicle.country)}"><span>${escapeHtml(vehicle.country)}</span>
    <div class="country-bar-track"><div class="country-bar" style="width:100%"></div></div></div>`).join("");

  const statuses = new Map();
  vehicles.forEach((vehicle) => statuses.set(vehicle.operationalStatus.category, (statuses.get(vehicle.operationalStatus.category) ?? 0) + 1));
  byId("status-chart").innerHTML = [...statuses].map(([label, count]) => `
    <div class="status-line"><span>${escapeHtml(label)}</span><b>${count}</b>
    <div class="status-track"><div class="status-fill" style="width:${count / vehicles.length * 100}%"></div></div></div>`).join("");

  const quickGrid = byId("dashboard-vehicles");
  quickGrid.innerHTML = vehicles.map((vehicle, index) => `
    <button class="quick-card" data-quick-id="${escapeHtml(vehicle.id)}"><span class="quick-index">${String(index + 1).padStart(2, "0")}</span>
    <span class="quick-name">${escapeHtml(vehicle.name)}</span></button>`).join("");
}

export function populateVehicleFilters(vehicles) {
  const countries = [...new Set(vehicles.map((vehicle) => vehicle.country))].sort();
  const statuses = [...new Set(vehicles.map((vehicle) => vehicle.operationalStatus.category))].sort();
  const countryFilter = byId("country-filter");
  const statusFilter = byId("vehicle-status-filter");
  countries.forEach((country) => countryFilter.add(new Option(country, country)));
  statuses.forEach((status) => statusFilter.add(new Option(status, status)));
}

export function renderVehicleGrid(vehicles, selectedComparisonIds, callbacks) {
  const grid = byId("vehicle-grid");
  byId("vehicle-count").textContent = `${vehicles.length} vehicle${vehicles.length === 1 ? "" : "s"}`;
  if (!vehicles.length) {
    grid.innerHTML = `<div class="panel empty-state"><h2>No matching vehicles</h2><p>Change or clear the active filters.</p></div>`;
    return;
  }
  grid.innerHTML = vehicles.map((vehicle) => {
    const specs = vehicle.specifications;
    return `<article class="vehicle-card" data-vehicle-id="${escapeHtml(vehicle.id)}">
      ${vehicleImage(vehicle, "vehicle-card-art")}
      <div class="vehicle-card-body"><div class="vehicle-card-top"><div><h2 class="vehicle-name">${escapeHtml(vehicle.name)}</h2>
      <p class="vehicle-country">${escapeHtml(vehicle.country)} · ${escapeHtml(vehicle.manufacturer)}</p></div>${statusBadge(vehicle)}</div>
      <div class="card-stats">
        <div><span class="card-stat-label">Mass</span><span class="card-stat-value">${escapeHtml(formatValue(specs.combatWeight, "t"))}</span></div>
        <div><span class="card-stat-label">Crew</span><span class="card-stat-value">${escapeHtml(formatValue(specs.crewCapacity, "people"))}</span></div>
        <div><span class="card-stat-label">Power</span><span class="card-stat-value">${escapeHtml(formatValue(vehicle.engine.power, "kW"))}</span></div>
        <div><span class="card-stat-label">Main gun</span><span class="card-stat-value">${escapeHtml(formatValue(specs.mainArmamentCaliber, "mm"))}</span></div>
      </div>
      <div class="card-actions"><label class="compare-toggle"><input type="checkbox" data-compare="${escapeHtml(vehicle.id)}" ${selectedComparisonIds.has(vehicle.id) ? "checked" : ""}> Compare</label>
      <button class="button" data-details="${escapeHtml(vehicle.id)}">Technical profile</button></div></div>
    </article>`;
  }).join("");
  handleMissingImages(grid);
  grid.querySelectorAll("[data-details]").forEach((button) => button.addEventListener("click", () => {
    const vehicle = vehicles.find((entry) => entry.id === button.dataset.details);
    if (vehicle) callbacks.onDetails(vehicle);
  }));
  grid.querySelectorAll("[data-compare]").forEach((checkbox) => checkbox.addEventListener("change", () => {
    callbacks.onCompare(checkbox.dataset.compare, checkbox.checked);
  }));
}

function list(items) {
  if (!items?.length) return `<p class="fine-print">Unknown</p>`;
  return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
}

function detailRow(label, value, note = "") {
  const shown = escapeHtml(value);
  return `<div class="detail-row"><dt>${escapeHtml(label)}</dt><dd>${shown}${note ? `<div class="fine-print">${escapeHtml(note)}</div>` : ""}</dd></div>`;
}

export function renderVehicleProfile(vehicle, compareSelected = false) {
  const s = vehicle.specifications;
  const d = s.dimensions;
  const rows = [
    ["Country", vehicle.country],
    ["Manufacturer", vehicle.manufacturer],
    ["Introduction year", formatValue(vehicle.introductionYear)],
    ["Operational status", vehicle.operationalStatus.summary],
    ["Combat mass", formatValue(s.combatWeight, "t"), s.combatWeight.note],
    ["Crew", formatValue(vehicle.crew.capacity, "people"), vehicle.crew.layout],
    ["Length", formatValue(d.length, "m"), d.length.note],
    ["Width", formatValue(d.width, "m"), d.width.note],
    ["Height", formatValue(d.height, "m"), d.height.note],
    ["Engine", vehicle.engine.type],
    ["Power", formatValue(vehicle.engine.power, "kW"), vehicle.engine.power.note],
    ["Road speed", formatValue(vehicle.mobility.maximumRoadSpeed, "km/h"), vehicle.mobility.maximumRoadSpeed.note],
    ["Range", formatValue(vehicle.mobility.operationalRange, "km"), vehicle.mobility.operationalRange.note],
    ["Main armament", vehicle.armament.mainGun],
    ["Secondary armament", vehicle.armament.secondary.join("; ")],
  ];
  const sourceLinks = vehicle.sources.map((source) => `<li><a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.title)}</a> <span>(${escapeHtml(source.type)})</span></li>`).join("");
  const estimates = vehicle.dataConfidence.estimatedFields?.join(", ") || "None identified";
  const unknowns = vehicle.dataConfidence.unavailableOrClassifiedFields?.join(", ") || "None listed";
  return `<div class="dialog-content">
    <div class="dialog-hero">${vehicleImage(vehicle, "vehicle-card-art")}<div>${statusBadge(vehicle)}<p class="subheading">${escapeHtml(vehicle.operationalStatus.summary)}</p>
    <p class="fine-print">Status snapshot: ${escapeHtml(vehicle.operationalStatus.asOf)} · Confidence: ${escapeHtml(vehicle.dataConfidence.overall)}</p>
    <label class="compare-toggle"><input type="checkbox" data-profile-compare="${escapeHtml(vehicle.id)}" ${compareSelected ? "checked" : ""}> Add to comparison</label></div></div>
    <section class="detail-section"><h3>Technical specifications</h3><dl class="detail-grid">${rows.map(([label, raw, note]) => detailRow(label, raw, note)).join("")}</dl></section>
    <section class="detail-section"><h3>Protection and crew survivability</h3>
      <p><b>Armor technology:</b> ${escapeHtml(vehicle.protection.armorTechnology)}</p>
      <p><b>Active protection:</b> ${escapeHtml(vehicle.protection.activeProtectionSystem)}</p>
      <p><b>Fire suppression:</b> ${escapeHtml(vehicle.protection.fireSuppression)}</p>
      <p><b>NBC protection:</b> ${escapeHtml(vehicle.protection.nbcProtection)}</p>
      <h3>Crew compartment protection notes</h3>${list(vehicle.protection.crewProtectionFeatures)}</section>
    <section class="detail-section"><h3>Known limitations</h3>${list(vehicle.limitations)}
      <h3>Public reliability evidence</h3>${list(vehicle.reliabilityConcerns)}</section>
    <section class="detail-section"><h3>Confidence and unknowns</h3><p>${escapeHtml(vehicle.dataConfidence.notes)}</p>
      <p><b>Estimated fields:</b> ${escapeHtml(estimates)}</p><p><b>Unavailable / classified:</b> ${escapeHtml(unknowns)}</p></section>
    <section class="detail-section"><h3>Source references</h3><ol class="source-list">${sourceLinks}</ol></section>
  </div>`;
}

function drawingSvg(view, vehicle) {
  const label = escapeHtml(`${vehicle.name} ${view} educational exterior schematic`);
  let geometry;
  if (view === "side") {
    geometry = `<g class="component-running" data-component="running"><path d="M170 340 830 340 800 425 210 425 160 390Z" fill="#27322b" stroke="#1b241e" stroke-width="8"/>
      ${[245,335,425,515,605,695,775].map((x) => `<circle cx="${x}" cy="380" r="32" fill="#788873" stroke="#222e26" stroke-width="9"/>`).join("")}</g>
      <g class="component-hull" data-component="hull"><path d="M170 300 220 225 780 225 835 280 820 355 205 355 160 335Z" fill="#61745f" stroke="#334234" stroke-width="8"/></g>
      <g class="component-turret" data-component="turret"><path d="M240 250 320 180 590 175 700 220 670 270 265 275Z" fill="#80917b" stroke="#344336" stroke-width="8"/>
      <path d="M285 235 105 170 115 148 330 210Z" fill="#8d9b88" stroke="#344336" stroke-width="7"/></g>`;
  } else if (view === "front") {
    geometry = `<g class="component-running" data-component="running"><path d="M225 355 775 355 825 430 175 430Z" fill="#29342d" stroke="#1b241e" stroke-width="8"/></g>
      <g class="component-hull" data-component="hull"><path d="M270 355 300 225 700 225 730 355Z" fill="#667a64" stroke="#334234" stroke-width="8"/>
      <path d="M250 385H320M680 385H750" stroke="#aab5a4" stroke-width="10"/></g>
      <g class="component-turret" data-component="turret"><path d="M340 235 385 165 615 165 660 235Z" fill="#84947e" stroke="#344336" stroke-width="8"/>
      <path d="M468 190H532L548 385H452Z" fill="#4a5849" stroke="#344336" stroke-width="7"/></g>`;
  } else if (view === "top") {
    geometry = `<g class="component-running" data-component="running"><path d="M300 105 700 105 775 205 775 415 700 495 300 495 225 415 225 205Z" fill="#2b372f" stroke="#1c2720" stroke-width="9"/></g>
      <g class="component-hull" data-component="hull"><path d="M330 130 670 130 725 215 725 405 670 470 330 470 275 405 275 215Z" fill="#71836c" stroke="#344336" stroke-width="8"/></g>
      <g class="component-turret" data-component="turret"><path d="M390 200 610 200 655 260 655 345 610 405 390 405 345 345 345 260Z" fill="#84947e" stroke="#344336" stroke-width="8"/>
      <path d="M475 220H525L540 75H460Z" fill="#899886" stroke="#344336" stroke-width="7"/></g>
      <text x="375" y="457" fill="#536258" font-family="Arial,sans-serif" font-size="12">BROAD EXTERNAL ZONES ONLY</text>`;
  } else {
    geometry = `<g class="component-running" data-component="running"><path d="M185 350 230 295 795 295 850 350 818 410 220 410Z" fill="#28332c" stroke="#1b241e" stroke-width="8"/>
      ${[260,350,440,530,620,710,785].map((x) => `<ellipse cx="${x}" cy="365" rx="33" ry="25" fill="#788873" stroke="#222e26" stroke-width="8"/>`).join("")}</g>
      <g class="component-hull" data-component="hull"><path d="M200 320 250 245 735 245 820 300 790 355 235 365Z" fill="#61745f" stroke="#334234" stroke-width="8"/>
      <path d="M202 320 250 245 285 250 250 320Z" fill="#455744" stroke="#334234" stroke-width="5"/></g>
      <g class="component-turret" data-component="turret"><path d="M350 255 400 190 600 190 680 230 650 285 390 290Z" fill="#80917b" stroke="#344336" stroke-width="8"/>
      <path d="M390 236 210 180 220 158 430 218Z" fill="#8d9b88" stroke="#344336" stroke-width="7"/></g>`;
  }
  const title = view === "side" ? "SIDE ELEVATION" : view === "front" ? "FRONT ELEVATION" : view === "top" ? "TOP-DOWN EXTERIOR SCHEMATIC" : "THREE-QUARTER EXTERIOR SCHEMATIC";
  return `<svg viewBox="0 0 1000 550" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">
    <rect width="1000" height="550" fill="#eef2ef"/><path d="M42 54H958M42 505H958" stroke="#cbd4ce"/>
    <text x="52" y="38" fill="#536258" font-family="Arial,sans-serif" font-size="16" font-weight="700">${title}</text>
    <g>${geometry}</g>
    <text x="52" y="530" fill="#66736a" font-family="Arial,sans-serif" font-size="12">External-form teaching schematic · not to scale · ${escapeHtml(vehicle.name)} · internal geometry omitted</text></svg>`;
}

export function renderTechnicalViewer(vehicle, view) {
  byId("viewer-name").textContent = vehicle.name;
  byId("viewer-country").textContent = vehicle.country.toUpperCase();
  const drawing = byId("viewer-drawing");
  drawing.innerHTML = drawingSvg(view, vehicle);
  handleMissingImages(drawing);
  const crew = vehicle.crew;
  const facts = [
    ["Crew stations", `${crew.capacity} people. ${crew.layout}`],
    ["Powerpack", `${vehicle.engine.type}; ${formatValue(vehicle.engine.power, "kW")}. Engine compartment layout is not detailed in this dataset.`],
    ["Public protection features", vehicle.protection.crewProtectionFeatures.join(" ")],
  ];
  byId("viewer-facts").innerHTML = facts.map(([label, text]) => `
    <div class="viewer-fact"><b>${escapeHtml(label)}</b><p>${escapeHtml(text)}</p></div>`).join("");
  renderViewerComponents(vehicle, drawing);
}

function renderViewerComponents(vehicle, drawing) {
  const layout = String(vehicle.crew?.layout ?? "").toLowerCase();
  const components = [
    { key: "hull", label: "Hull exterior", description: "Generic outer hull region. No internal boundaries or unverified component placement are shown." },
    { key: "turret", label: "Turret exterior", description: "Generic turret region. Do not infer armor layout, ammunition stowage or unreported crew stations." },
    { key: "running", label: "Running gear", description: "Generic track and suspension illustration; it is not dimensioned or model-specific." },
    { key: "powerpack", label: "Powerpack information", description: `Engine: ${vehicle.engine.type} (${formatValue(vehicle.engine.power, "kW")}). Its physical compartment location is not drawn because this dataset does not establish a verified layout.` },
  ];
  if (layout.includes("driver in hull")) {
    components.push({ key: "hull", label: "Crew station: hull", description: `The public crew note places the driver in the hull: ${vehicle.crew.layout} The highlight is a broad teaching region, not an internal boundary.` });
  }
  if (layout.includes("turret")) {
    components.push({ key: "turret", label: "Crew stations: turret", description: `The public crew note identifies turret stations: ${vehicle.crew.layout} The highlight is a broad teaching region, not an internal boundary.` });
  }
  const target = byId("viewer-components");
  target.innerHTML = components.map((component, index) => `
    <button type="button" class="component-button${index === 0 ? " active" : ""}" data-view-component="${component.key}" data-description="${escapeHtml(component.description)}">${escapeHtml(component.label)}</button>`).join("");
  const description = byId("viewer-component-description");
  const selectComponent = (button) => {
    target.querySelectorAll(".component-button").forEach((item) => item.classList.toggle("active", item === button));
    drawing.querySelectorAll("[data-component]").forEach((shape) => {
      shape.classList.toggle("is-highlighted", shape.dataset.component === button.dataset.viewComponent);
    });
    description.textContent = button.dataset.description;
  };
  target.querySelectorAll(".component-button").forEach((button) => button.addEventListener("click", () => selectComponent(button)));
  drawing.querySelectorAll("[data-component]").forEach((shape) => {
    shape.setAttribute("tabindex", "0");
    shape.setAttribute("role", "button");
    shape.setAttribute("aria-label", `Highlight ${shape.dataset.component} area`);
    shape.addEventListener("click", () => {
      const button = target.querySelector(`[data-view-component="${shape.dataset.component}"]`);
      if (button) selectComponent(button);
    });
    shape.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        const button = target.querySelector(`[data-view-component="${shape.dataset.component}"]`);
        if (button) selectComponent(button);
      }
    });
  });
  const initial = target.querySelector(".component-button");
  if (initial) selectComponent(initial);
}
