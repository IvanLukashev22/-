import { describe, expect, it } from "vitest";
import { recommendFollowUpPriority, shiftBusinessDays } from "../src/lib/followup";

describe("shiftBusinessDays", () => {
  it("skips weekends when enabled", () => {
    // Friday
    const friday = new Date("2026-11-27T10:00:00.000Z");
    const result = shiftBusinessDays(friday, 1, true);
    expect(result.getUTCDay()).toBe(1); // Monday
  });

  it("does not skip weekends when disabled", () => {
    const friday = new Date("2026-11-27T10:00:00.000Z");
    const result = shiftBusinessDays(friday, 1, false);
    expect(result.getUTCDay()).toBe(6); // Saturday
  });
});

describe("recommendFollowUpPriority", () => {
  it("marks overdue as critical", () => {
    expect(
      recommendFollowUpPriority({
        overdue: true,
        companyPriority: "MID",
        daysSinceContact: 2,
        hasPositiveReply: false,
      }),
    ).toBe("CRITICAL");
  });

  it("respects company high priority", () => {
    expect(
      recommendFollowUpPriority({
        overdue: false,
        companyPriority: "HIGH",
        daysSinceContact: 2,
        hasPositiveReply: false,
      }),
    ).toBe("HIGH");
  });
});
