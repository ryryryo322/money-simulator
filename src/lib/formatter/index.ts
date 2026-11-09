// ============================================
// 共通の数値変換・丸め処理
// ============================================

/** 万円入力値 → 円（内部計算用） */
export const manToYen = (man: number): number => man * 10000;

/** 円 → 万円数値（内部用） */
export const yenToMan = (yen: number): number => yen / 10000;

/** 異常値ガード（負数・NaN・Infinityを0に） */
export const safeNum = (n: number): number => {
  if (!isFinite(n) || isNaN(n) || n < 0) return 0;
  return n;
};

/** 円単位で四捨五入 */
export const roundYen = (yen: number): number => Math.round(safeNum(yen));
