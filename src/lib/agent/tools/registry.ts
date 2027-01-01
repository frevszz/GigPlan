import { type ToolName, toolSchemas } from "@/lib/agent/schemas";
import {
  calculatePriceTool,
  checkConflictsTool,
  findFreeSlotsTool,
} from "@/lib/agent/tools/computeTools";
import {
  proposeClientReplyTool,
  proposeCreateJobTool,
  proposeScheduleBlocksTool,
  submitBriefAnalysisTool,
} from "@/lib/agent/tools/proposeTools";
import {
  getActiveJobsTool,
  getClassScheduleTool,
  getUserSettingsTool,
} from "@/lib/agent/tools/readTools";
import type { ToolContext } from "@/lib/agent/tools/types";
import { ApiError } from "@/lib/utils/http";

export const toolRegistry = {
  submit_brief_analysis: submitBriefAnalysisTool,
  get_user_settings: getUserSettingsTool,
  get_class_schedule: getClassScheduleTool,
  get_active_jobs: getActiveJobsTool,
  find_free_slots: findFreeSlotsTool,
  check_conflicts: checkConflictsTool,
  calculate_price: calculatePriceTool,
  propose_create_job: proposeCreateJobTool,
  propose_schedule_blocks: proposeScheduleBlocksTool,
  propose_client_reply: proposeClientReplyTool,
} as const;

export async function executeRegisteredTool(
  name: string,
  rawArgs: unknown,
  ctx: ToolContext,
): Promise<unknown> {
  if (!(name in toolRegistry)) {
    throw new ApiError(400, "unknown_tool", `Alat tidak terdaftar: ${name}`);
  }
  const toolName = name as ToolName;
  const parsedArgs = toolSchemas[toolName].parse(rawArgs ?? {});
  const handler = toolRegistry[toolName] as (
    args: unknown,
    context: ToolContext,
  ) => Promise<unknown>;
  return handler(parsedArgs, ctx);
}
