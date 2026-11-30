import { describe, expect, it } from "vitest";

import { describeDealershipScope, formatList } from "./format";

describe("describeDealershipScope", () => {
  it("names a single assigned dealership instead of claiming all three", () => {
    expect(describeDealershipScope(["HSR Layout"])).toBe("for HSR Layout only (your assigned dealership)");
  });

  it("lists several dealerships", () => {
    expect(formatList(["HSR Layout", "Whitefield", "Indiranagar"])).toBe(
      "HSR Layout, Whitefield and Indiranagar",
    );
    expect(describeDealershipScope(["HSR Layout", "Whitefield", "Indiranagar"])).toBe(
      "across HSR Layout, Whitefield and Indiranagar",
    );
  });
});
