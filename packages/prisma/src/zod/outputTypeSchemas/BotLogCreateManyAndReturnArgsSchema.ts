import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotLogCreateManyInputSchema } from '../inputTypeSchemas/BotLogCreateManyInputSchema'

export const BotLogCreateManyAndReturnArgsSchema: z.ZodType<Prisma.BotLogCreateManyAndReturnArgs> = z.object({
  data: z.union([ BotLogCreateManyInputSchema,BotLogCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.BotLogCreateManyAndReturnArgs>;

export default BotLogCreateManyAndReturnArgsSchema;
