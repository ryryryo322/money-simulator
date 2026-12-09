/**
 * 日本の祝日・営業日の判定（協会けんぽの「10営業日」の目安日を求めるために使う）。
 * 祝日は法律の定めから計算する：固定日、ハッピーマンデー、春分・秋分、振替休日、国民の休日。
 * 春分・秋分の日は 1980〜2099 年に使える近似式。
 */

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => `${String(y).padStart(4, "0")}-${pad(m)}-${pad(d)}`;
const utc = (date: string) => Date.parse(`${date}T00:00:00Z`);
const shift = (date: string, days: number) => {
  const timestamp = utc(date) + days * 86_400_000;
  // 不正な日付や極端な日付では例外を出さず、そのまま返す
  if (!Number.isFinite(timestamp) || Math.abs(timestamp) > 8.64e15) return date;
  return new Date(timestamp).toISOString().slice(0, 10);
};
const weekday = (date: string) => new Date(utc(date)).getUTCDay(); // 0=日

/** その月の第n月曜日 */
function nthMonday(year: number, month: number, n: number): string {
  const first = weekday(ymd(year, month, 1));
  const firstMonday = 1 + ((8 - first) % 7);
  return ymd(year, month, firstMonday + (n - 1) * 7);
}

const cache = new Map<number, Set<string>>();

function holidaysOfYear(year: number): Set<string> {
  const cached = cache.get(year);
  if (cached) return cached;
  const base = new Set<string>();
  const add = (m: number, d: number) => base.add(ymd(year, m, d));
  add(1, 1);
  base.add(nthMonday(year, 1, 2)); // 成人の日
  add(2, 11);
  add(2, 23); // 天皇誕生日（2020年〜）
  const t = year - 1980;
  add(3, Math.floor(20.8431 + 0.242194 * t - Math.floor(t / 4))); // 春分の日
  add(4, 29);
  add(5, 3);
  add(5, 4);
  add(5, 5);
  base.add(nthMonday(year, 7, 3)); // 海の日
  add(8, 11);
  base.add(nthMonday(year, 9, 3)); // 敬老の日
  add(9, Math.floor(23.2488 + 0.242194 * t - Math.floor(t / 4))); // 秋分の日
  base.add(nthMonday(year, 10, 2)); // スポーツの日
  add(11, 3);
  add(11, 23);

  const all = new Set(base);
  // 振替休日：祝日が日曜なら、その後で最初の祝日でない日
  for (const date of base) {
    if (weekday(date) === 0) {
      let next = shift(date, 1);
      while (base.has(next)) next = shift(next, 1);
      all.add(next);
    }
  }
  // 国民の休日：前日と翌日がともに祝日の平日
  for (const date of base) {
    const next = shift(date, 2);
    const between = shift(date, 1);
    if (base.has(next) && !base.has(between) && weekday(between) !== 0) all.add(between);
  }
  cache.set(year, all);
  return all;
}

export function isJapaneseHoliday(date: string): boolean {
  const year = Number(date.slice(0, 4));
  if (!Number.isFinite(year) || year < 1980 || year > 2099) return false; // 春分・秋分の式が使える範囲
  return holidaysOfYear(year).has(date);
}

/** 年末年始（12/29〜1/3）か */
export function isYearEndNewYear(date: string): boolean {
  const md = date.slice(5);
  return md >= "12-29" || md <= "01-03";
}

export interface BusinessDayOptions {
  /** 年末年始（12/29〜1/3）も休みとして数えるか */
  excludeYearEnd: boolean;
}

export function isBusinessDay(date: string, options: BusinessDayOptions): boolean {
  const day = weekday(date);
  if (day === 0 || day === 6) return false;
  if (isJapaneseHoliday(date)) return false;
  if (options.excludeYearEnd && isYearEndNewYear(date)) return false;
  return true;
}

/** その日、またはその日以降で最初の営業日 */
export function onOrNextBusinessDay(date: string, options: BusinessDayOptions): string {
  let d = date;
  for (let i = 0; i < 40 && !isBusinessDay(d, options); i += 1) d = shift(d, 1);
  return d;
}

/** 基準日の翌営業日から数えて n 営業日目の日付 */
export function addBusinessDays(date: string, n: number, options: BusinessDayOptions): string {
  let d = date;
  let count = 0;
  for (let i = 0; i < 400 && count < n; i += 1) {
    d = shift(d, 1);
    if (isBusinessDay(d, options)) count += 1;
  }
  return d;
}
