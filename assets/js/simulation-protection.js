const CATEGORY_DEFINITIONS = {
  structuralIntegrity: {
    label: "Structural integrity",
    maximumChange: 45,
    explanation: "Responds to the scenario's modeled structural stress factor.",
  },
  internalFireProtection: {
    label: "Internal fire protection",
    maximumChange: 55,
    explanation: "Responds to the internal-fire load and suppression assumptions.",
  },
  environmentalProtection: {
    label: "Environmental protection",
    maximumChange: 50,
    explanation: "Responds to the scenario's thermal, smoke, NBC or cooling stress factor.",
  },
  crewCompartmentSafety: {
    label: "Crew compartment safety",
    maximumChange: 55,
    explanation: "A normalized compartment-condition indicator; not a crew injury or survivability estimate.",
  },
  mobilityAvailability: {
    label: "Mobility availability",
    maximumChange: 50,
    explanation: "Responds to modeled engine, cold-start, vibration or mobility stress.",
  },
  electricalSystemAvailability: {
    label: "Electrical system availability",
    maximumChange: 45,
    explanation: "Responds to modeled electrical stress and scenario duration.",
  },
  emergencySystemAvailability: {
    label: "Emergency system availability",
    maximumChange: 50,
    explanation: "Responds to scenario stress on modeled emergency and support systems.",
  },
};

const clamp = (value, min = 0, max = 100) => Math.min(max, Math.max(min, value));
const round = (value) => Math.round(value * 10) / 10;

export function buildVehicleConditionModel(initialConditions, environmentalResult) {
  return Object.entries(CATEGORY_DEFINITIONS).map(([key, definition]) => {
    const initialValue = Number(initialConditions[key] ?? 100);
    const stressValue = Number(environmentalResult.stressFactors[key] ?? 0);
    const initial = clamp(Number.isFinite(initialValue) ? initialValue : 100);
    const stressFactor = clamp(Number.isFinite(stressValue) ? stressValue : 0, 0, 1);
    const reduction = stressFactor * definition.maximumChange;
    const current = round(clamp(initial - reduction));
    const result = current >= 75 ? "Indicator maintained"
      : current >= 40 ? "Indicator reduced"
        : "Indicator low";
    const explanation = stressFactor > 0
      ? `${definition.explanation} Initial ${round(initial)}; normalized factor ${round(stressFactor)} × theoretical scale limit ${definition.maximumChange} indicator points = ${round(reduction)} points changed; current ${current}.`
      : `${definition.explanation} No modeled stress change for this category in this scenario; current remains ${current}.`;
    return {
      id: key,
      label: definition.label,
      initialCondition: round(initial),
      currentCondition: current,
      stressFactors: {
        scenario: environmentalResult.scenario,
        normalizedFactor: round(stressFactor),
      },
      simulationResult: result,
      explanation,
    };
  });
}

export function conditionWarning(condition) {
  if (condition.currentCondition < 40) return "Theoretical low-indicator flag";
  if (condition.currentCondition < 75) return "Theoretical reduced-indicator flag";
  return "No threshold flag";
}

export const CONDITION_LABELS = Object.fromEntries(
  Object.entries(CATEGORY_DEFINITIONS).map(([key, definition]) => [key, definition.label]),
);
