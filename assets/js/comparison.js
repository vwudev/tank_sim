import { escapeHtml, formatValue, isUnknown } from "./database.js";

const byId = (id) => document.getElementById(id);

const rows = [
  ["Country", (vehicle) => vehicle.country],
  ["Operational status", (vehicle) => vehicle.operationalStatus.category],
  ["Introduction year", (vehicle) => formatValue(vehicle.introductionYear)],
  ["Combat mass", (vehicle) => formatValue(vehicle.specifications.combatWeight, "t")],
  ["Crew capacity", (vehicle) => formatValue(vehicle.crew.capacity, "people")],
  ["Engine type", (vehicle) => vehicle.engine.type],
  ["Engine output", (vehicle) => formatValue(vehicle.engine.power, "kW")],
  ["Maximum road speed", (vehicle) => formatValue(vehicle.mobility.maximumRoadSpeed, "km/h")],
  ["Operational range", (vehicle) => formatValue(vehicle.mobility.operationalRange, "km")],
  ["Dimensions (L × W × H)", (vehicle) => {
    const d = vehicle.specifications.dimensions;
    return [d.length, d.width, d.height].map((item) => formatValue(item, "m")).join(" × ");
  }],
  ["Main armament", (vehicle) => vehicle.armament.mainGun],
  ["Main gun caliber", (vehicle) => formatValue(vehicle.specifications.mainArmamentCaliber, "mm")],
  ["Secondary armament", (vehicle) => vehicle.armament.secondary.join("; ")],
  ["Armor technology", (vehicle) => vehicle.protection.armorTechnology],
  ["Active protection", (vehicle) => vehicle.protection.activeProtectionSystem],
  ["Fire suppression", (vehicle) => vehicle.protection.fireSuppression],
  ["NBC protection", (vehicle) => vehicle.protection.nbcProtection],
  ["Crew protection", (vehicle) => vehicle.protection.crewProtectionFeatures.join(" ")],
  ["Data confidence", (vehicle) => `${vehicle.dataConfidence.overall}. ${vehicle.dataConfidence.notes}`],
];

export function initComparison(vehicles, onChange) {
  const selectedIds = new Set();
  const addSelect = byId("comparison-add");
  vehicles.forEach((vehicle) => addSelect.add(new Option(`${vehicle.name} — ${vehicle.country}`, vehicle.id)));

  function update() {
    const selected = vehicles.filter((vehicle) => selectedIds.has(vehicle.id));
    byId("compare-count").textContent = String(selectedIds.size);
    byId("comparison-chips").innerHTML = selected.map((vehicle) => `
      <span class="compare-chip">${escapeHtml(vehicle.name)}
      <button type="button" data-remove-compare="${escapeHtml(vehicle.id)}" aria-label="Remove ${escapeHtml(vehicle.name)} from comparison">×</button></span>`).join("");
    byId("comparison-chips").querySelectorAll("[data-remove-compare]").forEach((button) => {
      button.addEventListener("click", () => setSelection(button.dataset.removeCompare, false));
    });
    const message = selected.length ? `${selected.length} of 4 selected.` : "Select up to four vehicles to compare.";
    byId("comparison-message").textContent = message;
    renderTable(selected);
    onChange(new Set(selectedIds));
  }

  function setSelection(id, checked) {
    byId("comparison-message").textContent = "";
    if (checked && !selectedIds.has(id) && selectedIds.size >= 4) {
      byId("comparison-message").textContent = "The comparison limit is four vehicles. Remove one before adding another.";
      return false;
    }
    if (checked) selectedIds.add(id);
    else selectedIds.delete(id);
    addSelect.value = "";
    update();
    return true;
  }

  function renderTable(selected) {
    const target = byId("comparison-table");
    if (!selected.length) {
      target.innerHTML = `<div class="panel empty-state"><span class="empty-symbol">⇄</span><h2>No vehicles selected</h2><p>Add vehicles above or select “Compare” on a database card.</p></div>`;
      return;
    }
    const headings = selected.map((vehicle) => `<th scope="col">${escapeHtml(vehicle.name)}<br><span class="fine-print">${escapeHtml(vehicle.country)}</span></th>`).join("");
    const body = rows.map(([label, getter]) => `<tr><td>${escapeHtml(label)}</td>${selected.map((vehicle) => {
      const raw = getter(vehicle);
      const text = String(raw);
      const missing = isUnknown(raw) || text.includes("Unknown");
      const note = label === "Combat mass" ? vehicle.specifications.combatWeight.note : "";
      return `<td class="${missing ? "unknown-cell" : ""}"${note ? ` title="${escapeHtml(note)}"` : ""}>${escapeHtml(raw)}</td>`;
    }).join("")}</tr>`).join("");
    target.innerHTML = `<table class="comparison-table"><thead><tr><th scope="col">Technical field</th>${headings}</tr></thead><tbody>${body}</tbody></table>`;
  }

  addSelect.addEventListener("change", () => {
    if (addSelect.value) setSelection(addSelect.value, true);
  });
  byId("clear-comparison").addEventListener("click", () => {
    selectedIds.clear();
    update();
  });
  update();
  return {
    setSelection,
    isSelected: (id) => selectedIds.has(id),
    getSelected: () => vehicles.filter((vehicle) => selectedIds.has(vehicle.id)),
  };
}
