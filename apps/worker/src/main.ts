import "./otel.js";
import { startMtcWorker } from "./mtc-worker.js";
import { startEnergyWorker } from "./energy-worker.js";

console.log("Jazzu worker starting (M5) — registering: mtc-gen, energy-attrib");
startMtcWorker();
startEnergyWorker();
console.log("Workers registered. Awaiting jobs.");

// Keep process alive — workers handle their own lifecycle.
setInterval(() => {}, 1 << 30);
