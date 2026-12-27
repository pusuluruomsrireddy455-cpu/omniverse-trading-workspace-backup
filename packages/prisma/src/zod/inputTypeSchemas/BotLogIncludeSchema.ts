import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotArgsSchema } from "../outputTypeSchemas/BotArgsSchema"

export const BotLogIncludeSchema: z.ZodType<Prisma.BotLogInclude> = z.object({
  bot: z.union([z.boolean(),z.lazy(() => BotArgsSchema)]).optional(),
}).strict()

export default BotLogIncludeSchema;
