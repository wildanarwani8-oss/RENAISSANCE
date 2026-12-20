import type { Principal, SessionVerifier } from "../identity/contracts";
import { apiFailure, apiSuccess } from "../../shared/api/response.ts";
import { findLearningExperience } from "../../shared/learning/catalog.ts";
import type { LearningProgressView, SaveLearningProgressInput } from "./progress-repository";

export interface LearningProgressStore {
  list(userId: string): Promise<LearningProgressView[]>;
  save(input: SaveLearningProgressInput): Promise<LearningProgressView>;
}
export interface LearningProgressDependencies {
  readonly verifier: SessionVerifier | null;
  readonly store: LearningProgressStore;
}
const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
async function authenticate(request: Request, verifier: SessionVerifier | null): Promise<Principal | null> {
  if (!verifier) return null;
  return verifier.verify(request);
}
export function createLearningProgressHandlers({ verifier, store }: LearningProgressDependencies) {
  return {
    async GET(request: Request): Promise<Response> {
      let principal: Principal | null;
      try {
        principal = await authenticate(request, verifier);
      } catch {
        return apiFailure("SERVICE_UNAVAILABLE", "Sesi belum dapat diverifikasi. Coba lagi sebentar.", { status: 503 });
      }
      if (!principal || !isUuid(principal.id)) return apiFailure("UNAUTHENTICATED", "Sesi masuk belum tersedia atau tidak valid.", { status: 401 });
      try {
        const items = await store.list(principal.id);
        return apiSuccess({ items, total: items.length });
      } catch {
        return apiFailure("INTERNAL_ERROR", "Progres belajar belum dapat dimuat. Coba lagi sebentar.", { status: 503 });
      }
    },
    async PUT(request: Request): Promise<Response> {
      let principal: Principal | null;
      try {
        principal = await authenticate(request, verifier);
      } catch {
        return apiFailure("SERVICE_UNAVAILABLE", "Sesi belum dapat diverifikasi. Coba lagi sebentar.", { status: 503 });
      }
      if (!principal || !isUuid(principal.id)) return apiFailure("UNAUTHENTICATED", "Sesi masuk belum tersedia atau tidak valid.", { status: 401 });
      let body: unknown;
      try { body = await request.json(); } catch { return apiFailure("BAD_REQUEST", "Format JSON tidak valid.", { status: 400 }); }
      if (!body || typeof body !== "object" || Array.isArray(body)) return apiFailure("BAD_REQUEST", "Data progres tidak valid.", { status: 400 });
      const input = body as Record<string, unknown>;
      if (typeof input.experienceId !== "string" || input.experienceId.length > 120) return apiFailure("BAD_REQUEST", "ID pengalaman belajar tidak valid.", { status: 400 });
      const experience = findLearningExperience(input.experienceId);
      if (!experience) return apiFailure("NOT_FOUND", "Pengalaman belajar tidak ditemukan.", { status: 404 });
      if (!Number.isInteger(input.currentStep) || (input.currentStep as number) < 0 || (input.currentStep as number) >= experience.steps.length) return apiFailure("BAD_REQUEST", "Tahap belajar di luar rentang yang tersedia.", { status: 400 });
      if (input.completed !== undefined && typeof input.completed !== "boolean") return apiFailure("BAD_REQUEST", "Status selesai tidak valid.", { status: 400 });
      const completed = input.completed === true;
      if (completed && input.currentStep !== experience.steps.length - 1) return apiFailure("BAD_REQUEST", "Pengalaman hanya dapat diselesaikan setelah tahap terakhir.", { status: 400 });
      try {
        const saved = await store.save({ userId: principal.id, experienceId: experience.id, currentStep: input.currentStep as number, completed });
        return apiSuccess(saved);
      } catch {
        return apiFailure("INTERNAL_ERROR", "Progres belum dapat disimpan. Coba lagi sebentar.", { status: 503 });
      }
    },
  };
}
