import { describe, expect, it } from "vitest";
import { companyStatusLabels, priorityLabels } from "../src/lib/labels";

describe("labels", () => {
  it("has Russian labels for all company statuses", () => {
    expect(companyStatusLabels.NEW_LEAD).toBe("Новый лид");
    expect(companyStatusLabels.WON).toBe("Успешная сделка");
    expect(Object.keys(companyStatusLabels).length).toBeGreaterThanOrEqual(14);
  });

  it("has priority labels", () => {
    expect(priorityLabels.HIGH).toBe("Высокий");
  });
});
