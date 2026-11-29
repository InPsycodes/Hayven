import { describe, it, expect } from "vitest";

import { csvCell, payoutSheetCsv } from "./sheet-csv";

describe("payout sheet CSV", () => {
  it("quotes every cell and doubles quotes inside", () => {
    expect(csvCell('Ada "Ade" Bello')).toBe('"Ada ""Ade"" Bello"');
    expect(csvCell(15000)).toBe('"15000"');
  });

  it("neutralises cells a spreadsheet would run as a formula", () => {
    expect(csvCell("=HYPERLINK(\"http://x\")")).toBe('"\'=HYPERLINK(""http://x"")"');
    expect(csvCell("+234")).toBe('"\'+234"');
    expect(csvCell("-1")).toBe('"\'-1"');
    expect(csvCell("@SUM(A1)")).toBe('"\'@SUM(A1)"');
  });

  it("keeps account numbers' leading zeros as text", () => {
    expect(csvCell("0690000032")).toBe('"0690000032"');
  });

  it("writes a BOM, a header and one CRLF line per payee", () => {
    const csv = payoutSheetCsv([
      {
        payee: "Ada Bello",
        therapist: "Ada Bello",
        accountName: "ADA BELLO",
        bankName: "Access Bank",
        bankCode: "044",
        accountNumber: "0690000032",
        amountNaira: 12000,
        items: 1,
        narration: "Hayven payout, 1 item",
      },
    ]);
    expect(csv.startsWith("﻿\"Payee\"")).toBe(true);
    expect(csv.split("\r\n").filter(Boolean)).toHaveLength(2);
    expect(csv).toContain('"0690000032","12000","1"');
  });
});
