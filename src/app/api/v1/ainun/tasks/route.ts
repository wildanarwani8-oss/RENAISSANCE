import { handleCreateTask, handleListTasks } from "@/modules/ainun/task-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handleCreateTask;
export const GET = handleListTasks;
