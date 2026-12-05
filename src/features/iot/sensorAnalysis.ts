// "Phân tích dữ liệu AI": the AI reads the chart on screen. Same request shape as the Web client
// (`src/lib/iot/analysis.ts`); the backend is POST /api/v1/chat/sensor-analysis on the AI service.
import { authorizedRequest } from "@/src/features/auth/authApi";

import type { SensorChartPoint, SensorSeries } from "./sensorSeries";

export type MetricSummary = {
  key: "temperature" | "humidity" | "soilMoisture";
  label: string;
  unit: string;
  avg: number | null;
  min: number | null;
  max: number | null;
  first: number | null;
  last: number | null;
  count: number;
  simulated: boolean;
};

export type SensorAnalysisRequest = {
  rangeLabel: string;
  deviceName: string | null;
  metrics: MetricSummary[];
  soilStatusCounts: SensorSeries["statusCounts"];
  sampleCount: number;
  syntheticCount: number;
};

export type SensorAnalysis = {
  summary: string;
  level: "good" | "watch" | "warn";
  findings: string[];
  recommendations: string[];
  generatedBy: "gemini" | "rules";
  /** Knowledge-base documents the AI grounded its advice on. */
  sources?: string[];
};

const round1 = (value: number) => Math.round(value * 10) / 10;

function summarize(
  points: SensorChartPoint[],
  key: MetricSummary["key"],
  label: string,
  unit: string,
  measured: (point: SensorChartPoint) => number | null,
  simulated: (point: SensorChartPoint) => number | null,
): MetricSummary | null {
  let usedSimulated = false;
  const values: number[] = [];
  for (const point of points) {
    const real = measured(point);
    const value = real ?? simulated(point);
    if (value === null || !Number.isFinite(value)) continue;
    if (real === null) usedSimulated = true;
    values.push(value);
  }
  if (values.length === 0) return null;
  return {
    key, label, unit,
    avg: round1(values.reduce((sum, value) => sum + value, 0) / values.length),
    min: round1(Math.min(...values)),
    max: round1(Math.max(...values)),
    first: round1(values[0]),
    last: round1(values[values.length - 1]),
    count: values.length,
    simulated: usedSimulated,
  };
}

export function buildAnalysisRequest(series: SensorSeries, rangeLabel: string, deviceName: string | null): SensorAnalysisRequest | null {
  const metrics = [
    summarize(series.points, "temperature", "Nhiệt độ", "°C", (p) => p.temperature, (p) => p.syntheticTemperature),
    summarize(series.points, "humidity", "Độ ẩm không khí", "%", (p) => p.airHumidity, (p) => p.syntheticAirHumidity),
    summarize(series.points, "soilMoisture", "Độ ẩm đất", "%", (p) => p.soilMoisture, (p) => p.syntheticSoilMoisture),
  ].filter((metric): metric is MetricSummary => metric !== null);
  if (metrics.length === 0) return null;
  return {
    rangeLabel, deviceName, metrics,
    soilStatusCounts: series.statusCounts,
    sampleCount: series.sampleCount,
    syntheticCount: series.syntheticCount,
  };
}

export async function requestSensorAnalysis(body: SensorAnalysisRequest): Promise<SensorAnalysis> {
  const response = await authorizedRequest<{ data?: SensorAnalysis }>({
    data: body,
    method: "POST",
    timeout: 45_000,
    url: "/api/v1/chat/sensor-analysis",
  });
  const data = response.data.data;
  if (!data?.summary) throw new Error("Chưa phân tích được dữ liệu. Vui lòng thử lại.");
  return data;
}
