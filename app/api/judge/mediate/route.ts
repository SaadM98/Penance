import { mediatePrompt, runJudgeRoute } from "@/lib/judge";
import { parseMediateInput, parseMediateOutput } from "@/lib/judge-schemas";

export const maxDuration = 30;

export function POST(req: Request) {
  return runJudgeRoute(req, {
    parseInput: parseMediateInput,
    prompt: mediatePrompt,
    parseOutput: parseMediateOutput,
  });
}
