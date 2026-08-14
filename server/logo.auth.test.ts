import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function createAnonymousContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("logo route authorization", () => {
  it("rejects unauthenticated logo generation before any AI call", async () => {
    const caller = appRouter.createCaller(createAnonymousContext());

    await expect(
      caller.logo.generate({
        brandName: "Nova",
        industry: "Architecture",
        style: "Minimal",
        colorPalette: "Black and white",
        description: "A precise architectural studio for future-facing urban spaces.",
      })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("rejects unauthenticated access to logo history", async () => {
    const caller = appRouter.createCaller(createAnonymousContext());
    await expect(caller.logo.history({ savedOnly: false })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});

