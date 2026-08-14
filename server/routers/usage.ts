import { getUserUsageStats } from "../db";
import { protectedProcedure, router } from "../_core/trpc";

export const MONTHLY_GENERATION_LIMIT = 24;

export const usageRouter = router({
  summary: protectedProcedure.query(({ ctx }) => getUserUsageStats(ctx.user.id, MONTHLY_GENERATION_LIMIT)),
});
