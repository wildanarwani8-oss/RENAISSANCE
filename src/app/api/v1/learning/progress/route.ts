import { getDatabase } from "@/db/client";
import { getIdentityProviderAdapter } from "@/modules/identity/runtime";
import { createLearningProgressHandlers } from "@/modules/learning/progress";
import { listLearningProgress, saveLearningProgress } from "@/modules/learning/progress-repository";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const handlers = createLearningProgressHandlers({
  verifier: getIdentityProviderAdapter()?.sessions ?? null,
  store: { list: listLearningProgress, save: saveLearningProgress },
});
export const GET = handlers.GET;
export const PUT = handlers.PUT;
