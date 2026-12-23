import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey(),
    identityIssuer: varchar("identity_issuer", { length: 500 }).notNull().default("supabase-auth"),
    identitySubject: varchar("identity_subject", { length: 500 }).notNull(),
    email: varchar("email", { length: 320 }),
    displayName: varchar("display_name", { length: 160 }),
    status: varchar("status", { length: 24 }).notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("users_identity_issuer_subject_uq").on(table.identityIssuer, table.identitySubject),
    index("users_status_idx").on(table.status),
  ],
);

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 100 }).notNull(),
    name: varchar("name", { length: 180 }).notNull(),
    status: varchar("status", { length: 24 }).notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("organizations_slug_uq").on(table.slug),
    index("organizations_status_idx").on(table.status),
  ],
);

export const organizationMemberships = pgTable(
  "organization_memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    role: varchar("role", { length: 64 }).notNull(),
    status: varchar("status", { length: 24 }).notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("organization_memberships_org_user_uq").on(table.organizationId, table.userId),
    index("organization_memberships_user_idx").on(table.userId),
    index("organization_memberships_org_status_idx").on(table.organizationId, table.status),
  ],
);

export const auditEvents = pgTable(
  "audit_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
    actorSubject: varchar("actor_subject", { length: 500 }),
    action: varchar("action", { length: 160 }).notNull(),
    resourceType: varchar("resource_type", { length: 120 }).notNull(),
    resourceId: varchar("resource_id", { length: 180 }),
    ownerType: varchar("owner_type", { length: 24 }).notNull(),
    ownerId: varchar("owner_id", { length: 180 }).notNull(),
    moduleId: varchar("module_id", { length: 120 }).notNull(),
    requestId: varchar("request_id", { length: 120 }).notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  },
  (table) => [
    index("audit_events_occurred_at_idx").on(table.occurredAt),
    index("audit_events_owner_idx").on(table.ownerType, table.ownerId, table.occurredAt),
    index("audit_events_request_id_idx").on(table.requestId),
  ],
);

export type UserRecord = typeof users.$inferSelect;
export type NewUserRecord = typeof users.$inferInsert;
export type OrganizationRecord = typeof organizations.$inferSelect;
export type OrganizationMembershipRecord = typeof organizationMemberships.$inferSelect;
export type AuditEventRecord = typeof auditEvents.$inferSelect;


export const learningProgress = pgTable("learning_progress", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  experienceId: varchar("experience_id", { length: 120 }).notNull(),
  currentStep: integer("current_step").notNull().default(0),
  status: varchar("status", { length: 24 }).notNull().default("in_progress"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("learning_progress_user_experience_uq").on(table.userId, table.experienceId),
  index("learning_progress_user_updated_idx").on(table.userId, table.updatedAt),
  index("learning_progress_experience_idx").on(table.experienceId),
]);
export type LearningProgressRecord = typeof learningProgress.$inferSelect;

export const identitySessions = pgTable("identity_sessions", {
 id: uuid("id").defaultRandom().primaryKey(),
 userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
 providerId: varchar("provider_id", { length: 80 }).notNull(),
 providerIssuer: varchar("provider_issuer", { length: 500 }).notNull(),
 providerSubject: varchar("provider_subject", { length: 500 }).notNull(),
 providerSessionId: varchar("provider_session_id", { length: 500 }),
 credentialDigest: text("credential_digest").notNull().unique(),
 refreshTokenDigest: text("refresh_token_digest").notNull(),
 tokenCiphertext: text("token_ciphertext").notNull(),
 tokenNonce: text("token_nonce").notNull(),
 tokenAuthTag: text("token_auth_tag").notNull(),
 keyVersion: smallint("key_version").notNull().default(1),
 generation: bigint("generation", { mode: "number" }).notNull().default(0),
 stateVersion: bigint("state_version", { mode: "number" }).notNull().default(0),
 refreshState: varchar("refresh_state", { length: 24 }).notNull().default("idle"),
 refreshAttemptId: uuid("refresh_attempt_id"),
 refreshLeaseUntil: timestamp("refresh_lease_until", { withTimezone: true }),
 status: varchar("status", { length: 24 }).notNull().default("active"),
 lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
 createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
 expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
 absoluteExpiresAt: timestamp("absolute_expires_at", { withTimezone: true }).notNull(),
 revokedAt: timestamp("revoked_at", { withTimezone: true }),
 revokeReason: varchar("revoke_reason", { length: 80 }),
}, (table) => [
 index("identity_sessions_user_active_idx").on(table.userId, table.createdAt),
 index("identity_sessions_refresh_lease_idx").on(table.refreshLeaseUntil),
]);
export type IdentitySessionRecord = typeof identitySessions.$inferSelect;


/* AINUN CORE — CORE-01.2 Task & Run Persistence */

export const agentTasks = pgTable(
  "agent_tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerType: varchar("owner_type", { length: 24 }).notNull(),
    ownerId: varchar("owner_id", { length: 180 }).notNull(),
    moduleId: varchar("module_id", { length: 120 }).notNull(),
    requestedBy: uuid("requested_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    objective: text("objective").notNull(),
    context: jsonb("context").$type<Record<string, unknown>>().notNull().default({}),
    status: varchar("status", { length: 24 }).notNull().default("queued"),
    priority: smallint("priority").notNull().default(3),
    idempotencyKey: varchar("idempotency_key", { length: 180 }).notNull(),
    requestFingerprint: varchar("request_fingerprint", { length: 64 }).notNull(),
    deadlineAt: timestamp("deadline_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [
    check("agent_tasks_owner_type_ck", sql`${table.ownerType} IN ('user', 'organization', 'platform')`),
    check("agent_tasks_status_ck", sql`${table.status} IN ('queued', 'running', 'succeeded', 'failed', 'cancelled')`),
    check("agent_tasks_priority_ck", sql`${table.priority} BETWEEN 1 AND 5`),
    uniqueIndex("agent_tasks_idempotency_uq").on(
      table.ownerType, table.ownerId, table.moduleId, table.idempotencyKey,
    ),
    index("agent_tasks_owner_status_created_idx").on(
      table.ownerType, table.ownerId, table.status, table.createdAt,
    ),
  ],
);

export type AgentTaskRecord = typeof agentTasks.$inferSelect;
export type NewAgentTaskRecord = typeof agentTasks.$inferInsert;

export const agentRuns = pgTable(
  "agent_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    taskId: uuid("task_id").notNull().references(() => agentTasks.id, { onDelete: "restrict" }),
    agentId: varchar("agent_id", { length: 120 }).notNull(),
    status: varchar("status", { length: 24 }).notNull().default("queued"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    cancelRequestedAt: timestamp("cancel_requested_at", { withTimezone: true }),
    version: integer("version").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("agent_runs_status_ck", sql`${table.status} IN ('queued', 'running', 'succeeded', 'failed', 'cancelled')`),
    check("agent_runs_version_ck", sql`${table.version} >= 0`),
    index("agent_runs_task_created_idx").on(table.taskId, table.createdAt),
    index("agent_runs_status_created_idx").on(table.status, table.createdAt),
  ],
);

export type AgentRunRecord = typeof agentRuns.$inferSelect;
export type NewAgentRunRecord = typeof agentRuns.$inferInsert;

export const agentRunAttempts = pgTable(
  "agent_run_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    runId: uuid("run_id").notNull().references(() => agentRuns.id, { onDelete: "restrict" }),
    attemptNumber: integer("attempt_number").notNull(),
    status: varchar("status", { length: 24 }).notNull().default("running"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    errorCode: varchar("error_code", { length: 64 }),
    errorMessage: text("error_message"),
    retryable: boolean("retryable").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("agent_run_attempts_number_ck", sql`${table.attemptNumber} > 0`),
    check("agent_run_attempts_status_ck", sql`${table.status} IN ('running', 'succeeded', 'failed', 'cancelled')`),
    uniqueIndex("agent_run_attempts_run_number_uq").on(table.runId, table.attemptNumber),
    index("agent_run_attempts_run_created_idx").on(table.runId, table.createdAt),
  ],
);

export type AgentRunAttemptRecord = typeof agentRunAttempts.$inferSelect;
export type NewAgentRunAttemptRecord = typeof agentRunAttempts.$inferInsert;
