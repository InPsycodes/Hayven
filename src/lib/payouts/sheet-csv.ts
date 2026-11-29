/**
 * CSV for the manual payout sheet (pure, so it can be unit-tested). Cells are
 * quoted, and any cell that a spreadsheet would read as a formula (starting
 * =, +, -, @, tab or carriage return) is prefixed with an apostrophe: names
 * come from therapists and clinics, and this file is opened in Excel.
 */

export interface PayoutSheetRow {
  payee: string;
  therapist: string;
  accountName: string;
  bankName: string;
  bankCode: string;
  accountNumber: string;
  amountNaira: number;
  items: number;
  narration: string;
}

export const PAYOUT_SHEET_HEADER = [
  "Payee",
  "Therapist",
  "Account name",
  "Bank",
  "Bank code",
  "Account number",
  "Amount (NGN)",
  "Items",
  "Narration",
];

export function csvCell(value: string | number): string {
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function payoutSheetCsv(rows: PayoutSheetRow[]): string {
  const lines = [PAYOUT_SHEET_HEADER.map(csvCell).join(",")];
  for (const r of rows) {
    lines.push(
      [r.payee, r.therapist, r.accountName, r.bankName, r.bankCode, r.accountNumber, r.amountNaira, r.items, r.narration]
        .map(csvCell)
        .join(",")
    );
  }
  // CRLF and a BOM so Excel on Windows opens it as UTF-8 with names intact.
  return `﻿${lines.join("\r\n")}\r\n`;
}
