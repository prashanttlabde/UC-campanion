import { describe, expect, it } from "vitest";
import { cn } from "@/lib/cn";

describe("cn", () => {
  it("joins truthy parts only", () => {
    expect(cn("a", false, null, "b")).toBe("a b");
  });
});
