import { z } from "zod";
import { models, outcomes } from "./core";
const num = z.number().int().safe().nullable();
export const evidence = z.strictObject({
  mission: z.string().regex(/^[a-z0-9A-Z-]{3,48}$/),
  revision: z.string().regex(/^[a-f0-9]{12}$/),
  source: z.string().min(1).max(2048),
  first: num,
  second: num,
  answer: num,
  outcome: z.enum(outcomes),
  model: z.enum(models),
});
