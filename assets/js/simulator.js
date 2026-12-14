import { escapeHtml, formatValue, isUnknown } from "./database.js";

const byId = (id) => document.getElementById(id);

const scenarios = {
  fire: {
    title: "Fire protection",
    description: "Review listed fire detection and suppression systems and crew-protection notes. No ignition, heat-transfer or extinguishment model is applied.",
    fields(vehicle) {
      return [
        ["Fire detection / suppression", vehicle.protection.fireSuppression],
        ["Crew-protection notes", vehicle.protection.crewProtectionFeatures.join(" ")],
      ];
    },
  },
  heat: {
    title: "Heat exposure",
    description: "Vehicle-specific crew heat-stress limits and thermal-control test data are not included in this dataset.",
    fields() {
      return [["Thermal operating limits", "Unknown — no vehicle-specific heat exposure data in the source profile."]];
    },
  },
  cold: {
    title: "Cold exposure",
    description: "Vehicle-specific cold-start, crew cold-stress and low-temperature test data are not included in this dataset.",
    fields() {
      return [["Cold-weather performance", "Unknown — no vehicle-specific cold exposure data in the source profile."]];
    },
  },
  vibration: {
    title: "Vibration",
    description: "No standardized vehicle-specific vibration exposure or crew-effect data is recorded in this dataset.",
    fields() {
      return [["Vibration response", "Unknown — no comparable vehicle-specific vibration test data in the source profile."]];
    },
  },
  smoke: {
    title: "Smoke exposure",
    description: "NBC filtration is shown only as relevant context. It is not evidence of smoke-specific filtration performance or safe exposure duration.",
    fields(vehicle) {
      return [
        ["NBC filtration (context only)", vehicle.protection.nbcProtection],
        ["Smoke-specific test data", "Unknown — smoke concentration, filter performance and safe exposure duration are not supplied."],
      ];
    },
  },
  nbc: {
    title: "NBC environment",
    description: "The public profile describes NBC protection at a high level. No agent-specific performance, protection rating or exposure duration is calculated.",
    fields(vehicle) {
      return [["NBC protection", vehicle.protection.nbcProtection]];
    },
  },
  evacuation: {
    title: "Emergency evacuation",
    description: "Crew count and public crew-layout notes are shown for discussion. No egress route, hatch timing or evacuation probability is modeled.",
    fields(vehicle) {
      return [
        ["Crew capacity", formatValue(vehicle.crew.capacity, "people")],
        ["Public crew-layout note", vehicle.crew.layout],
        ["Evacuation time / route", "Unknown — no verified vehicle-specific evacuation-time data is included."],
      ];
    },
  },
};

function classifyEvidence(value) {
  const text = String(value).toLowerCase();
  if (isUnknown(value) || text.includes("unknown —")) return "unknown";
  if (/(not confirmed|not public|not consistently|varies|configuration-dependent|not established|limited|classified|not universal)/.test(text)) return "partial";
  return "documented";
}

function assessmentMarkup(vehicle, scenarioKey, intensity, duration) {
  const scenario = scenarios[scenarioKey];
  const fields = scenario.fields(vehicle);
  const states = fields.map(([, value]) => classifyEvidence(value));
  const totalKnown = states.filter((state) => state !== "unknown").length;
  const status = totalKnown === 0 ? "unknown" : states.includes("partial") ? "partial" : "documented";
  const statusLabel = status === "unknown" ? "No matched data" : status === "partial" ? "Qualified evidence" : "Features documented";
  return `<div class="assessment-header"><div><p class="eyebrow">EVIDENCE REVIEW / ${escapeHtml(vehicle.country.toUpperCase())}</p>
    <h2>${escapeHtml(scenario.title)}</h2><p class="assessment-context">${escapeHtml(vehicle.name)} · ${escapeHtml(intensity)} scenario · ${duration} min input</p></div>
    <span class="evidence-status ${status}">${statusLabel}</span></div>
    <p class="assessment-context">${escapeHtml(scenario.description)}</p>
    <div class="evidence-list">${fields.map(([label, text], index) => {
      const state = states[index];
      const stateLabel = state === "unknown" ? "Unknown" : state === "partial" ? "Qualified" : "Documented";
      return `<div class="evidence-row"><b>${escapeHtml(label)}<br><span class="fine-print">${stateLabel}</span></b><p>${escapeHtml(text)}</p></div>`;
    }).join("")}</div>
    <p class="fine-print">This is a qualitative database-coverage check, not an effectiveness score, survival probability or prediction of real-world vehicle response.</p>`;
}

export function initSimulator(vehicles) {
  const select = byId("scenario-vehicle");
  vehicles.forEach((vehicle) => select.add(new Option(`${vehicle.name} — ${vehicle.country}`, vehicle.id)));
  let latest = null;
  const duration = byId("scenario-duration");
  const durationValue = byId("duration-value");
  duration.addEventListener("input", () => { durationValue.value = `${duration.value} min`; });
  durationValue.value = `${duration.value} min`;

  byId("scenario-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const vehicle = vehicles.find((entry) => entry.id === select.value);
    if (!vehicle) return;
    const scenarioKey = byId("scenario-type").value;
    const intensity = byId("scenario-intensity").value;
    const minutes = Number(duration.value);
    byId("assessment-result").innerHTML = assessmentMarkup(vehicle, scenarioKey, intensity, minutes);
    latest = { vehicle, scenarioKey, intensity, duration: minutes };
  });
  return {
    getLatest: () => latest,
    getVehicles: () => vehicles,
  };
}

export function environmentReportMarkup(latest) {
  if (!latest) return `<p class="subheading">No environmental evidence assessment has been run in this session.</p>`;
  const scenario = scenarios[latest.scenarioKey];
  const fields = scenario.fields(latest.vehicle);
  return `<h2 class="report-title">Environmental evidence summary</h2>
    <p class="report-subtitle">${escapeHtml(latest.vehicle.name)} · ${escapeHtml(latest.vehicle.country)} · ${escapeHtml(scenario.title)} · ${escapeHtml(latest.intensity)} input · ${latest.duration} min</p>
    <section class="report-section"><h3>Public-source evidence</h3><ul>${fields.map(([label, value]) => `<li><b>${escapeHtml(label)}:</b> ${escapeHtml(value)}</li>`).join("")}</ul>
    <p class="fine-print">${escapeHtml(scenario.description)}</p></section>
    <section class="report-section"><h3>Interpretation boundary</h3><p class="fine-print">The input values are scenario descriptors only. No risk percentage, survival probability, environmental threshold or vehicle response is calculated.</p></section>
    <section class="report-section"><h3>Source references</h3><ul class="source-list">${latest.vehicle.sources.map((source) => `<li><a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.title)}</a></li>`).join("")}</ul></section>`;
}
