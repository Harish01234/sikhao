import { z } from "zod";

export const scormProgressSchema = z.object({
  completionStatus: z.string().trim().min(1, "Add a completion status.").max(32),
  score: z.number().finite().min(0).max(999.99).nullable(),
  location: z.string().max(1000).nullable(),
  suspendData: z.string().max(64000),
});

export type ScormProgressInput = z.infer<typeof scormProgressSchema>;
