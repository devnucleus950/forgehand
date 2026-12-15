import type { Tool } from "../types.js";
import { bashTool } from "./bash.js";
import { editTool } from "./edit.js";
import { lsTool } from "./ls.js";
import { readTool } from "./read.js";
import { writeTool } from "./write.js";

export const allTools: Tool[] = [readTool, writeTool, editTool, lsTool, bashTool];
