import { pleaPrompt, runJudgeRoute } from "@/lib/judge";
import { parsePleaInput, parsePleaOutput } from "@/lib/judge-schemas";

export const maxDuration = 30;

export function POST(req: Request) {
  return runJudgeRoute(req, {
    parseInput: parsePleaInput,
    prompt: pleaPrompt,
    parseOutput: parsePleaOutput,
  });
}
