const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const ts = require("typescript");

function loadAnalysis(requestStub) {
  const source = readFileSync(join(__dirname, "../src/features/iot/sensorAnalysis.ts"), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } });
  const module = { exports: {} };
  new Function("module", "exports", "require", outputText)(module, module.exports, () => ({ authorizedRequest: requestStub }));
  return module.exports;
}

const point = (extra) => ({
  at: "2026-12-01T00:00:00.000Z", airHumidity: null, measuredCount: 1, soilMoisture: null, syntheticAirHumidity: null,
  syntheticCount: 0, syntheticSoilMoisture: null, syntheticTemperature: null, temperature: null, ...extra,
});
const series = (points) => ({ incomplete: false, points, resolution: "raw", sampleCount: points.length,
  statusCounts: { DRY_WARNING: 0, OPTIMAL: 3, WET_WARNING: 0 }, syntheticCount: 2 });

test("summarizes the metrics on screen and flags simulated soil (same as Web)", () => {
  const { buildAnalysisRequest } = loadAnalysis();
  const body = buildAnalysisRequest(series([
    point({ temperature: 28, airHumidity: 80, syntheticSoilMoisture: 70 }),
    point({ temperature: 31, airHumidity: 84, syntheticSoilMoisture: 74 }),
    point({ temperature: 30, airHumidity: 82, soilMoisture: 72 }),
  ]), "7 ngày qua", "Trạm 1");
  assert.deepEqual(body.metrics.map((m) => m.key), ["temperature", "humidity", "soilMoisture"]);
  assert.equal(body.metrics[0].avg, 29.7);
  assert.equal(body.metrics[2].simulated, true);
  assert.equal(buildAnalysisRequest(series([]), "Hôm nay", null), null);
});

test("posts to the AI sensor-analysis route and returns its data", async () => {
  const calls = [];
  const { requestSensorAnalysis } = loadAnalysis(async (config) => {
    calls.push(config);
    return { data: { data: { summary: "Ổn định", level: "good", findings: ["a"], recommendations: ["b"], generatedBy: "rules" } } };
  });
  const result = await requestSensorAnalysis({ rangeLabel: "Hôm nay", deviceName: null, metrics: [], soilStatusCounts: {}, sampleCount: 0, syntheticCount: 0 });
  assert.equal(calls[0].url, "/api/v1/chat/sensor-analysis");
  assert.equal(calls[0].method, "POST");
  assert.equal(result.level, "good");
});
