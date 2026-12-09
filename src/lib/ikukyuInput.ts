/**
 * 万円単位の入力を、計算ロジックに渡す円単位の数値へ変換する。
 * 計算関数（calcIkukyu）が受け取る単位は従来どおり「円」のまま。ここは入力欄の表示と変換だけを担当する。
 */

export const YEN_PER_MAN = 10_000;

export interface ManYenParseResult {
  /** 円に変換した値。入力が空・不正なときは null */
  yen: number | null;
  /** 入力が空・不正なときの案内 */
  error: string | null;
  /** 上限を超えたため、上限に丸めたとき true */
  clamped: boolean;
}

/** 全角数字・全角ピリオド・全角カンマを半角にそろえる */
function normalize(text: string): string {
  return text
    .trim()
    .replace(/[０-９]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[．。]/g, ".")
    .replace(/[,，、\s]/g, "");
}

/**
 * 「23」「23.5」などの万円単位の文字列を円に変換する。
 * 小数は文字列のまま分けて計算するので、23.5 → 235,000 のように浮動小数点の誤差が出ない。
 * 0以下・数字以外・空欄は null（error に案内を入れる）。maxMan を超えたときは maxMan に丸めて clamped を true にする。
 */
export function parseManYen(text: string, maxMan: number): ManYenParseResult {
  const normalized = normalize(text);
  if (normalized === "") {
    return { yen: null, error: "金額を入力してください（例：23 や 23.5）。", clamped: false };
  }
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(normalized)) {
    return { yen: null, error: "数字で入力してください（例：23 や 23.5）。", clamped: false };
  }
  const [integerPart = "", fractionPart = ""] = normalized.split(".");
  const yen = Number(integerPart || "0") * YEN_PER_MAN
    + Math.round(Number(`0.${fractionPart || "0"}`) * YEN_PER_MAN);
  if (!Number.isFinite(yen) || yen <= 0) {
    return { yen: null, error: "0より大きい金額を入力してください。", clamped: false };
  }
  const maxYen = maxMan * YEN_PER_MAN;
  if (yen > maxYen) return { yen: maxYen, error: null, clamped: true };
  return { yen, error: null, clamped: false };
}
