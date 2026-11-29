import { describe, expect, it } from "vitest";
import { assertSafeWebhookUrl } from "@/lib/webhook-url";
import { ApiError } from "@/lib/api";

describe("assertSafeWebhookUrl", () => {
  it("allows public https URLs", () => {
    const url = assertSafeWebhookUrl("https://hooks.example.com/crm");
    expect(url.hostname).toBe("hooks.example.com");
  });

  it("blocks localhost and metadata", () => {
    for (const raw of [
      "http://127.0.0.1/hook",
      "http://localhost:3000/hook",
      "http://169.254.169.254/latest/meta-data/",
      "http://10.0.0.8/internal",
      "http://192.168.1.1/hook",
    ]) {
      expect(() => assertSafeWebhookUrl(raw)).toThrow(ApiError);
    }
  });
});
