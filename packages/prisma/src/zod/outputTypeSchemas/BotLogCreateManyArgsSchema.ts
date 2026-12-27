import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotLogCreateManyInputSchema } from '../inputTypeSchemas/BotLogCreateManyInputSchema'

export const BotLogCreateManyArgsSchema: z.ZodType<Prisma.BotLogCreateManyArgs> = z.object({
  data: z.union([ BotLogCreateManyInputSchema,BotLogCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.BotLogCreateManyArgs>;

export default BotLogCreateManyArgsSchema;
