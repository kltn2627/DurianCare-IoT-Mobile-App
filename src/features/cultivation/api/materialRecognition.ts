import type { AgriculturalInput, CreateUserRecordedAgriculturalInputRequest, InputCategory, MaterialRecordSource } from "./cultivationTypes";

export type MaterialSelectionSource = "RECENT" | "SEARCH" | "OCR" | "MANUAL" | "QR" | "BARCODE";

export type RecognizedIngredient = {
  name: string;
  concentration?: number;
  concentrationUnit?: string;
};

export type MaterialRecognitionResult = {
  productName?: string;
  category?: string;
  activeIngredients?: RecognizedIngredient[];
  manufacturer?: string;
  registrationNumber?: string;
  rawText?: string;
  confidence?: number;
};

export type RecognitionReviewDraft = {
  productName: string;
  category: string;
  activeIngredients: Array<{ name: string; concentration: string; concentrationUnit: string }>;
  manufacturer: string;
  ocrConfidence?: number;
  preHarvestIntervalDays: string;
  registrationNumber: string;
  rawText: string;
};

export function createRecognitionReviewDraft(result: MaterialRecognitionResult): RecognitionReviewDraft {
  const categoryLabels: Record<string, string> = { PESTICIDE: "Thuốc BVTV", FERTILIZER: "Phân bón", BIOLOGICAL: "Chế phẩm sinh học", OTHER: "Khác" };
  return {
    productName: result.productName ?? "",
    category: result.category ? categoryLabels[result.category] ?? result.category : "",
    activeIngredients: (result.activeIngredients ?? []).filter((item) => Boolean(item?.name)).map((item) => ({
      name: item.name,
      concentration: item.concentration == null ? "" : String(item.concentration),
      concentrationUnit: item.concentrationUnit ?? "",
    })),
    manufacturer: result.manufacturer ?? "",
    ...(Number.isFinite(result.confidence) ? { ocrConfidence: result.confidence } : {}),
    preHarvestIntervalDays: "",
    registrationNumber: result.registrationNumber ?? "",
    rawText: result.rawText ?? "",
  };
}

const normalizeName = (name: string) => name.normalize("NFKC").trim().replace(/\s+/g, " ");

export function resolveExistingMaterial(productName: string, catalog: AgriculturalInput[]): AgriculturalInput | null {
  const requested = normalizeName(productName);
  if (!requested) return null;
  const usable = catalog.filter((item) => item.status === "VERIFIED" || item.status === "USER_RECORDED");
  const names = (item: AgriculturalInput) => [item.productName, item.tradeName].filter((name): name is string => Boolean(name));
  const exact = usable.filter((item) => names(item).some((name) => normalizeName(name) === requested));
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return null;
  const folded = requested.toLocaleLowerCase("vi");
  const insensitive = usable.filter((item) => names(item).some((name) => normalizeName(name).toLocaleLowerCase("vi") === folded));
  return insensitive.length === 1 ? insensitive[0] : null;
}

export const resolveVerifiedMaterial = resolveExistingMaterial;

function categoryFromRecognition(value: string): InputCategory {
  const normalized = value.trim().toLocaleUpperCase("vi");
  if (normalized === "BIOLOGICAL" || normalized.includes("SINH HỌC")) return "BIOLOGICAL_CONTROL";
  if (normalized === "PESTICIDE" || normalized.includes("THUỐC")) return "CHEMICAL_PESTICIDE";
  if (normalized.includes("HỮU CƠ")) return "ORGANIC_FERTILIZER";
  if (normalized === "FERTILIZER" || normalized.includes("PHÂN")) return "CHEMICAL_FERTILIZER";
  return "OTHER";
}

/** Whole days from 0 to 730 (the server's limit), otherwise undefined. */
export function parsePreHarvestDays(value: string): number | undefined {
  const text = value.trim();
  return /^\d{1,3}$/.test(text) && Number(text) <= 730 ? Number(text) : undefined;
}

/** Without the waiting period a chemical record blocks the harvest check later, so it is asked for up front. */
export function preHarvestDaysError(draft: RecognitionReviewDraft): string {
  if (parsePreHarvestDays(draft.preHarvestIntervalDays) !== undefined) return "";
  if (draft.preHarvestIntervalDays.trim()) return "Số ngày cách ly phải là số nguyên từ 0 đến 730.";
  return categoryFromRecognition(draft.category) === "CHEMICAL_PESTICIDE" ? "Thuốc hóa học cần số ngày cách ly ghi trên nhãn." : "";
}

export function userRecordedMaterialRequest(
  draft: RecognitionReviewDraft,
  source: MaterialRecordSource,
): CreateUserRecordedAgriculturalInputRequest {
  return {
    productName: draft.productName.trim(),
    category: categoryFromRecognition(draft.category),
    manufacturer: draft.manufacturer.trim() || undefined,
    preHarvestIntervalDays: parsePreHarvestDays(draft.preHarvestIntervalDays),
    registrationNumber: draft.registrationNumber.trim() || undefined,
    activeIngredients: draft.activeIngredients.filter((item) => item.name.trim()).map((item) => {
      const concentration = Number(item.concentration);
      return {
        code: item.name.trim().toLocaleUpperCase("vi").replace(/\s+/g, "_"),
        name: item.name.trim(),
        concentration: Number.isFinite(concentration) && concentration >= 0 ? concentration : undefined,
        concentrationUnit: item.concentrationUnit.trim() || undefined,
      };
    }),
    source,
    ocrConfidence: source === "OCR" && Number.isFinite(draft.ocrConfidence) ? draft.ocrConfidence : undefined,
  };
}
