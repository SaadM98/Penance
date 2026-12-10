import { runJudgeRoute, sentencePrompt } from "@/lib/judge";
import { parseSentenceInput, parseSentenceOutput } from "@/lib/judge-schemas";

export const maxDuration = 30;

export function POST(req: Request) {
  return runJudgeRoute(req, {
    parseInput: parseSentenceInput,
    prompt: sentencePrompt,
    parseOutput: parseSentenceOutput,
  });
}
