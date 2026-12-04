import { KOKUHO_SHOTOKU_KOJO_YEN } from "@/lib/insurance/kokuho";
import type { TokyoKokuhoInputs, TokyoKokuhoMember } from "@/types/tokyoKokuho";

/** 2026年度料率：東京都保健医療局「特別区国民健康保険料一覧表」 */
interface Ward {
  name: string;
  iryoKintou: number;
  iryoIncome: number;
  iryoMax: number;
  shienKintou: number;
  shienIncome: number;
  shienMax: number;
  kaigoKintou: number;
  kaigoIncome: number;
  kaigoMax: number;
  kodomoKintou: number;
  kodomoKintou18: number;
  kodomoIncome: number;
  kodomoMax: number;
}

// https://www.hokeniryo.metro.tokyo.lg.jp/documents/d/hokeniryo/tokubetuku202605-pdf
export const TOKYO_KOKUHO_WARDS: Ward[] = [
  { name: "千代田区", iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "中央区",   iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "港区",     iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "新宿区",   iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "文京区",   iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "台東区",   iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "墨田区",   iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "江東区",   iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "品川区",   iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "目黒区",   iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0235, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "大田区",   iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "世田谷区", iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "渋谷区",   iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "中野区",   iryoKintou:47100, iryoIncome:0.0803, iryoMax:670000, shienKintou:17400, shienIncome:0.0294, shienMax:260000, kaigoKintou:17700, kaigoIncome:0.0253, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "杉並区",   iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "豊島区",   iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "北区",     iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "荒川区",   iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "板橋区",   iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "練馬区",   iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "足立区",   iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "葛飾区",   iryoKintou:47600, iryoIncome:0.0751, iryoMax:670000, shienKintou:17600, shienIncome:0.0280, shienMax:260000, kaigoKintou:17800, kaigoIncome:0.0243, kaigoMax:170000, kodomoKintou:1800, kodomoKintou18:73, kodomoIncome:0.0027, kodomoMax:30000 },
  { name: "江戸川区", iryoKintou:48900, iryoIncome:0.0783, iryoMax:670000, shienKintou:17400, shienIncome:0.0284, shienMax:260000, kaigoKintou:17400, kaigoIncome:0.0245, kaigoMax:170000, kodomoKintou:1780, kodomoKintou18:90, kodomoIncome:0.0027, kodomoMax:30000 },
];

export interface TokyoKokuhoResult {
  shotokuBase: number;
  kintoLabel: string;
  iryoYen: number;
  shienYen: number;
  kaigoYen: number;
  kodomoYen: number;
  totalYen: number;
  monthlyYen: number;
  limitStatus: "none" | "near" | "reached";
  limitComponents: string[];
}

function kyuyoDeduction(income: number): number {
  if (income <= 190) return 65;
  if (income <= 360) return income * 0.3 + 8;
  if (income <= 660) return income * 0.2 + 44;
  if (income <= 850) return income * 0.1 + 110;
  return 195;
}

function memberIncome(member: TokyoKokuhoMember): number {
  return member.incomeType === "employee"
    ? Math.max(0, member.income - kyuyoDeduction(member.income))
    : Math.max(0, member.income);
}

function getTokyoKintoInfo(
  totalHouseholdIncomeYen: number,
  memberCount: number,
  formerMembers: number,
  wageEarners: number,
): { kintoRate: number; kintoLabel: string } {
  const income = Math.max(0, totalHouseholdIncomeYen);
  const householdMembers = memberCount + Math.max(0, formerMembers);
  const base = 430_000 + Math.max(0, wageEarners - 1) * 100_000;
  if (income <= base) return { kintoRate: 0.3, kintoLabel: "7割軽減" };
  if (income <= base + 310_000 * householdMembers) return { kintoRate: 0.5, kintoLabel: "5割軽減" };
  if (income <= base + 570_000 * householdMembers) return { kintoRate: 0.8, kintoLabel: "2割軽減" };
  return { kintoRate: 1, kintoLabel: "軽減なし" };
}

function cappedCharge(raw: number, cap: number): number {
  return Math.round(Math.min(raw, cap));
}

export function calcTokyoKokuho(inp: TokyoKokuhoInputs): TokyoKokuhoResult {
  const ward = TOKYO_KOKUHO_WARDS.find(item => item.name === inp.ward) ?? TOKYO_KOKUHO_WARDS[0];
  const members = inp.insuredMembers.length ? inp.insuredMembers : [{ age: 35, incomeType: "employee" as const, income: 0 }];
  const memberIncomes = members.map(memberIncome);
  const householdIncomeYen = (memberIncomes.reduce((sum, income) => sum + income, 0)
    + Math.max(0, inp.additionalHouseholdIncome)) * 10_000;
  const shotokuBaseByMember = memberIncomes.map(income =>
    Math.max(0, income * 10_000 - KOKUHO_SHOTOKU_KOJO_YEN)
  );
  const wageEarners = members.filter(member =>
    member.incomeType === "employee" && member.income > 55
  ).length + Math.max(0, inp.additionalHouseholdWageEarners);
  const { kintoRate, kintoLabel } = getTokyoKintoInfo(
    householdIncomeYen,
    members.length,
    inp.formerMembers,
    wageEarners,
  );

  const perCapitaFactor = (member: TokyoKokuhoMember) =>
    kintoRate * (member.age < 6 ? 0.5 : 1);
  const iryoRaw = shotokuBaseByMember.reduce((sum, base) => sum + base * ward.iryoIncome, 0)
    + members.reduce((sum, member) => sum + ward.iryoKintou * perCapitaFactor(member), 0);
  const shienRaw = shotokuBaseByMember.reduce((sum, base) => sum + base * ward.shienIncome, 0)
    + members.reduce((sum, member) => sum + ward.shienKintou * perCapitaFactor(member), 0);
  const kaigoRaw = members.reduce((sum, member, index) =>
    member.age >= 40 && member.age <= 64
      ? sum + shotokuBaseByMember[index] * ward.kaigoIncome + ward.kaigoKintou * perCapitaFactor(member)
      : sum,
  0);
  const kodomoRaw = shotokuBaseByMember.reduce((sum, base) => sum + base * ward.kodomoIncome, 0)
    + members.reduce((sum, member) =>
      sum + (ward.kodomoKintou + (member.age >= 18 ? ward.kodomoKintou18 : 0)) * perCapitaFactor(member),
    0);

  const iryoYen = cappedCharge(iryoRaw, ward.iryoMax);
  const shienYen = cappedCharge(shienRaw, ward.shienMax);
  const kaigoYen = cappedCharge(kaigoRaw, ward.kaigoMax);
  const kodomoYen = cappedCharge(kodomoRaw, ward.kodomoMax);
  const charges = [
    { name: "医療分", amount: iryoYen, cap: ward.iryoMax },
    { name: "後期高齢者支援金分", amount: shienYen, cap: ward.shienMax },
    { name: "介護分", amount: kaigoYen, cap: ward.kaigoMax },
    { name: "子ども・子育て支援金分", amount: kodomoYen, cap: ward.kodomoMax },
  ];
  const reached = charges.filter(charge => charge.amount >= charge.cap).map(charge => charge.name);
  const near = charges.filter(charge => charge.amount >= charge.cap * 0.98 && charge.amount < charge.cap);
  const totalYen = iryoYen + shienYen + kaigoYen + kodomoYen;

  return {
    shotokuBase: Math.round(shotokuBaseByMember.reduce((sum, base) => sum + base, 0) / 10_000 * 10) / 10,
    kintoLabel,
    iryoYen,
    shienYen,
    kaigoYen,
    kodomoYen,
    totalYen,
    monthlyYen: Math.round(totalYen / 12),
    limitStatus: reached.length ? "reached" : near.length ? "near" : "none",
    limitComponents: reached.length ? reached : near.map(charge => charge.name),
  };
}

export function calcTokyoKokuhoExample(ward: Ward, income: number, age: number): number {
  return calcTokyoKokuho({
    ward: ward.name,
    insuredMembers: [{ age, incomeType: "employee", income }],
    additionalHouseholdIncome: 0,
    additionalHouseholdWageEarners: 0,
    formerMembers: 0,
  }).totalYen;
}
