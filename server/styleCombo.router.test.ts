import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({
  createStyleComboForUser: vi.fn(),
  deleteStyleComboForUser: vi.fn(),
  getStyleCombosForUser: vi.fn(),
}));

vi.mock("./db", () => ({
  createStyleComboForUser: mocks.createStyleComboForUser,
  deleteStyleComboForUser: mocks.deleteStyleComboForUser,
  getStyleCombosForUser: mocks.getStyleCombosForUser,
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
});
