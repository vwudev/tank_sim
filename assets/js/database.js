export const UNKNOWN = "Unknown";

export async function loadDatabase() {
  const response = await fetch("./assets/data/vehicles.json");
  if (!response.ok) {
    throw new Error(`Vehicle database could not be loaded (${response.status}).`);
  }
  const database = await response.json();
  if (!Array.isArray(database.vehicles) || database.vehicles.length !== 10) {
    throw new Error("Vehicle database is invalid: expected ten vehicle profiles.");
  }
  return database;
}

export function isUnknown(value) {
  return value === UNKNOWN || value === null || value === undefined || value === "";
}

export function formatValue(measurement, unit = "") {
  if (isUnknown(measurement)) return UNKNOWN;
  const raw = typeof measurement === "object" && "value" in measurement
    ? measurement.value
    : measurement;
  if (isUnknown(raw)) return UNKNOWN;
  return `${raw}${unit ? ` ${unit}` : ""}`;
}

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

export function measurementNote(measurement) {
  return measurement && typeof measurement === "object" ? measurement.note ?? "" : "";
}

export function statusIsProgramme(category) {
  return category !== "operational";
}
