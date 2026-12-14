function roleConfiguration(vehicle) {
  const layout = String(vehicle.crew?.layout ?? "").toLowerCase();
  const capacity = Number(vehicle.crew?.capacity);
  if (!Number.isFinite(capacity) || capacity < 1) return [];

  const roles = [];
  if (layout.includes("commander")) roles.push({ role: "Commander", pattern: /commander/ });
  if (layout.includes("gunner")) roles.push({ role: "Gunner", pattern: /gunner/ });
  if (layout.includes("driver")) roles.push({ role: "Driver", pattern: /driver/ });
  if (capacity >= 4 && /loader in turret|loader in the turret/.test(layout)) roles.push({ role: "Loader", pattern: /loader/ });

  const crew = roles.slice(0, capacity);
  while (crew.length < capacity) crew.push({ role: `Crew member ${crew.length + 1}`, pattern: null });
  return crew;
}

function compartmentFor(role, layout) {
  const text = layout.toLowerCase();
  if (role === "Driver" && /driver in hull/.test(text)) return "Hull (public description)";
  if (["Commander", "Gunner", "Loader"].includes(role) && /turret/.test(text)) return "Turret (public description)";
  return "Unknown — profile does not specify this station";
}

function exposureDescription(environment) {
  const metrics = environment.metrics;
  switch (environment.scenario) {
    case "heat":
      return `Theoretical cabin temperature estimate ${metrics.internalTemperatureEstimateC} °C; comfort indicator ${metrics.crewComfortIndicator}/100.`;
    case "cold":
      return `Cold scenario input; crew heating assumption ${metrics.crewHeatingAssumption}/100. Vehicle-specific heating data remains Unknown.`;
    case "vibration":
      return `Scenario vibration exposure; normalized fatigue indicator ${metrics.mechanicalFatigueIndicator}/100.`;
    case "fire":
      return `Internal-fire scenario; fire-load indicator ${metrics.fireLoadIndicator}/100. No injury model.`;
    case "smoke":
      return `Smoke scenario; visibility indicator ${metrics.visibilityIndicator}/100. No inhalation or injury model.`;
    case "nbc":
      return `NBC scenario; theoretical isolation indicator ${metrics.environmentalIsolationIndicator}/100. No agent dose model.`;
    default:
      return "Mechanical-failure scenario; no injury or evacuation-time model.";
  }
}

function listedProtection(vehicle, scenario) {
  if (scenario === "fire") return [vehicle.protection.fireSuppression, ...vehicle.protection.crewProtectionFeatures];
  if (scenario === "smoke" || scenario === "nbc") return [vehicle.protection.nbcProtection, ...vehicle.protection.crewProtectionFeatures];
  if (scenario === "heat" || scenario === "cold") return [vehicle.protection.crewProtectionFeatures.join(" ")];
  return [vehicle.protection.crewProtectionFeatures.join(" ")];
}

export function buildCrewEntities(vehicle, conditions, environment) {
  const layout = String(vehicle.crew?.layout ?? "Unknown");
  const crewCondition = conditions.find((condition) => condition.id === "crewCompartmentSafety");
  const environmentalExposure = exposureDescription(environment);
  return roleConfiguration(vehicle).map(({ role }) => ({
    id: `${vehicle.id}-${role.toLowerCase().replaceAll(" ", "-")}`,
    role,
    crewPosition: compartmentFor(role, layout),
    compartmentAssignment: compartmentFor(role, layout),
    environmentalExposure,
    availableProtectionSystems: listedProtection(vehicle, environment.scenario),
    emergencyEvacuationAccessibility: "Unknown — detailed egress routes, hatch accessibility and evacuation times are not provided in the source profile.",
    theoreticalSafetyCondition: crewCondition?.currentCondition ?? 100,
    explanation: "This crew entry represents a role and broad station only where the public profile states it. The normalized condition is not a casualty or medical prediction.",
  }));
}

export { roleConfiguration };
