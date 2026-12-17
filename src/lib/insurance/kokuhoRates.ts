import { KOKUHO_MANUAL_DEFAULT } from "@/constants/kokuhoRates";
import {
  KOKUHO_MUNICIPALITIES_BY_YEAR,
  findLegacyMunicipalityByPrefecture,
  findMunicipality,
  findMunicipalityByName,
} from "@/constants/municipalities";
import type { ManualKokuhoInput } from "@/lib/insurance/kokuho";
import type { MunicipalityConfig } from "@/types/municipality";

export interface ResolvedKokuhoMunicipality {
  municipality: MunicipalityConfig;
  usesLegacyData: boolean;
}

export function getKokuhoDataWarning(
  resolved: ResolvedKokuhoMunicipality,
  childSupportMissing: boolean,
): string {
  const warnings: string[] = [];
  if (resolved.usesLegacyData) {
    warnings.push(`登録されている${resolved.municipality.fiscalYear ?? "旧"}年度の旧料率で計算しています。令和8年度の料率ではありません。`);
  }
  if (resolved.municipality.dataCompleteness === "partial" && resolved.municipality.notes) {
    warnings.push(resolved.municipality.notes);
  }
  if (childSupportMissing) {
    warnings.push("子ども・子育て支援金分の料率が未登録のため、合計に含まれていません。");
  }
  return warnings.join(" ");
}

export function resolveMunicipalityByCityName(
  cityName: string,
  manual?: ManualKokuhoInput,
): ResolvedKokuhoMunicipality {
  if (cityName === "manual") {
    if (!manual) {
      throw new Error("手動入力の国保料率が指定されていません。");
    }

    return {
      municipality: {
        municipalityCode: "manual",
        prefecture: "",
        cityName: "手動入力",
        fiscalYear: null,
        calculationMethodLabel: "手動入力の料率による概算",
        medical: {
          incomeRate: manual.manualIryoRate / 100,
          perCapitaYen: manual.manualIryoKintou,
          perHouseholdYen: manual.manualHeitou,
          maxYen: KOKUHO_MANUAL_DEFAULT.iryoMax,
        },
        support: {
          incomeRate: manual.manualShienRate / 100,
          perCapitaYen: manual.manualShienKintou,
          perHouseholdYen: 0,
          maxYen: KOKUHO_MANUAL_DEFAULT.shienMax,
        },
        care: {
          incomeRate: manual.manualKaigoRate / 100,
          perCapitaYen: manual.manualKaigoKintou,
          perHouseholdYen: 0,
          maxYen: KOKUHO_MANUAL_DEFAULT.kaigoMax,
        },
        childSupport: null,
        reductionNote: "手動入力の料率では子ども・子育て支援金分を計算していません。",
        source: "利用者による手動入力",
        sourceUrl: "",
        lastVerified: "",
        dataCompleteness: "partial",
        notes: "手動入力の料率には年度情報・子ども分の料率がありません。",
      },
      usesLegacyData: false,
    };
  }

  const municipality = findMunicipalityByName(cityName);
  if (!municipality) {
    throw new Error(`国保料率が登録されていない自治体です: ${cityName}`);
  }
  return {
    municipality,
    usesLegacyData: municipality.fiscalYear !== null && municipality.fiscalYear < 2026,
  };
}

export function resolveMunicipalityByPrefecture(
  prefecture: string,
): ResolvedKokuhoMunicipality {
  const legacyMunicipality = findLegacyMunicipalityByPrefecture(prefecture);
  if (!legacyMunicipality) {
    throw new Error(`国保料率を解決できません: ${prefecture}`);
  }
  return { municipality: legacyMunicipality, usesLegacyData: true };
}

export function resolveMunicipalityByCode(code: string): ResolvedKokuhoMunicipality {
  const currentMunicipality = findMunicipality(code);
  if (currentMunicipality) return { municipality: currentMunicipality, usesLegacyData: false };

  const legacyMunicipality = Object.values(KOKUHO_MUNICIPALITIES_BY_YEAR)
    .flat()
    .find(municipality => municipality.municipalityCode === code);
  if (!legacyMunicipality) {
    throw new Error(`国保料率が登録されていない自治体コードです: ${code}`);
  }
  return { municipality: legacyMunicipality, usesLegacyData: true };
}
