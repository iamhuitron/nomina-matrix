import { describe, it, expect, vi, beforeEach } from "vitest";
import type * as XlsxModule from "xlsx";
import { computePayroll, computeBatchPayroll } from "../lib/engine/payroll-orchestrator";

const captured: { wb: XlsxModule.WorkBook | null; fileName: string } = { wb: null, fileName: "" };

vi.mock("xlsx", async () => {
  const actual = await vi.importActual<typeof XlsxModule>("xlsx");
  return {
    ...actual,
    writeFile: vi.fn((wb: XlsxModule.WorkBook, fileName: string) => {
      captured.wb = wb;
      captured.fileName = fileName;
    }),
  };
});

import { exportPayrollWorkbook } from "../lib/export/excel-exporter";

describe("Nomina Excel exporter", () => {
  beforeEach(() => {
    captured.wb = null;
    captured.fileName = "";
  });

  it("genera hojas, alinea columna ID en Plantilla Masiva y sanitiza formulas", () => {
    const payroll = computePayroll({
      name: "=SUM(1,2)",
      position: "@Admin",
      salary: 20000,
      periodicity: "mensual",
      seniorityYears: 1,
      vacationDays: 12,
      vacationBonusRate: 0.25,
      christmasBonusDays: 15,
      riskClass: "I",
      zone: "general",
      stateTaxRate: 0.03,
    });
    const batch = computeBatchPayroll([
      {
        id: "EMP-01",
        name: "+Evil",
        position: "-Ops",
        grossSalary: 20000,
        seniorityYears: 1,
        riskClass: "I",
      },
    ]);

    exportPayrollWorkbook(payroll, batch);

    expect(captured.fileName).toMatch(/^Nomina_Matrix_Reporte_\d{4}-\d{2}-\d{2}\.xlsx$/);
    expect(captured.wb?.SheetNames).toEqual([
      "Resumen Salarial",
      "Cargas Patronales",
      "Plantilla Masiva",
    ]);

    const summary = captured.wb!.Sheets["Resumen Salarial"];
    expect(summary["B2"].v).toBe("'=SUM(1,2)");
    expect(summary["B3"].v).toBe("'@Admin");

    const batchSheet = captured.wb!.Sheets["Plantilla Masiva"];
    expect(batchSheet["A2"].v).toBe("EMP-01");
    expect(batchSheet["B2"].v).toBe("'+Evil");
    expect(batchSheet["C2"].v).toBe("'-Ops");
    expect(batchSheet["D2"].v).toBe(batch.results[0].grossSalary);
  });
});
