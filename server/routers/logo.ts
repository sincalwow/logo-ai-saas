import { TRPCError } from "@trpc/server";
import { nanoid } from "nanoid";
import { z } from "zod";
import { createGenerationRequest, getGenerationRequest, getLogoGenerationsByRequest, getLogoHistoryForUser, getUserUsageStats, saveLogoGenerationRecords, setLogoSavedState, updateGenerationRequestStatus } from "../db";
import { createLogoArchive } from "../archiveExport";
import { expandLogoPrompt, generateLogoCandidates } from "../logoGenerator";
import { protectedProcedure, router } from "../_core/trpc";

const MONTHLY_GENERATION_LIMIT = 24;

const logoBriefSchema = z.object({
  brandName: z.string().trim().min(2, "请输入至少 2 个字符的品牌名称。").max(120),
  industry: z.string().trim().min(2, "请输入所属行业。").max(120),
  style: z.string().trim().min(2, "请选择或输入偏好风格。").max(80),
  colorPalette: z.string().trim().min(2, "请输入偏好的配色。").max(160),
  description: z.string().trim().min(8, "请补充至少 8 个字符的创意描述。").max(800),
  clientRequestId: z.string().trim().min(12).max(128).optional(),
});

export const logoRouter = router({
  generate: protectedProcedure.input(logoBriefSchema).mutation(async ({ ctx, input }) => {
    const { clientRequestId, ...brief } = input;
    const requestId = clientRequestId ?? nanoid(16);
    const existingCandidates = clientRequestId ? await getLogoGenerationsByRequest(ctx.user.id, requestId) : [];
    if (existingCandidates.length > 0) {
      return {
        requestId,
        expandedPrompt: existingCandidates[0].expandedPrompt,
        candidates: existingCandidates,
        reusedExistingResult: true,
      };
    }

    const usage = await getUserUsageStats(ctx.user.id, MONTHLY_GENERATION_LIMIT);
    if (usage.remaining <= 0) {
      throw new TRPCError({ code: "FORBIDDEN", message: "本月生成额度已用尽，请下月再试。" });
    }

    const existingRequest = await getGenerationRequest(ctx.user.id, requestId);
    if (existingRequest?.status === "cancelled") {
      throw new TRPCError({ code: "CONFLICT", message: "该生成任务已取消。请重新提交品牌简报。" });
    }
    if (existingRequest?.status === "processing") {
      throw new TRPCError({ code: "CONFLICT", message: "该生成任务仍在处理中，请稍候。" });
    }
    if (existingRequest) {
      await updateGenerationRequestStatus(ctx.user.id, requestId, "processing");
    } else {
      await createGenerationRequest(ctx.user.id, requestId);
    }

    try {
      const expandedPrompt = await expandLogoPrompt(brief);
      const candidates = await generateLogoCandidates(expandedPrompt);

      if (candidates.length === 0) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "这次出图没有成功完成，请稍后重新生成。",
        });
      }

      const currentRequest = await getGenerationRequest(ctx.user.id, requestId);
      if (currentRequest?.status === "cancelled") {
        throw new TRPCError({ code: "CONFLICT", message: "生成已取消，不会保存任何候选结果。" });
      }

      await saveLogoGenerationRecords(
        candidates.map(candidate => ({
          userId: ctx.user.id,
          requestId,
          ...brief,
          expandedPrompt,
          variant: candidate.variant.label,
          imageUrl: candidate.imageUrl,
          isSaved: false,
        }))
      );
      await updateGenerationRequestStatus(ctx.user.id, requestId, "completed");

      const storedCandidates = await getLogoGenerationsByRequest(ctx.user.id, requestId);

      return {
        requestId,
        expandedPrompt,
        candidates: storedCandidates,
        reusedExistingResult: false,
      };
    } catch (error) {
      const currentRequest = await getGenerationRequest(ctx.user.id, requestId);
      if (currentRequest?.status !== "cancelled") await updateGenerationRequestStatus(ctx.user.id, requestId, "failed");
      throw error;
    }
  }),

  cancel: protectedProcedure.input(z.object({ clientRequestId: z.string().trim().min(12).max(128) })).mutation(async ({ ctx, input }) => {
    const request = await getGenerationRequest(ctx.user.id, input.clientRequestId);
    if (!request || request.status !== "processing") return { success: false };
    await updateGenerationRequestStatus(ctx.user.id, input.clientRequestId, "cancelled");
    return { success: true };
  }),

  exportArchive: protectedProcedure.input(z.object({ logoIds: z.array(z.number().int().positive()).min(2, "请至少选择两个 Logo 导出。").max(20, "一次最多导出 20 个 Logo。") })).mutation(async ({ ctx, input }) => {
    try {
      return await createLogoArchive(ctx.user.id, Array.from(new Set(input.logoIds)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "无法创建 ZIP 导出文件。";
      throw new TRPCError({ code: "BAD_REQUEST", message });
    }
  }),

  history: protectedProcedure
    .input(z.object({ savedOnly: z.boolean().default(false) }).default({ savedOnly: false }))
    .query(({ ctx, input }) => getLogoHistoryForUser(ctx.user.id, input.savedOnly)),

  setSaved: protectedProcedure
    .input(z.object({ logoId: z.number().int().positive(), isSaved: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const updated = await setLogoSavedState(ctx.user.id, input.logoId, input.isSaved);
      if (!updated) {
        throw new TRPCError({ code: "NOT_FOUND", message: "未找到该 Logo，或您没有访问权限。" });
      }
      return { success: true };
    }),
});
