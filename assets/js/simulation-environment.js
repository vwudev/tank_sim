import { escapeHtml } from "./database.js";

const INTENSITY = { low: 0.35, moderate: 0.65, high: 1 };
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const finite = (value, fallback, min, max) => {
  const number = Number(value);
  return clamp(Number.isFinite(number) ? number : fallback, min, max);
};
const percent = (value) => finite(value, 0, 0, 100) / 100;
const normalizedDuration = (minutes, horizon = 120) => finite(minutes, 0, 0, 240) / horizon;

const slider = (key, label, value, suffix = "index") => ({
  key,
  label,
  type: "range",
  value,
  min: 0,
  max: 100,
  step: 1,
  suffix,
});

const scenarioControls = {
  heat: [
    { key: "ambientC", label: "Ambient temperature", type: "number", value: 45, min: 25, max: 60, step: 1, suffix: "°C" },
    slider("coolingCondition", "Cooling-system condition assumption", 80),
  ],
  cold: [
    { key: "ambientC", label: "Ambient temperature", type: "number", value: -20, min: -40, max: 15, step: 1, suffix: "°C" },
    slider("engineStartupCondition", "Engine-start support assumption", 80),
    slider("crewHeatingCondition", "Crew heating assumption", 50),
  ],
  vibration: [
    { key: "vibrationIntensity", label: "Vibration intensity", type: "range", value: 5, min: 0, max: 10, step: 1, suffix: "/ 10" },
  ],
  fire: [
    { key: "fireSeverity", label: "Fire severity", type: "select", value: "moderate", options: [["incipient", "Incipient"], ["moderate", "Moderate"], ["severe", "Severe"]] },
    slider("detectionCondition", "Fire detection availability assumption", 80),
    slider("suppressionCondition", "Fire suppression availability assumption", 80),
    slider("smokeControlCondition", "Smoke-control availability assumption", 60),
  ],
  smoke: [
    slider("ventilationCondition", "Ventilation condition assumption", 70),
    slider("filtrationCondition", "Air-filtration condition assumption", 70),
    slider("visibilityCondition", "Initial visibility assumption", 100),
  ],
  nbc: [
    slider("protectionSystemCondition", "Protection-system availability assumption", 80),
    slider("filtrationCondition", "Filtration condition assumption", 80),
    slider("sealingIntegrity", "Sealing-integrity assumption", 80),
  ],
  "mechanical-failure": [
    slider("engineAvailability", "Engine availability assumption", 80),
    slider("electricalAvailability", "Electrical-system availability assumption", 80),
    slider("coolingCondition", "Cooling-system condition assumption", 80),
  ],
};

export function renderScenarioControls(scenarioKey) {
  const controls = scenarioControls[scenarioKey] ?? [];
  const target = document.getElementById("scenario-parameters");
  target.innerHTML = `<p class="parameter-heading">SCENARIO PARAMETERS <span>theoretical input</span></p>${controls.map((control) => {
    if (control.type === "select") {
      return `<label class="field"><span>${escapeHtml(control.label)}</span><select data-scenario-param="${control.key}">${control.options.map(([value, label]) => `<option value="${value}" ${control.value === value ? "selected" : ""}>${label}</option>`).join("")}</select></label>`;
    }
    return `<label class="field"><span>${escapeHtml(control.label)} <output data-param-output="${control.key}">${control.value}${control.suffix === "°C" ? " °C" : control.suffix === "/ 10" ? " / 10" : ""}</output></span>
      <input data-scenario-param="${control.key}" type="${control.type}" value="${control.value}" min="${control.min}" max="${control.max}" step="${control.step}"></label>`;
  }).join("")}<p class="fine-print parameter-caveat">Inputs are scenario assumptions, not measured vehicle specifications.</p>`;
  target.querySelectorAll('input[type="range"]').forEach((input) => {
    input.addEventListener("input", () => updateParameterOutput(input));
  });
  target.querySelectorAll('input[type="number"]').forEach((input) => {
    input.addEventListener("input", () => updateParameterOutput(input));
  });
}

function updateParameterOutput(input) {
  const output = document.querySelector(`[data-param-output="${input.dataset.scenarioParam}"]`);
  if (!output) return;
  const suffix = input.dataset.scenarioParam === "ambientC" ? " °C"
    : input.dataset.scenarioParam === "vibrationIntensity" ? " / 10"
      : "";
  output.value = `${input.value}${suffix}`;
}

export function renderInitialConditionControls() {
  const categories = [
    ["structuralIntegrity", "Structural integrity"],
    ["internalFireProtection", "Internal fire protection"],
    ["environmentalProtection", "Environmental protection"],
    ["crewCompartmentSafety", "Crew compartment safety"],
    ["mobilityAvailability", "Mobility availability"],
    ["electricalSystemAvailability", "Electrical system availability"],
    ["emergencySystemAvailability", "Emergency system availability"],
  ];
  document.getElementById("condition-inputs").innerHTML = categories.map(([key, label]) => `
    <label class="condition-input"><span>${label}<output data-condition-output="${key}">100</output></span>
    <input type="range" min="0" max="100" step="1" value="100" data-initial-condition="${key}"></label>`).join("");
  document.querySelectorAll("[data-initial-condition]").forEach((input) => {
    input.addEventListener("input", () => {
      document.querySelector(`[data-condition-output="${input.dataset.initialCondition}"]`).value = input.value;
    });
  });
}

export function readScenarioInputs() {
  const parameters = {};
  document.querySelectorAll("[data-scenario-param]").forEach((input) => {
    parameters[input.dataset.scenarioParam] = input.type === "number" || input.type === "range"
      ? Number(input.value)
      : input.value;
  });
  const initialConditions = {};
  document.querySelectorAll("[data-initial-condition]").forEach((input) => {
    initialConditions[input.dataset.initialCondition] = Number(input.value);
  });
  return {
    vehicleId: document.getElementById("scenario-vehicle").value,
    scenario: document.getElementById("scenario-type").value,
    intensity: document.getElementById("scenario-intensity").value,
    durationMinutes: Number(document.getElementById("scenario-duration").value),
    parameters,
    initialConditions,
  };
}

function noneStress() {
  return {
    structuralIntegrity: 0,
    internalFireProtection: 0,
    environmentalProtection: 0,
    crewCompartmentSafety: 0,
    mobilityAvailability: 0,
    electricalSystemAvailability: 0,
    emergencySystemAvailability: 0,
  };
}

export function calculateEnvironmentalStress(input, progress = 1) {
  const factor = INTENSITY[input.intensity] ?? INTENSITY.moderate;
  const duration = finite(input.durationMinutes, 10, 1, 240) * finite(progress, 1, 0, 1);
  const duration120 = normalizedDuration(duration);
  const stressFactors = noneStress();
  const metrics = {};
  const explanations = [];
  const assumptions = [
    "Initial conditions and component availability controls are user-set normalized assumptions, not vehicle measurements.",
    `Scenario intensity maps to a theoretical multiplier of ${factor}; exposure duration is ${duration} virtual minutes.`,
  ];

  if (input.scenario === "heat") {
    const ambient = finite(input.parameters.ambientC, 45, 25, 60);
    const cooling = percent(input.parameters.coolingCondition ?? 80);
    const timeFactor = normalizedDuration(duration, 120);
    const coolingFactor = 1 - 0.75 * cooling;
    const cabinEstimate = 22 + (ambient - 22) * coolingFactor * timeFactor * factor;
    const heatLoad = clamp((cabinEstimate - 24) / 40);
    const comfort = clamp((100 - Math.max(0, cabinEstimate - 24) * 2.2) / 100) * 100;
    metrics.internalTemperatureEstimateC = round(cabinEstimate);
    metrics.crewComfortIndicator = round(comfort);
    metrics.coolingCondition = round(cooling * 100);
    stressFactors.environmentalProtection = heatLoad;
    stressFactors.crewCompartmentSafety = clamp(heatLoad * (1 - cooling * 0.35));
    stressFactors.electricalSystemAvailability = clamp(heatLoad * 0.25);
    stressFactors.emergencySystemAvailability = clamp(heatLoad * 0.15);
    explanations.push(`Toy temperature relation: 22 + (ambient − 22) × (1 − 0.75 × cooling assumption) × min(duration / 120, 1) × intensity multiplier. This is not a calibrated thermal model.`);
    explanations.push("Crew comfort indicator is a normalized teaching output derived from that illustrative temperature estimate; it is not an exposure or medical threshold.");
  } else if (input.scenario === "cold") {
    const ambient = finite(input.parameters.ambientC, -20, -40, 15);
    const startup = percent(input.parameters.engineStartupCondition ?? 80);
    const heating = percent(input.parameters.crewHeatingCondition ?? 50);
    const coldLoad = clamp((10 - ambient) / 50) * duration120 * factor;
    const engineIndex = clamp(startup * (1 - coldLoad * 0.55));
    const initialElectrical = percent(input.initialConditions.electricalSystemAvailability ?? 100);
    const electricalIndex = clamp(initialElectrical * (1 - coldLoad * 0.45));
    metrics.engineStartupIndicator = round(engineIndex * 100);
    metrics.electricalAvailabilityIndicator = round(electricalIndex * 100);
    metrics.crewHeatingAssumption = round(heating * 100);
    metrics.crewHeatingEvidence = "Vehicle-specific heater performance is Unknown in the source dataset.";
    stressFactors.environmentalProtection = coldLoad;
    stressFactors.crewCompartmentSafety = clamp(coldLoad * (1 - heating * 0.35));
    stressFactors.mobilityAvailability = clamp(coldLoad * (1 - startup * 0.4));
    stressFactors.electricalSystemAvailability = coldLoad * 0.6;
    stressFactors.emergencySystemAvailability = coldLoad * 0.25;
    explanations.push(`Toy relation: cold load = clamp((10 − ambient °C) / 50) × min(duration / 120, 1) × intensity. Engine-start indicator = start assumption × (1 − 0.55 × cold load); electrical indicator = initial electrical condition × (1 − 0.45 × cold load).`);
    explanations.push("Cabin heating is not modeled as an established vehicle feature; the slider is a scenario assumption only.");
  } else if (input.scenario === "vibration") {
    const vibration = finite(input.parameters.vibrationIntensity, 5, 0, 10) / 10;
    const fatigue = clamp(vibration ** 2 * duration120 * factor);
    const equipment = clamp(1 - fatigue * 0.35);
    metrics.mechanicalFatigueIndicator = round(fatigue * 100);
    metrics.equipmentAvailabilityIndicator = round(equipment * 100);
    stressFactors.structuralIntegrity = fatigue * 0.55;
    stressFactors.mobilityAvailability = fatigue * 0.48;
    stressFactors.electricalSystemAvailability = fatigue * 0.4;
    stressFactors.emergencySystemAvailability = fatigue * 0.25;
    explanations.push("Toy fatigue relation: (vibration intensity / 10)² × min(duration / 120, 1) × intensity multiplier.");
    explanations.push("The fatigue and equipment outputs are normalized indicators; no component-specific fatigue life or failure threshold is claimed.");
  } else if (input.scenario === "fire") {
    const severity = { incipient: 0.25, moderate: 0.55, severe: 1 }[input.parameters.fireSeverity] ?? 0.55;
    const fireLoad = clamp(severity * factor * normalizedDuration(duration, 60));
    const detection = percent(input.parameters.detectionCondition ?? 80);
    const suppression = percent(input.parameters.suppressionCondition ?? 80);
    const smokeControl = percent(input.parameters.smokeControlCondition ?? 60);
    const uncontrolled = fireLoad * (1 - suppression * 0.8);
    metrics.fireLoadIndicator = round(fireLoad * 100);
    metrics.detectionAssumption = round(detection * 100);
    metrics.suppressionAssumption = round(suppression * 100);
    metrics.smokeControlAssumption = round(smokeControl * 100);
    metrics.evacuationAssessment = "Crew configuration shown; route accessibility and evacuation time are Unknown.";
    stressFactors.structuralIntegrity = fireLoad * 0.35;
    stressFactors.internalFireProtection = uncontrolled;
    stressFactors.environmentalProtection = fireLoad * (1 - smokeControl * 0.5);
    stressFactors.crewCompartmentSafety = clamp(uncontrolled * (1 - smokeControl * 0.3));
    stressFactors.mobilityAvailability = fireLoad * 0.15;
    stressFactors.electricalSystemAvailability = fireLoad * 0.35;
    stressFactors.emergencySystemAvailability = fireLoad * (1 - detection * 0.25);
    explanations.push(`Toy relation: fire load = severity (${severity}) × intensity × min(duration / 60, 1); uncontrolled load = fire load × (1 − 0.8 × suppression assumption). Detection and smoke-control sliders also affect selected condition categories; they are not confirmed installed-system condition.`);
    explanations.push("Evacuation accessibility is not inferred from generic crew layout; no path or time is predicted.");
  } else if (input.scenario === "smoke") {
    const load = factor * duration120;
    const ventilation = percent(input.parameters.ventilationCondition ?? 70);
    const filtration = percent(input.parameters.filtrationCondition ?? 70);
    const visibilityBase = percent(input.parameters.visibilityCondition ?? 100);
    const exposure = clamp(load * (1 - ventilation * 0.45) * (1 - filtration * 0.6));
    const visibility = clamp(visibilityBase - load * 70);
    metrics.visibilityIndicator = round(visibility * 100);
    metrics.filtrationAssumption = round(filtration * 100);
    metrics.crewEnvironmentIndicator = round((1 - exposure) * 100);
    stressFactors.environmentalProtection = exposure;
    stressFactors.crewCompartmentSafety = exposure;
    stressFactors.emergencySystemAvailability = load * (1 - ventilation * 0.2);
    explanations.push(`Toy relation: smoke load = intensity × min(duration / 120, 1); exposure = smoke load × (1 − 0.45 × ventilation) × (1 − 0.6 × filtration). Visibility indicator = initial visibility − 70 × smoke load. Inputs are normalized assumptions.`);
    explanations.push("NBC filtration references are not treated as proof of smoke concentration limits or safe exposure time.");
  } else if (input.scenario === "nbc") {
    const load = factor * duration120;
    const system = percent(input.parameters.protectionSystemCondition ?? 80);
    const filtration = percent(input.parameters.filtrationCondition ?? 80);
    const sealing = percent(input.parameters.sealingIntegrity ?? 80);
    const barrier = Math.min(system, filtration, sealing);
    const isolation = clamp(barrier - load * 0.35);
    metrics.protectionSystemAssumption = round(system * 100);
    metrics.filtrationAssumption = round(filtration * 100);
    metrics.sealingAssumption = round(sealing * 100);
    metrics.environmentalIsolationIndicator = round(isolation * 100);
    stressFactors.environmentalProtection = load * (1 - barrier);
    stressFactors.crewCompartmentSafety = load * (1 - barrier) * 0.8;
    stressFactors.electricalSystemAvailability = load * (1 - system) * 0.2;
    stressFactors.emergencySystemAvailability = load * (1 - system) * 0.35;
    explanations.push(`Toy relation: isolation indicator = clamp(min(system availability, filtration, sealing) − 0.35 × intensity × min(duration / 120, 1)). Inputs are normalized assumptions.`);
    explanations.push("No agent-specific protection, seal leakage, filter capacity or protection rating is calculated.");
  } else if (input.scenario === "mechanical-failure") {
    const failureLoad = factor * duration120;
    const engine = percent(input.parameters.engineAvailability ?? 80);
    const electrical = percent(input.parameters.electricalAvailability ?? 80);
    const cooling = percent(input.parameters.coolingCondition ?? 80);
    const engineCurrent = clamp(engine - failureLoad * 0.55);
    const electricalCurrent = clamp(electrical - failureLoad * 0.4);
    const coolingCurrent = clamp(cooling - failureLoad * 0.35);
    const mobility = clamp(engineCurrent * 0.7 + electricalCurrent * 0.3);
    metrics.engineAvailabilityIndicator = round(engineCurrent * 100);
    metrics.electricalAvailabilityIndicator = round(electricalCurrent * 100);
    metrics.coolingConditionIndicator = round(coolingCurrent * 100);
    metrics.mobilityIndicator = round(mobility * 100);
    stressFactors.structuralIntegrity = failureLoad * 0.12;
    stressFactors.mobilityAvailability = failureLoad * (1 - engine * 0.3);
    stressFactors.electricalSystemAvailability = failureLoad * (1 - electrical * 0.25);
    stressFactors.emergencySystemAvailability = failureLoad * (1 - electrical * 0.35);
    stressFactors.environmentalProtection = failureLoad * (1 - cooling * 0.2);
    explanations.push(`Toy relation: failure load = intensity × min(duration / 120, 1); engine, electrical and cooling indicators subtract 0.55, 0.40 and 0.35 times failure load from their entered assumptions, respectively.`);
    explanations.push("This model does not predict component failure modes, repair time or real mobility performance.");
  }

  return {
    scenario: input.scenario,
    progress: clamp(progress),
    durationMinutes: duration,
    intensity: input.intensity,
    stressFactors,
    metrics,
    explanations,
    assumptions,
    vehicleEvidence: input.vehicleEvidence,
  };
}

function round(value) {
  return Math.round(value * 10) / 10;
}
