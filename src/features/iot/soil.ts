/**
 * Soil probe verdict sent by the sensor firmware (>= 1.4.0); same wording as the Web dashboard.
 * Only "OK" carries a real percentage.
 */
const NOTES: Record<string, string> = {
  UNCALIBRATED: "Chưa hiệu chuẩn",
  NO_SIGNAL: "Không có tín hiệu — kiểm tra dây cảm biến",
  SATURATED: "Đầu dò hở hoặc chưa cắm vào đất",
  UNSTABLE: "Tín hiệu không ổn định — kiểm tra dây cảm biến",
};

/** Text shown instead of a percentage, or null when the reading is valid / from older firmware. */
export function soilSensorNote(status: string | null | undefined): string | null {
  if (!status || status === "OK") return null;
  return NOTES[status] ?? "Không có dữ liệu hợp lệ";
}

/** Same conversion as the Web: dry measured on the station's probe, wet typical for this probe type. */
const SOIL_DRY_RAW = 3390;
const SOIL_WET_RAW = 1200;

/** Approximate percentage from the real signal of a working probe without calibration; null otherwise. */
export function approximateSoilPercent(status: string | null | undefined, raw: number | null | undefined): number | null {
  if (status !== "UNCALIBRATED" || typeof raw !== "number") return null;
  return Math.round(Math.min(100, Math.max(0, ((SOIL_DRY_RAW - raw) / (SOIL_DRY_RAW - SOIL_WET_RAW)) * 100)));
}

/** Note under an approximate percentage: what it means for the soil, and that it is an estimate. */
export function approximateSoilNote(percent: number): string {
  if (percent <= 3) return "Đầu dò đang khô";
  return `Ước tính · ${percent < 60 ? "đất khô" : percent > 85 ? "đất quá ẩm" : "đất đủ ẩm"}`;
}

/** Value for the "Độ ẩm đất" cell: a real percentage, an approximate one, the probe's diagnosis, or a dash. */
export function soilMoistureText(
  soilMoisture: { value: number } | null | undefined,
  soilSensor: { status: string; raw?: number | null } | null | undefined,
): string {
  if (soilMoisture) return `${soilMoisture.value}%`;
  const approximate = approximateSoilPercent(soilSensor?.status, soilSensor?.raw);
  if (approximate !== null) return `≈ ${approximate}%`;
  return soilSensorNote(soilSensor?.status) ?? "—";
}
