import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({
  createStyleComboForUser: vi.fn(),
  deleteStyleComboForUser: vi.fn(),
  getSharedStyleCombo: vi.fn(),
  getStyleComboForUser: vi.fn(),
  getStyleCombosForUser: vi.fn(),
  setStyleComboShare: vi.fn(),
}));

vi.mock("./db", () => ({
  createStyleComboForUser: mocks.createStyleComboForUser,
  deleteStyleComboForUser: mocks.deleteStyleComboForUser,
  getSharedStyleCombo: mocks.getSharedStyleCombo,
  getStyleComboForUser: mocks.getStyleComboForUser,
  getStyleCombosForUser: mocks.getStyleCombosForUser,
  setStyleComboShare: mocks.setStyleComboShare,
}));

import { styleComboRouter } from "./routers/styleCombo";

function createUserContext(userId: number): TrpcContext {
  return {
    user: {
      id: userId,
      openId: `user-${userId}`,
      name: "Test User",
      email: "test@example.com",
      loginMethod: "manus",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("style combo router", () => {
  it("normalizes stored IDs and returns only the calling user's synced combinations", async () => {
    mocks.getStyleCombosForUser.mockResolvedValue([{ id: 3, name: "北欧主视觉", presetIds: '["geometric","unknown"]', createdAt: new Date("2026-01-01") }]);

    const results = await styleComboRouter.createCaller(createUserContext(15)).list();

    expect(mocks.getStyleCombosForUser).toHaveBeenCalledWith(15);
    expect(results[0]).toMatchObject({ id: 3, name: "北欧主视觉", presetIds: ["geometric"] });
  });

  it("persists de-duplicated known presets under the calling user", async () => {
    mocks.createStyleComboForUser.mockResolvedValue({ id: 8, name: "高对比", presetIds: '["brutalist","retro"]', createdAt: new Date() });

    const result = await styleComboRouter.createCaller(createUserContext(18)).create({ name: "高对比", presetIds: ["brutalist", "retro", "brutalist"] });

    expect(mocks.createStyleComboForUser).toHaveBeenCalledWith(18, "高对比", ["brutalist", "retro"]);
    expect(result.presetIds).toEqual(["brutalist", "retro"]);
  });

  it("deletes only a combination belonging to the calling user", async () => {
    mocks.deleteStyleComboForUser.mockResolvedValue(true);

    await expect(styleComboRouter.createCaller(createUserContext(91)).remove({ comboId: 44 })).resolves.toEqual({ success: true });
    expect(mocks.deleteStyleComboForUser).toHaveBeenCalledWith(91, 44);
  });

  it("creates a revocable token only for the calling user's combination", async () => {
    mocks.getStyleComboForUser.mockResolvedValue({ id: 44, name: "高对比", presetIds: '["brutalist"]', createdAt: new Date(), shareToken: null, shareActive: false });
    mocks.setStyleComboShare.mockResolvedValue(true);

    const result = await styleComboRouter.createCaller(createUserContext(91)).setShare({ comboId: 44, enabled: true });

    expect(result.shareActive).toBe(true);
    expect(result.shareToken).toMatch(/^[A-Za-z0-9_-]{16,}$/);
    expect(mocks.setStyleComboShare).toHaveBeenCalledWith(91, 44, true, result.shareToken);
  });

  it("reads shared presets without exposing the owner and imports them for the recipient", async () => {
    const shared = { id: 44, name: "团队主视觉", presetIds: '["geometric","retro"]', createdAt: new Date(), shareToken: "token-for-test-1234", shareActive: true };
    mocks.getSharedStyleCombo.mockResolvedValue(shared);
    mocks.createStyleComboForUser.mockResolvedValue({ ...shared, id: 55, name: "团队主视觉 · 团队共享" });

    const publicResult = await styleComboRouter.createCaller(createUserContext(1)).publicShare({ token: "token-for-test-1234" });
    const imported = await styleComboRouter.createCaller(createUserContext(99)).importShared({ token: "token-for-test-1234" });

    expect(publicResult).toMatchObject({ name: "团队主视觉", presetIds: ["geometric", "retro"] });
    expect(publicResult).not.toHaveProperty("userId");
    expect(mocks.createStyleComboForUser).toHaveBeenCalledWith(99, "团队主视觉 · 团队共享", ["geometric", "retro"]);
    expect(imported.id).toBe(55);
  });
});
