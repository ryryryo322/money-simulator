import { addDays, type EligibilityAnswer } from "@/lib/ikukyu";

/**
 * 出生後休業支援給付金の「配偶者の育児休業を要件としない場合」の判定。
 * 根拠：厚生労働省「Q&A～育児休業等給付～」Q35・Q37・Q38・Q39・Q44、「育児休業等給付の内容と支給申請手続」
 *
 * 判定結果は、計算ロジックが従来から受け取っている
 * spouseLeaveEligible（配偶者が対象期間に14日以上の育休を取るか）と
 * spouseRequirementException（配偶者の育休を要件としない場合に当たるか）に変換する。
 * calcIkukyu() 側の判定（getSupportEligibility）は変更しない。
 */

export type SpouseWork = "employee" | "self" | "none";

/** 配偶者の働き方から自動判定できないもの（働き方の選択と重複しない例外） */
export interface SpecialCircumstances {
  /** （1）配偶者がいない */
  noSpouse: boolean;
  /** （2）配偶者が対象の子と法律上の親子関係にない */
  noLegalParent: boolean;
  /** （3）本人が配偶者から暴力を受けて別居している（単なる別居・単身赴任・別世帯は含まない） */
  dvSeparation: boolean;
  /** （6）配偶者が産後休業中 */
  spousePostpartum: boolean;
  /** （7）上記以外で、法令上、配偶者が給付の対象となる育児休業をすることができない */
  otherLegal: boolean;
}

export const NO_SPECIAL_CIRCUMSTANCES: SpecialCircumstances = {
  noSpouse: false,
  noLegalParent: false,
  dvSeparation: false,
  spousePostpartum: false,
  otherLegal: false,
};

export const SPECIAL_CIRCUMSTANCE_LABELS: Record<keyof SpecialCircumstances, string> = {
  noSpouse: "配偶者がいない",
  noLegalParent: "配偶者が対象の子と法律上の親子関係にない",
  dvSeparation: "本人が配偶者から暴力を受けて別居している",
  spousePostpartum: "配偶者が産後休業中",
  otherLegal: "その他、法令上、配偶者が育児休業をすることができない",
};

export interface SpouseAnswers {
  work: SpouseWork | "";
  /** 会社員・公務員の配偶者が、対象期間に14日以上の育児休業を取るか */
  employeeLeave: EligibilityAnswer;
  /** 配偶者の育児休業の予定期間（任意。入力すると対象期間内の日数を確認する） */
  spouseLeaveStart: string;
  spouseLeaveEnd: string;
  specials: SpecialCircumstances;
  expectedBirthDate: string;
  actualBirthDate: string;
}

export type SpouseStatus = "satisfied" | "not_satisfied" | "unknown";

export interface SpouseJudgement {
  status: SpouseStatus;
  /** calcIkukyu の spouseLeaveEligible に渡す値 */
  leaveEligible: EligibilityAnswer;
  /** calcIkukyu の spouseRequirementException に渡す値 */
  exception: EligibilityAnswer;
  headline: string;
  cautions: string[];
  /** 配偶者の対象期間（出生日・予定日の早い日〜遅い日から8週間を経過する日の翌日）。日付が不足していれば null */
  window: { start: string; end: string } | null;
  /** 入力された配偶者の育休予定期間のうち、対象期間に含まれる日数（期間が未入力・不正なら null） */
  spouseDaysInWindow: number | null;
  /** 配偶者の育休予定期間の入力に関する案内（終了日が開始日より前など） */
  periodNotice: string | null;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const isIso = (date: string) => {
  if (!ISO.test(date) || !Number.isFinite(Date.parse(`${date}T00:00:00Z`))) return false;
  const year = Number(date.slice(0, 4));
  return year >= 2000 && year <= 2100;
};
const later = (a: string, b: string) => (a > b ? a : b);
const earlier = (a: string, b: string) => (a < b ? a : b);

const COMMON_CAUTION = "出生後休業支援給付金の受給には、本人側の育児休業の取得日数（対象期間内に通算14日以上）など、別の条件もあります。";

/** 配偶者の対象期間（Q35）：早い日〜遅い日から起算して8週間を経過する日の翌日（= 遅い日 + 56日） */
export function spouseWindow(expectedBirthDate: string, actualBirthDate: string): { start: string; end: string } | null {
  const expected = isIso(expectedBirthDate) ? expectedBirthDate : "";
  const actual = isIso(actualBirthDate) ? actualBirthDate : "";
  if (!expected && !actual) return null;
  const dates = [expected, actual].filter(Boolean);
  const start = dates.reduce(earlier);
  const end = addDays(dates.reduce(later), 8 * 7);
  return { start, end };
}

function checkedLabels(specials: SpecialCircumstances): string[] {
  return (Object.keys(SPECIAL_CIRCUMSTANCE_LABELS) as (keyof SpecialCircumstances)[])
    .filter(key => specials[key])
    .map(key => SPECIAL_CIRCUMSTANCE_LABELS[key]);
}

export function judgeSpouseRequirement(answers: SpouseAnswers): SpouseJudgement {
  const window = spouseWindow(answers.expectedBirthDate, answers.actualBirthDate);
  const base = { window, spouseDaysInWindow: null as number | null, periodNotice: null as string | null };

  // 1) 特別な事情（法令上の例外）に当てはまる場合は、働き方にかかわらず配偶者の育休は要件にならない
  const labels = checkedLabels(answers.specials);
  if (labels.length > 0) {
    return {
      ...base,
      status: "satisfied",
      leaveEligible: "unknown",
      exception: "yes",
      headline: `「${labels.join("」「")}」に当てはまるため、配偶者の育児休業取得は要件とされません。`,
      cautions: [
        COMMON_CAUTION,
        "申請時は、配偶者の状況を確認できる書類の添付が必要です。必要な書類は厚生労働省の案内で確認してください。",
      ],
    };
  }

  // 2) 働き方から自動で判定できるもの
  if (answers.work === "self") {
    return {
      ...base,
      status: "satisfied",
      leaveEligible: "unknown",
      exception: "yes",
      headline: "配偶者が個人事業主・フリーランスのため、配偶者の育児休業取得は要件とされません。",
      cautions: [
        COMMON_CAUTION,
        "申請時は、配偶者の直近の所得課税証明書（交付されない場合は非課税証明書）などの添付が必要です。",
      ],
    };
  }
  if (answers.work === "none") {
    return {
      ...base,
      status: "satisfied",
      leaveEligible: "unknown",
      exception: "yes",
      headline: "配偶者が無職・専業主婦（夫）のため、配偶者の育児休業取得は要件とされません。",
      cautions: [
        COMMON_CAUTION,
        "申請時は、配偶者の直近の所得課税証明書などで収入がないことを確認します。給与収入が記載されている場合は、出生日の翌日時点で退職していることを示す書類も必要です。",
      ],
    };
  }

  // 3) 会社員・公務員：配偶者が対象期間に14日以上の育児休業を取るかで判定
  if (answers.work === "employee") {
    if (answers.employeeLeave === "yes") {
      const startOk = isIso(answers.spouseLeaveStart);
      const endOk = isIso(answers.spouseLeaveEnd);
      if (!startOk && !endOk) {
        return {
          ...base,
          status: "unknown",
          leaveEligible: "unknown",
          exception: "unknown",
          headline: "配偶者の育児休業の予定期間が未入力のため、要件を満たすかどうか未確定です。",
          cautions: [COMMON_CAUTION, "配偶者の育休の開始日と終了日を入力すると、対象期間内の日数で判定します。"],
        };
      }
      if (!startOk || !endOk) {
        return {
          ...base,
          status: "unknown",
          leaveEligible: "unknown",
          exception: "unknown",
          headline: "配偶者の育児休業の開始日と終了日の両方を入力してください。入力が揃うまでは未確定です。",
          cautions: [COMMON_CAUTION],
        };
      }
      if (answers.spouseLeaveEnd < answers.spouseLeaveStart) {
        return {
          ...base,
          status: "unknown",
          leaveEligible: "unknown",
          exception: "unknown",
          periodNotice: "配偶者の育休の終了日は、開始日以降の日付を入力してください。",
          headline: "配偶者の育児休業の期間を確認できないため、未確定です。",
          cautions: [COMMON_CAUTION],
        };
      }
      if (!window) {
        return {
          ...base,
          status: "unknown",
          leaveEligible: "unknown",
          exception: "unknown",
          headline: "出産予定日が入力されていないため、配偶者の対象期間を確認できず、未確定です。",
          cautions: [COMMON_CAUTION],
        };
      }
      const overlapStart = later(answers.spouseLeaveStart, window.start);
      const overlapEnd = earlier(answers.spouseLeaveEnd, window.end);
      const days = overlapEnd < overlapStart
        ? 0
        : Math.round((Date.parse(`${overlapEnd}T00:00:00Z`) - Date.parse(`${overlapStart}T00:00:00Z`)) / 86_400_000) + 1;
      if (days >= 14) {
        return {
          ...base,
          spouseDaysInWindow: days,
          status: "satisfied",
          leaveEligible: "yes",
          exception: "unknown",
          headline: `配偶者が対象期間内に${days}日の育児休業を取る予定のため、配偶者の要件を満たします。`,
          cautions: [COMMON_CAUTION, "配偶者が実際に取得した育児休業の期間で確認されます。"],
        };
      }
      return {
        ...base,
        spouseDaysInWindow: days,
        status: "not_satisfied",
        leaveEligible: "no",
        exception: "no",
        headline: `配偶者の育児休業のうち、対象期間内の日数は${days}日で、14日に届きません。このままでは配偶者の要件を満たしません。`,
        cautions: [
          COMMON_CAUTION,
          "配偶者が育児休業を取得できない法令上の特別な事情がある場合は、下の「該当する特別な事情がある場合」で選んでください。",
        ],
      };
    }
    if (answers.employeeLeave === "no") {
      return {
        ...base,
        status: "not_satisfied",
        leaveEligible: "no",
        exception: "no",
        headline: "配偶者が対象期間に14日以上の育児休業を取らない場合は、原則として配偶者の要件を満たしません。",
        cautions: [
          COMMON_CAUTION,
          "単に仕事が忙しい、会社の都合で休めないというだけでは、例外にはなりません。",
          "配偶者が育児休業を取得できない法令上の特別な事情がある場合は、下の「該当する特別な事情がある場合」で選んでください。",
        ],
      };
    }
    return {
      ...base,
      status: "unknown",
      leaveEligible: "unknown",
      exception: "unknown",
      headline: "配偶者の育児休業の取得予定が決まっていないため、要件を満たすかどうか未確定です。",
      cautions: [COMMON_CAUTION, "決まるまでは、出生後休業支援給付金を金額に含めません。"],
    };
  }

  // 4) 働き方が未選択
  return {
    ...base,
    status: "unknown",
    leaveEligible: "unknown",
    exception: "unknown",
    headline: "配偶者の働き方を選ぶと、配偶者の要件を判定します。それまでは未確定です。",
    cautions: [COMMON_CAUTION],
  };
}
