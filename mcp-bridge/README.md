# Renaissance CircleCI MCP Bridge

An isolated Next.js service exposing **read-only** CircleCI QA information for
`gh/wildanarwani8-oss/RENAISSANCE` over Streamable HTTP MCP.

## Exposed tools

- `circleci_list_pipelines`
- `circleci_get_pipeline_workflows`
- `circleci_get_workflow_jobs`
- `circleci_get_job_details`
- `circleci_get_job_step_output`
- `circleci_get_job_tests`
- `circleci_get_job_artifacts`

The bridge makes CircleCI API v2 and v3 **GET requests only**. It does not trigger,
rerun, cancel, approve, or modify pipelines, workflows, jobs, artifacts,
repository content, or deployments. The project slug is fixed by the
`CIRCLECI_PROJECT_SLUG` environment variable and defaults to the Renaissance
repository.

## Deploy as a separate Vercel project

Create a new Vercel project from this repository and set its **Root Directory**
to `mcp-bridge`. Do not change the existing `renaissance` Vercel project or
its production branch. Use a separate Vercel project name such as
`renaissance-qa-bridge`.

Required environment variables:

| Variable | Purpose |
| --- | --- |
| `CIRCLECI_API_TOKEN` | CircleCI API token used server-side only |
| `CIRCLECI_PROJECT_SLUG` | Defaults to `gh/wildanarwani8-oss/RENAISSANCE` |
| `MCP_ACCESS_TOKEN` | Long random bearer secret required for every MCP request |

Add secrets to Vercel Project Settings → Environment Variables. Never commit
real token values, paste them into chat, or expose them to browser/client code.
Redeploy the separate bridge project after adding or rotating variables.

## Local development

```sh
cd mcp-bridge
npm install
cp .env.example .env.local
npm run dev
```

The MCP endpoint is `/api/mcp`. Send
`Authorization: Bearer <MCP_ACCESS_TOKEN>` on MCP requests.

## Security notes

- The bridge fails closed with HTTP 503 until both server secrets exist.
- All MCP requests require a constant-time bearer-token comparison.
- The CircleCI project slug is pinned to one repository by default.
- The upstream CircleCI credential is never returned to a tool caller.
- Tool errors expose HTTP status only, not upstream response bodies.
- Output is capped at 30,000 characters.
- The CircleCI personal token created manually in CircleCI may have broad
  account permissions; this bridge itself exposes only GET operations across API v2 and v3. Keep it
  in Vercel server-side environment variables and rotate it if exposed.

## ChatGPT connection compatibility

ChatGPT custom MCP server connections are currently documented as available
for Business and Enterprise/Edu workspaces on ChatGPT web. A Free account
cannot currently add this custom server directly in ChatGPT. The service can
still be deployed and tested with an MCP client, or connected later from an
eligible ChatGPT workspace. Using the OpenAI API from a separate app is another
route, but API usage is billed separately from a ChatGPT subscription.

## Status

Source code only until a separate Vercel project is created, its environment
variables are configured, and an authenticated MCP smoke test passes.
No production Renaissance deployment is part of this project.
