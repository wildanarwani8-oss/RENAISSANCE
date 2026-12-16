import { desc, eq } from "drizzle-orm";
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
export async function listLearningProgress(userId: string): Promise<LearningProgressView[]> {
  const rows = await getDatabase().select().from(learningProgress)
    .where(eq(learningProgress.userId, userId))
    .orderBy(desc(learningProgress.updatedAt));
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
  const rows = await getDatabase().insert(learningProgress).values({
    userId: input.userId,
    experienceId: input.experienceId,
    currentStep: input.currentStep,
    status,
    completedAt: input.completed ? now : null,
    updatedAt: now,
  }).onConflictDoUpdate({
    target: [learningProgress.userId, learningProgress.experienceId],
    set: { currentStep: input.currentStep, status, completedAt: input.completed ? now : null, updatedAt: now },
  }).returning();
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
