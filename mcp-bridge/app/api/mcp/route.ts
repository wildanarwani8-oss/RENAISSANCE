import { timingSafeEqual } from "node:crypto";
import { createMcpHandler } from "mcp-handler";
import { z } from "zod";

const PROJECT_SLUG =
  process.env.CIRCLECI_PROJECT_SLUG ?? "gh/wildanarwani8-oss/RENAISSANCE";
const API_BASE = "https://circleci.com/api/v2";
const API_V3_BASE = "https://circleci.com/api/v3";

function bearerMatches(request: Request): boolean {
  const expected = process.env.MCP_ACCESS_TOKEN;
  const header = request.headers.get("authorization");
  if (!expected || !header?.startsWith("Bearer ")) return false;

  const supplied = header.slice("Bearer ".length);
  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(supplied);
  return (
    expectedBytes.length === suppliedBytes.length &&
    timingSafeEqual(expectedBytes, suppliedBytes)
  );
}

function projectPath(): string {
  return PROJECT_SLUG.split("/").map(encodeURIComponent).join("/");
}

async function circleCiGet(path: string): Promise<unknown> {
  const token = process.env.CIRCLECI_API_TOKEN;
  if (!token) throw new Error("CircleCI API credentials are not configured.");

  const response = await fetch(`${API_BASE}${path}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`CircleCI API returned HTTP ${response.status}.`);
  }

  return response.json();
}

async function circleCiGetV3(path: string): Promise<unknown> {
  const token = process.env.CIRCLECI_API_TOKEN;
  if (!token) throw new Error("CircleCI API credentials are not configured.");

  const response = await fetch(`${API_V3_BASE}${path}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`CircleCI API returned HTTP ${response.status}.`);
  }

  return response.json();
}

async function circleCiGetText(path: string): Promise<string> {
  const token = process.env.CIRCLECI_API_TOKEN;
  if (!token) throw new Error("CircleCI API credentials are not configured.");

  const response = await fetch(`${API_V3_BASE}${path}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "text/plain, application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`CircleCI API returned HTTP ${response.status}.`);
  }

  return response.text();
}

function output(data: unknown) {
  const serialized = JSON.stringify(data, null, 2);
  const safeText =
    serialized.length > 30_000
      ? `${serialized.slice(0, 30_000)}\n… truncated at 30,000 characters`
      : serialized;

  return { content: [{ type: "text" as const, text: safeText }] };
}

function failure(error: unknown) {
  const message =
    error instanceof Error ? error.message : "Unknown CircleCI API error.";
  return {
    isError: true,
    content: [{ type: "text" as const, text: message }],
  };
}

const handler = createMcpHandler((server) => {
  server.registerTool(
    "circleci_list_pipelines",
    {
      title: "List Renaissance CircleCI pipelines",
      description:
        "Read recent pipelines for the fixed Renaissance repository. Read-only; cannot trigger or cancel builds.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(25).default(10),
        branch: z.string().max(120).optional(),
        pageToken: z.string().max(500).optional(),
      }),
    },
    async ({ limit, branch, pageToken }) => {
      try {
        const query = new URLSearchParams();
        if (branch) query.set("branch", branch);
        if (pageToken) query.set("page-token", pageToken);
        const suffix = query.size ? `?${query.toString()}` : "";
        const data = await circleCiGet(
          `/project/${projectPath()}/pipeline${suffix}`,
        );
        if (
          data &&
          typeof data === "object" &&
          "items" in data &&
          Array.isArray((data as { items: unknown[] }).items)
        ) {
          const page = data as { items: unknown[]; [key: string]: unknown };
          return output({ ...page, items: page.items.slice(0, limit) });
        }
        return output(data);
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "circleci_get_pipeline_workflows",
    {
      title: "Get pipeline workflows",
      description: "Read workflows belonging to a CircleCI pipeline UUID.",
      inputSchema: z.object({ pipelineId: z.string().uuid() }),
    },
    async ({ pipelineId }) => {
      try {
        return output(
          await circleCiGet(`/pipeline/${encodeURIComponent(pipelineId)}/workflow`),
        );
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "circleci_get_workflow_jobs",
    {
      title: "Get workflow jobs",
      description: "Read job names, statuses, and metadata for a workflow UUID.",
      inputSchema: z.object({ workflowId: z.string().uuid() }),
    },
    async ({ workflowId }) => {
      try {
        return output(
          await circleCiGet(`/workflow/${encodeURIComponent(workflowId)}/job`),
        );
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "circleci_get_job_details",
    {
      title: "Get CircleCI job details",
      description: "Read status, metadata, and step information for a CircleCI job UUID.",
      inputSchema: z.object({ jobId: z.string().uuid() }),
    },
    async ({ jobId }) => {
      try {
        return output(
          await circleCiGetV3(`/jobs/${encodeURIComponent(jobId)}`),
        );
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "circleci_get_job_step_output",
    {
      title: "Get CircleCI job step output",
      description:
        "Read condensed stdout for one job step using the CircleCI API v3. Requires the job UUID, parallel execution index, and step number.",
      inputSchema: z.object({
        jobId: z.string().uuid(),
        execution: z.number().int().min(0).max(100),
        stepNumber: z.number().int().min(0).max(500),
      }),
    },
    async ({ jobId, execution, stepNumber }) => {
      try {
        const query = new URLSearchParams({
          "filter[execution]": String(execution),
          "filter[step_num]": String(stepNumber),
        });
        const text = await circleCiGetText(
          `/jobs/${encodeURIComponent(jobId)}/stdout/condensed?${query.toString()}`,
        );
        return output(text);
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "circleci_get_job_tests",
    {
      title: "Get CircleCI test results",
      description:
        "Read test metadata and failure details reported by a CircleCI job.",
      inputSchema: z.object({ jobNumber: z.number().int().positive() }),
    },
    async ({ jobNumber }) => {
      try {
        return output(
          await circleCiGet(`/project/${projectPath()}/${jobNumber}/tests`),
        );
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "circleci_get_job_artifacts",
    {
      title: "List CircleCI job artifacts",
      description:
        "Read artifact metadata for a Renaissance CircleCI job. Does not download or modify artifacts.",
      inputSchema: z.object({ jobNumber: z.number().int().positive() }),
    },
    async ({ jobNumber }) => {
      try {
        return output(
          await circleCiGet(`/project/${projectPath()}/${jobNumber}/artifacts`),
        );
      } catch (error) {
        return failure(error);
      }
    },
  );
});

async function guardedHandler(request: Request): Promise<Response> {
  if (!process.env.MCP_ACCESS_TOKEN || !process.env.CIRCLECI_API_TOKEN) {
    return Response.json(
      { error: "Bridge secrets are not configured." },
      { status: 503 },
    );
  }

  if (!bearerMatches(request)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  return handler(request);
}

export { guardedHandler as GET, guardedHandler as POST };
