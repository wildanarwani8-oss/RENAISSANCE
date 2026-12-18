import { apiFailure } from "@/shared/api/response";
import { isIdentityRuntimeEnabled } from "@/modules/identity/activation";
import { getDatabase } from "@/db/client";
import { createSupabaseIdentityAdapter } from "@/modules/identity/supabase";
import { createLearningProgressHandlers } from "@/modules/learning/progress";
import { listLearningProgress, saveLearningProgress } from "@/modules/learning/progress-repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function disabled(): Response {
  const response = apiFailure("IDENTITY_DISABLED", "Login, sesi, dan sinkronisasi progres belum diaktifkan.", { status: 503 });
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function activeHandlers() {
  return createLearningProgressHandlers({
    verifier: createSupabaseIdentityAdapter().sessions,
    store: { list: listLearningProgress, save: saveLearningProgress },
  });
}

export async function GET(request: Request): Promise<Response> {
  if (!isIdentityRuntimeEnabled()) return disabled();
  return activeHandlers().GET(request);
}

export async function PUT(request: Request): Promise<Response> {
  if (!isIdentityRuntimeEnabled()) return disabled();
  return activeHandlers().PUT(request);
}
