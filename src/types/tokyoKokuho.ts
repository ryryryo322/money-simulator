// ============================================
// 東京都 国民健康保険料シミュレーター 型定義
// ============================================

export type TokyoKokuhoIncomeType = "employee" | "freelance";

export interface TokyoKokuhoMember {
  age: number;
  incomeType: TokyoKokuhoIncomeType;
  income: number; // 給与収入または事業所得（万円）
}

/** 東京都国保シミュレーターの入力値 */
export interface TokyoKokuhoInputs {
  ward: string;
  insuredMembers: TokyoKokuhoMember[];
  additionalHouseholdIncome: number; // 国保未加入世帯員等の判定対象所得（万円）
  additionalHouseholdWageEarners: number; // 加入者以外の給与所得者等
  formerMembers: number; // 特定同一世帯所属者の人数
}
