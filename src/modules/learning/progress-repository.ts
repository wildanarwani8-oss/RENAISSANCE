import { desc, eq, sql } from "drizzle-orm";
import { getDatabase } from "@/db/client";
import { learningProgress } from "@/db/schema";

export interface LearningProgressView {
  readonly experienceId: string;
  readonly currentStep: number;
  readonly status: "in_progress" | "completed";
  readonly completedAt: string | null;
  readonly updatedAt: string;
}
export interface SaveLearningProgressInput {
  readonly userId: string;
  readonly experienceId: string;
  readonly currentStep: number;
  readonly completed: boolean;
}

/**
 * Apply the authenticated owner to this transaction only. PostgreSQL RLS
 * policies read this transaction-local value; it cannot leak through the pool.
 */
async function withUserContext<T>(
  userId: string,
  action: (tx: Parameters<Parameters<ReturnType<typeof getDatabase>["transaction"]>[0]>[0]) => Promise<T>,
): Promise<T> {
  return getDatabase().transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.user_id', ${userId}, true)`);
    return action(tx);
  });
}

export async function listLearningProgress(userId: string): Promise<LearningProgressView[]> {
  const rows = await withUserContext(userId, (tx) =>
    tx.select().from(learningProgress)
      .where(eq(learningProgress.userId, userId))
      .orderBy(desc(learningProgress.updatedAt)),
  );
  return rows.map(row => ({
    experienceId: row.experienceId,
    currentStep: row.currentStep,
    status: row.status as "in_progress" | "completed",
    completedAt: row.completedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function saveLearningProgress(input: SaveLearningProgressInput): Promise<LearningProgressView> {
  const now = new Date();
  const status = input.completed ? "completed" : "in_progress";
  const rows = await withUserContext(input.userId, (tx) =>
    tx.insert(learningProgress).values({
      userId: input.userId,
      experienceId: input.experienceId,
      currentStep: input.currentStep,
      status,
      completedAt: input.completed ? now : null,
      updatedAt: now,
    }).onConflictDoUpdate({
      target: [learningProgress.userId, learningProgress.experienceId],
      set: { currentStep: input.currentStep, status, completedAt: input.completed ? now : null, updatedAt: now },
    }).returning(),
  );
  const row = rows[0];
  if (!row) throw new Error("LEARNING_PROGRESS_WRITE_FAILED");
  return {
    experienceId: row.experienceId,
    currentStep: row.currentStep,
    status: row.status as "in_progress" | "completed",
    completedAt: row.completedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
  };
}
