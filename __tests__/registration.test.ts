import { describe, expect, it } from "vitest";
import { registrationDisabled } from "@/lib/registration";

describe("registrationDisabled", () => {
  it("is closed only when REGISTRATION_DISABLED is exactly 'true'", () => {
    expect(registrationDisabled({ REGISTRATION_DISABLED: "true" })).toBe(true);
  });
  it("stays open when unset or any other value", () => {
    expect(registrationDisabled({})).toBe(false);
    expect(registrationDisabled({ REGISTRATION_DISABLED: "false" })).toBe(false);
    expect(registrationDisabled({ REGISTRATION_DISABLED: "TRUE" })).toBe(false);
  });
});
