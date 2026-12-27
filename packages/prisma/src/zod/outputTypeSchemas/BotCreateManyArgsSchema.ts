import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotCreateManyInputSchema } from '../inputTypeSchemas/BotCreateManyInputSchema'

export const BotCreateManyArgsSchema: z.ZodType<Prisma.BotCreateManyArgs> = z.object({
  data: z.union([ BotCreateManyInputSchema,BotCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.BotCreateManyArgs>;

export default BotCreateManyArgsSchema;
