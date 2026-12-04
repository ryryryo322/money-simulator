import type { FurusatoInputs } from "@/types/furusato";

interface FurusatoResult {
  limit: number;
  deduction: number;
  benefit: number;
  incomeTaxRefund: number;
  residentBasicFormula: number;
  residentSpecialFormula: number;
  residentTaxRefund: number;
  residentTaxCreditLimited: boolean;
  isOver: boolean;
}

function calcKyuyoDeduction(income: number): number {
  if (income <= 220) return 74;
  if (income <= 360) return income * 0.3 + 8;
  if (income <= 660) return income * 0.2 + 44;
  if (income <= 850) return income * 0.1 + 110;
  return 195;
}

function calcIncomeTaxBasicDeduction(totalIncome: number): number {
  if (totalIncome <= 489) return 104;
  if (totalIncome <= 655) return 67;
  if (totalIncome <= 2350) return 62;
  if (totalIncome <= 2400) return 48;
  if (totalIncome <= 2450) return 32;
  if (totalIncome <= 2500) return 16;
  return 0;
}

function getIncomeTaxBracket(taxableIncome: number): { rate: number; quickDeduction: number } {
  if (taxableIncome <= 0) return { rate: 0, quickDeduction: 0 };
  if (taxableIncome <= 195) return { rate: 0.05, quickDeduction: 0 };
  if (taxableIncome <= 330) return { rate: 0.10, quickDeduction: 9.75 };
  if (taxableIncome <= 695) return { rate: 0.20, quickDeduction: 42.75 };
  if (taxableIncome <= 900) return { rate: 0.23, quickDeduction: 63.6 };
  if (taxableIncome <= 1800) return { rate: 0.33, quickDeduction: 153.6 };
  if (taxableIncome <= 4000) return { rate: 0.40, quickDeduction: 279.6 };
  return { rate: 0.45, quickDeduction: 479.6 };
}

function calcIncomeTax(taxableIncome: number): number {
  const taxableIncomeRounded = Math.floor(Math.max(0, taxableIncome) * 10) / 10;
  const { rate, quickDeduction } = getIncomeTaxBracket(taxableIncomeRounded);
  return Math.max(0, taxableIncomeRounded * rate - quickDeduction);
}

function roundMan(value: number): number {
  return Math.round(value * 10) / 10;
}

function floorMan(value: number): number {
  return Math.floor((value + 1e-9) * 10) / 10;
}

export function calcFurusato(inp: FurusatoInputs): FurusatoResult {
  const { incomeType, income, expense, blueReturn, dependents, hasSpouse, hasDisability, donation } = inp;
  let totalIncome: number;
  let socialInsurance: number;

  if (incomeType === "employee") {
    totalIncome = Math.max(0, income - calcKyuyoDeduction(income));
    socialInsurance = income * 0.147;
  } else {
    const businessIncome = Math.max(0, income - expense);
    totalIncome = Math.max(0, businessIncome - blueReturn);
    socialInsurance = Math.min(totalIncome * 0.10 + 5, 87) + 20.4;
  }

  const incomeTaxDeductions = calcIncomeTaxBasicDeduction(totalIncome) + dependents * 38
    + (hasSpouse ? 38 : 0) + (hasDisability ? 27 : 0) + socialInsurance;
  const residentTaxDeductions = 43 + dependents * 33 + (hasSpouse ? 33 : 0)
    + (hasDisability ? 26 : 0) + socialInsurance;
  const taxableIncome = Math.max(0, totalIncome - incomeTaxDeductions);
  const residentTaxableIncome = Math.max(0, totalIncome - residentTaxDeductions);
  const residentTaxIncomeLevy = residentTaxableIncome * 0.10;
  const marginalRate = getIncomeTaxBracket(taxableIncome).rate;

  const calculateRefunds = (donationAmount: number) => {
    const donationAfterSelfBurden = Math.max(0, donationAmount - 0.2);
    const incomeDonationBase = Math.min(donationAfterSelfBurden, totalIncome * 0.4);
    const residentDonationBase = Math.min(donationAfterSelfBurden, totalIncome * 0.3);

    const taxBeforeDonation = calcIncomeTax(taxableIncome) * 1.021;
    const taxAfterDonation = calcIncomeTax(Math.max(0, taxableIncome - incomeDonationBase)) * 1.021;
    const incomeTaxRefund = Math.min(taxBeforeDonation, Math.max(0, taxBeforeDonation - taxAfterDonation));
    const residentBasicFormula = residentDonationBase * 0.10;
    const residentSpecialFormula = Math.min(
      donationAfterSelfBurden * (0.90 - marginalRate * 1.021),
      residentTaxIncomeLevy * 0.20,
    );
    const residentTaxCreditFormula = residentBasicFormula + residentSpecialFormula;
    const residentTaxRefund = Math.min(residentTaxIncomeLevy, residentTaxCreditFormula);
    const totalRefund = Math.min(
      donationAfterSelfBurden,
      incomeTaxRefund + residentTaxRefund,
    );

    return {
      incomeTaxRefund,
      residentBasicFormula,
      residentSpecialFormula,
      residentTaxRefund,
      residentTaxCreditLimited: residentTaxCreditFormula > residentTaxIncomeLevy,
      totalRefund,
    };
  };

  let low = 0;
  let high = Math.max(100, totalIncome * 2 + 0.2);
  for (let i = 0; i < 60; i++) {
    const middle = (low + high) / 2;
    const refunds = calculateRefunds(middle);
    if (middle - refunds.totalRefund <= 0.2 + 1e-9) low = middle;
    else high = middle;
  }

  const refunds = calculateRefunds(donation);
  return {
    limit: floorMan(low),
    deduction: Math.max(0, donation - refunds.totalRefund),
    benefit: roundMan(refunds.totalRefund),
    incomeTaxRefund: roundMan(refunds.incomeTaxRefund),
    residentBasicFormula: roundMan(refunds.residentBasicFormula),
    residentSpecialFormula: roundMan(refunds.residentSpecialFormula),
    residentTaxRefund: roundMan(refunds.residentTaxRefund),
    residentTaxCreditLimited: refunds.residentTaxCreditLimited,
    isOver: donation > low,
  };
}
