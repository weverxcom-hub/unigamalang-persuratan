import { describe, it, expect } from "vitest";
import { approvalPlan } from "@/lib/approval";
import { draftPlaceholderNumber } from "@/lib/draft-number";

describe("approvalPlan", () => {
  it("allocates a number for a DRAF- placeholder without proof", () => {
    expect(approvalPlan({ number: draftPlaceholderNumber(), fileUrl: null, fileDataUrl: null })).toEqual({
      allocateNumber: true,
      status: "PENDING_PROOF",
    });
  });

  it("keeps an incoming letter's sender number", () => {
    const plan = approvalPlan({ number: "045/DIKTI/XII/2026", fileUrl: null, fileDataUrl: null });
    expect(plan.allocateNumber).toBe(false);
  });

  it("keeps a sisipan number", () => {
    const plan = approvalPlan({ number: "1.1/UNIGA.FEB/SU/XII/2026", fileUrl: null, fileDataUrl: null });
    expect(plan.allocateNumber).toBe(false);
  });

  it("issues straight away when the proof is already attached", () => {
    expect(
      approvalPlan({ number: "045/DIKTI/XII/2026", fileUrl: "https://drive.google.com/file/d/x/view", fileDataUrl: null }).status,
    ).toBe("ISSUED");
    expect(
      approvalPlan({ number: draftPlaceholderNumber(), fileUrl: null, fileDataUrl: "data:application/pdf;base64,AA" }),
    ).toEqual({ allocateNumber: true, status: "ISSUED" });
  });
});
