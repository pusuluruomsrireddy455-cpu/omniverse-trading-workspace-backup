import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotCreateManyInputSchema } from '../inputTypeSchemas/BotCreateManyInputSchema'

export const BotCreateManyAndReturnArgsSchema: z.ZodType<Prisma.BotCreateManyAndReturnArgs> = z.object({
  data: z.union([ BotCreateManyInputSchema,BotCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.BotCreateManyAndReturnArgs>;

export default BotCreateManyAndReturnArgsSchema;
