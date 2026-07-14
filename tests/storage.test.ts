import { describe, expect, it } from "vitest";
import { sanitizeFilename } from "../src/core/storage.js";

describe("sanitizeFilename", () => {
  it("removes unsafe characters and keeps descriptive text", () => {
    expect(sanitizeFilename("Exp. 123/2024: Resolucion N° 5.pdf")).toBe(
      "Exp. 123-2024 Resolucion N 5.pdf"
    );
  });

  it("returns a fallback when the value has no usable characters", () => {
    expect(sanitizeFilename("////")).toBe("document");
  });
});
