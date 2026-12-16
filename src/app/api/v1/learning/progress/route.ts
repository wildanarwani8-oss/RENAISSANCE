import { getDatabase } from "@/db/client";
import { createSupabaseIdentityAdapter } from "@/modules/identity/supabase";
import { createLearningProgressHandlers } from "@/modules/learning/progress";
import { listLearningProgress, saveLearningProgress } from "@/modules/learning/progress-repository";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const handlers = createLearningProgressHandlers({
  verifier: createSupabaseIdentityAdapter().sessions,
  store: { list: listLearningProgress, save: saveLearningProgress },
});
export const GET = handlers.GET;
export const PUT = handlers.PUT;
