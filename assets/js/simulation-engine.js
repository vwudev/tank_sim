import {
  calculateEnvironmentalStress,
  readScenarioInputs,
  renderInitialConditionControls,
  renderScenarioControls,
} from "./simulation-environment.js";
import { buildCrewEntities } from "./simulation-crew.js";
import { buildVehicleConditionModel } from "./simulation-protection.js";
import { initSimulationHistory, renderInitialConditions, renderSimulationResults } from "./simulation-results.js";

const SCENARIO_LABELS = {
  heat: "Extreme heat",
  cold: "Extreme cold",
  vibration: "Mechanical vibration",
  fire: "Internal fire",
  smoke: "Smoke exposure",
  nbc: "NBC protection",
  "mechanical-failure": "Mechanical failure",
};

function copyInputs(input) {
  return JSON.parse(JSON.stringify(input));
}

export class SimulationEngine {
  constructor(vehicles, onResult = () => {}) {
    this.vehicles = vehicles;
    this.vehicleById = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle]));
    this.onResult = onResult;
    this.history = initSimulationHistory();
    this.timer = null;
    this.progress = 0;
    this.runInput = null;
    this.latest = null;
    this.paused = false;
    this.completed = false;
    this.tickCount = 0;
    this.totalTicks = 24;
    this.form = document.getElementById("scenario-form");
    this.startButton = document.getElementById("start-simulation");
    this.pauseButton = document.getElementById("pause-simulation");
    this.resetButton = document.getElementById("reset-simulation");
    this.progressBar = document.getElementById("simulation-progress");
    this.status = document.getElementById("simulation-status");
    this.resultTarget = document.getElementById("assessment-result");
    this.initializeControls();
  }

  initializeControls() {
    const vehicleSelect = document.getElementById("scenario-vehicle");
    this.vehicles.forEach((vehicle) => vehicleSelect.add(new Option(`${vehicle.name} — ${vehicle.country}`, vehicle.id)));
    if (this.vehicles.length) vehicleSelect.value = this.vehicles[0].id;
    renderInitialConditionControls();
    renderScenarioControls(document.getElementById("scenario-type").value);
    this.form.addEventListener("submit", (event) => {
      event.preventDefault();
      this.start();
    });
    document.getElementById("scenario-type").addEventListener("change", (event) => {
      if (!this.timer && !this.paused) renderScenarioControls(event.target.value);
    });
    this.pauseButton.addEventListener("click", () => this.pauseOrResume());
    this.resetButton.addEventListener("click", () => this.reset());
  }

  start() {
    if (this.paused) {
      this.resume();
      return;
    }
    if (this.timer) return;
    const rawInput = readScenarioInputs();
    const vehicle = this.vehicleById.get(rawInput.vehicleId);
    if (!vehicle) {
      this.status.textContent = "Select a vehicle before starting.";
      return;
    }
    this.runInput = copyInputs(rawInput);
    this.runInput.vehicleEvidence = {
      fireSuppression: vehicle.protection.fireSuppression,
      nbcProtection: vehicle.protection.nbcProtection,
    };
    this.progress = 0;
    this.tickCount = 0;
    this.completed = false;
    this.paused = false;
    this.setLocked(true);
    this.startButton.disabled = true;
    this.startButton.textContent = "Running…";
    this.pauseButton.disabled = false;
    this.pauseButton.textContent = "Pause";
    this.resetButton.disabled = false;
    this.status.textContent = "Simulation running";
    this.progressBar.value = 0;
    this.renderStep();
    this.timer = window.setInterval(() => this.advance(), 85);
  }

  advance() {
    this.tickCount += 1;
    this.progress = Math.min(1, this.tickCount / this.totalTicks);
    this.renderStep();
    if (this.progress >= 1) this.finish();
  }

  renderStep() {
    const vehicle = this.vehicleById.get(this.runInput.vehicleId);
    const environment = calculateEnvironmentalStress(this.runInput, this.progress);
    const conditions = buildVehicleConditionModel(this.runInput.initialConditions, environment);
    const crew = buildCrewEntities(vehicle, conditions, environment);
    this.latest = {
      vehicle,
      input: this.runInput,
      scenarioLabel: SCENARIO_LABELS[this.runInput.scenario] ?? this.runInput.scenario,
      environment,
      conditions,
      crew,
      progress: this.progress,
    };
    this.resultTarget.innerHTML = renderSimulationResults(this.latest);
    this.progressBar.value = this.progress * 100;
    this.status.textContent = this.progress >= 1 ? "Complete" : `Running · ${Math.round(this.progress * 100)}%`;
  }

  finish() {
    window.clearInterval(this.timer);
    this.timer = null;
    this.completed = true;
    this.paused = false;
    this.setLocked(false);
    this.startButton.disabled = false;
    this.startButton.textContent = "Run again";
    this.pauseButton.disabled = true;
    this.pauseButton.textContent = "Pause";
    this.resetButton.disabled = false;
    this.status.textContent = "Completed · theoretical indicators";
    this.history.save(this.latest);
    this.onResult(this.latest);
  }

  pauseOrResume() {
    if (this.paused) {
      this.resume();
      return;
    }
    if (!this.timer) return;
    window.clearInterval(this.timer);
    this.timer = null;
    this.paused = true;
    this.startButton.disabled = false;
    this.startButton.textContent = "Resume";
    this.pauseButton.textContent = "Paused";
    this.status.textContent = `Paused · ${Math.round(this.progress * 100)}%`;
  }

  resume() {
    if (!this.paused || !this.runInput) return;
    this.paused = false;
    this.startButton.disabled = true;
    this.startButton.textContent = "Running…";
    this.pauseButton.disabled = false;
    this.pauseButton.textContent = "Pause";
    this.status.textContent = "Simulation resumed";
    this.timer = window.setInterval(() => this.advance(), 85);
  }

  reset() {
    if (this.timer) window.clearInterval(this.timer);
    this.timer = null;
    const initialConditions = this.runInput?.initialConditions ?? readScenarioInputs().initialConditions;
    this.progress = 0;
    this.tickCount = 0;
    this.paused = false;
    this.completed = false;
    this.runInput = null;
    this.latest = null;
    this.setLocked(false);
    this.startButton.disabled = false;
    this.startButton.textContent = "Start simulation";
    this.pauseButton.disabled = true;
    this.pauseButton.textContent = "Pause";
    this.resetButton.disabled = true;
    this.progressBar.value = 0;
    this.status.textContent = "Reset to initial conditions";
    this.resultTarget.innerHTML = `<div class="initial-condition-reset"><h2>Simulation reset</h2><p>All condition indicators are back at the entered initial values. Scenario settings remain available for the next run.</p><div class="reset-condition-grid">${renderInitialConditions(initialConditions)}</div></div>`;
    this.onResult(null);
  }

  setLocked(locked) {
    this.form.querySelectorAll("select, input").forEach((input) => { input.disabled = locked; });
  }

  getLatest() {
    return this.latest;
  }
}

export function initSimulationEngine(vehicles, onResult) {
  return new SimulationEngine(vehicles, onResult);
}
