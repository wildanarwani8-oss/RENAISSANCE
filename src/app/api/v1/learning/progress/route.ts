import { getConfiguredIdentityProvider } from "@/modules/identity/provider";
import { createLearningProgressHandlers } from "@/modules/learning/progress";
import { listLearningProgress, saveLearningProgress } from "@/modules/learning/progress-repository";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const identityProvider = getConfiguredIdentityProvider();
const handlers = createLearningProgressHandlers({
  verifier: identityProvider?.sessions ?? { verify: async () => null },
  store: { list: listLearningProgress, save: saveLearningProgress },
});
export const GET = handlers.GET;
export const PUT = handlers.PUT;
