import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({ getUserUsageStats: vi.fn() }));
vi.mock("./db", () => ({ getUserUsageStats: mocks.getUserUsageStats }));
import { usageRouter } from "./routers/usage";

const ctx = { user: { id: 21, openId: "usage-user", name: "Usage", email: null, loginMethod: "manus", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: { protocol: "https", headers: {} }, res: {} } as TrpcContext;

describe("usage router", () => {
  it("returns the authenticated user's monthly quota summary", async () => {
    mocks.getUserUsageStats.mockResolvedValue({ monthlyGenerations: 22, monthlyLimit: 24, remaining: 2, isLow: true, daily: [] });
    await expect(usageRouter.createCaller(ctx).summary()).resolves.toMatchObject({ remaining: 2, isLow: true });
    expect(mocks.getUserUsageStats).toHaveBeenCalledWith(21, 24);
  });
});
