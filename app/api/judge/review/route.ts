import { reviewPrompt, runJudgeRoute } from "@/lib/judge";
import { parseReviewInput, parseReviewOutput } from "@/lib/judge-schemas";

export const maxDuration = 30;

export function POST(req: Request) {
  return runJudgeRoute(req, {
    parseInput: parseReviewInput,
    prompt: reviewPrompt,
    parseOutput: parseReviewOutput,
    image: (i) => i.image,
  });
}
