import { describe, it, expect } from "vitest";
import {
  computePayroll,
  computeBatchPayroll,
  SAMPLE_COMPANY_PAYROLL,
} from "../lib/engine/payroll-orchestrator";
import type { EmployeeConfig } from "../lib/types/payroll";

const baseConfig: EmployeeConfig = {
  name: "Ana Lopez",
  position: "Developer",
  salary: 30000,
  periodicity: "mensual",
  seniorityYears: 2,
  vacationDays: 14,
  vacationBonusRate: 0.25,
  christmasBonusDays: 15,
  riskClass: "I",
  zone: "general",
  stateTaxRate: 0.03,
};

describe("Payroll orchestrator", () => {
  it("calcula nomina bruto a neto consistente en las tres periodicidades", () => {
    for (const periodicity of ["mensual", "quincenal", "semanal"] as const) {
      const res = computePayroll({ ...baseConfig, periodicity }, "gross_to_net");
      expect(res.grossSalary).toBe(30000);
      expect(res.netSalary).toBeGreaterThan(0);
      expect(res.netSalary).toBeLessThan(res.grossSalary);
      expect(res.employerCost.totalCost).toBeGreaterThan(res.grossSalary);
      expect(res.employerCost.stateTaxAmount).toBe(900);
      expect(res.telemetry).toBeUndefined();
    }
  });

  it("converge en modo neto a bruto devolviendo telemetria", () => {
    const res = computePayroll({ ...baseConfig, salary: 25000 }, "net_to_gross");
    expect(res.telemetry?.converged).toBe(true);
    expect(Math.abs(res.netSalary - 25000)).toBeLessThan(1);
    expect(res.grossSalary).toBeGreaterThan(25000);
  });

  it("maneja salario cero sin NaN ni costos negativos", () => {
    const res = computePayroll({ ...baseConfig, salary: 0 }, "gross_to_net");
    expect(res.grossSalary).toBe(0);
    expect(res.netSalary).toBe(0);
    expect(res.employerCost.overheadPercentage).toBe(0);
    expect(res.employerCost.socialCostMultiplier).toBe(1);
  });

  it("agrega correctamente totales en computeBatchPayroll", () => {
    const batch = computeBatchPayroll(SAMPLE_COMPANY_PAYROLL);
    expect(batch.totalEmployees).toBe(SAMPLE_COMPANY_PAYROLL.length);
    const sumGross = Math.round(batch.results.reduce((a, r) => a + r.grossSalary, 0) * 100) / 100;
    const sumNet = Math.round(batch.results.reduce((a, r) => a + r.netSalary, 0) * 100) / 100;
    expect(batch.totalGrossPayroll).toBe(sumGross);
    expect(batch.totalNetPaid).toBe(sumNet);
    expect(batch.totalEmployerCost).toBeGreaterThan(batch.totalGrossPayroll);
    expect(batch.averageEffectiveTaxRate).toBeGreaterThan(0);
  });
});
