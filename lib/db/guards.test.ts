import { describe, it, expect } from "vitest";
import { dependencyBlock, allowedDsoIds } from "@/lib/db/guards";

describe("dependencyBlock", () => {
  it("blocks supplier delete when users reference it", () => {
    const msg = dependencyBlock("supplier", "sup-nomos", {
      users: [{ supplierId: "sup-nomos" }, { supplierId: "sup-enpal" }],
      cases: [],
      supplierDsos: [],
    });
    expect(msg).toMatch(/1 user/);
  });

  it("allows supplier delete when nothing references it", () => {
    const msg = dependencyBlock("supplier", "sup-x", {
      users: [{ supplierId: "sup-nomos" }],
      cases: [],
      supplierDsos: [],
    });
    expect(msg).toBeNull();
  });

  it("blocks dso delete when a supplier links it", () => {
    const msg = dependencyBlock("dso", "dso-1", {
      users: [],
      cases: [],
      supplierDsos: [{ supplierId: "s1", dsoId: "dso-1" }],
    });
    expect(msg).toMatch(/supplier/);
  });
});

describe("allowedDsoIds", () => {
  it("returns the dsoIds linked to the supplier", () => {
    const ids = allowedDsoIds("sup-nomos", [
      { supplierId: "sup-nomos", dsoId: "d1" },
      { supplierId: "sup-nomos", dsoId: "d2" },
      { supplierId: "sup-enpal", dsoId: "d3" },
    ]);
    expect(ids).toEqual(["d1", "d2"]);
  });
});
