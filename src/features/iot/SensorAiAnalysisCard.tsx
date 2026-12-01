import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { durianTheme } from "@/src/theme/durianTheme";

import { buildAnalysisRequest, requestSensorAnalysis, type SensorAnalysis } from "./sensorAnalysis";
import type { SensorSeries } from "./sensorSeries";

const LEVELS = {
  good: { label: "Ổn định", background: "#e9f3ec", color: "#2E5A44" },
  watch: { label: "Cần theo dõi", background: "#fff6db", color: "#8a6810" },
  warn: { label: "Cần xử lý", background: "#fdecec", color: "#b42318" },
} as const;

/** Button + result card: the AI reads the chart currently on screen. */
export function SensorAiAnalysisCard({ series, rangeLabel, deviceName }: {
  series: SensorSeries;
  rangeLabel: string;
  deviceName: string | null;
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SensorAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Another range or device: the previous reading no longer describes the chart.
  useEffect(() => { setResult(null); setError(null); }, [rangeLabel, deviceName]);

  const analyze = async () => {
    const body = buildAnalysisRequest(series, rangeLabel, deviceName);
    if (!body) { setError("Chưa có dữ liệu trong khoảng thời gian này để phân tích."); return; }
    setBusy(true);
    setError(null);
    try {
      setResult(await requestSensorAnalysis(body));
    } catch (caught) {
      setError(caught instanceof Error && caught.message ? caught.message : "Chưa phân tích được dữ liệu.");
    } finally {
      setBusy(false);
    }
  };

  const level = result ? LEVELS[result.level] : null;
  return (
    <View style={styles.card}>
      <Text style={styles.title}>PHÂN TÍCH DỮ LIỆU BẰNG AI</Text>
      <Text style={styles.hint}>AI đọc biểu đồ đang xem ({rangeLabel}) và đưa ra nhận xét, khuyến nghị.</Text>
      <Pressable accessibilityRole="button" disabled={busy} onPress={analyze} style={[styles.button, busy && { opacity: 0.6 }]}>
        {busy ? <ActivityIndicator color="#fff" size="small" /> : null}
        <Text style={styles.buttonText}>{busy ? "AI đang phân tích…" : result ? "Phân tích lại" : "✦ Phân tích dữ liệu AI"}</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {result && level ? (
        <View style={{ gap: 10 }}>
          <View style={[styles.badge, { backgroundColor: level.background }]}>
            <Text style={[styles.badgeText, { color: level.color }]}>{level.label}</Text>
          </View>
          <Text style={styles.summary}>{result.summary}</Text>
          <Text style={styles.section}>Nhận xét</Text>
          {result.findings.map((item) => <Text key={item} style={styles.item}>• {item}</Text>)}
          <Text style={styles.section}>Khuyến nghị</Text>
          {result.recommendations.map((item) => <Text key={item} style={styles.item}>• {item}</Text>)}
          {result.sources?.length
            ? <Text style={styles.footer}>Tài liệu tham khảo: {result.sources.map((source) => source.replace(/\.(md|pdf|docx|txt)$/i, "")).join(", ")}</Text>
            : null}
          <Text style={styles.footer}>
            {result.generatedBy === "gemini" ? "Phân tích bởi Gemini" : "Phân tích theo ngưỡng canh tác"}
            {series.syntheticCount > 0 ? " · bao gồm dữ liệu bổ sung" : ""}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: "#f4f9f5", borderColor: "#dfe8e0", borderRadius: durianTheme.radius.md, borderWidth: 1, gap: 10, padding: 14 },
  title: { color: "#263a2f", fontSize: 13, fontWeight: "900", letterSpacing: 0.3 },
  hint: { color: "#66756c", fontSize: 12, lineHeight: 17 },
  button: { alignItems: "center", backgroundColor: "#2E5A44", borderRadius: 12, flexDirection: "row", gap: 8, justifyContent: "center", paddingVertical: 12 },
  buttonText: { color: "#fff", fontSize: 14, fontWeight: "800" },
  error: { backgroundColor: durianTheme.colors.warningSoft, borderRadius: 12, color: "#6d5619", fontSize: 12, fontWeight: "700", padding: 10 },
  badge: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 12, fontWeight: "900" },
  summary: { color: "#263a2f", fontSize: 14, fontWeight: "700", lineHeight: 20 },
  section: { color: "#536259", fontSize: 12, fontWeight: "900", marginTop: 4 },
  item: { color: "#3c4a42", fontSize: 13, lineHeight: 19 },
  footer: { color: "#7d8a82", fontSize: 11 },
});
