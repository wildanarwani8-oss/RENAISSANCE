import { resolveAinunRequestActor } from "./supabase-actor";
import {
  createTask,
  getTaskById,
  listTasks,
} from "./task-repository";
import { isAllowedBrowserOrigin } from "@/modules/identity/request-security";
import { isValidApplicationSessionCsrf } from "@/modules/identity/supabase";
import { createTaskApiHandlers } from "./task-api-core";

const handlers = createTaskApiHandlers({
  resolveActor: resolveAinunRequestActor,
  isAllowedOrigin: isAllowedBrowserOrigin,
  isValidCsrf: isValidApplicationSessionCsrf,
  createTask,
  listTasks,
  getTaskById,
});

export const handleCreateTask = handlers.POST;
export const handleListTasks = handlers.GET;
export const handleGetTask = handlers.GET_BY_ID;
