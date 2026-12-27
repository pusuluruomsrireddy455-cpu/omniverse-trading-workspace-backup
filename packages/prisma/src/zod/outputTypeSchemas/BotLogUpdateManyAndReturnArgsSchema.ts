import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotLogUpdateManyMutationInputSchema } from '../inputTypeSchemas/BotLogUpdateManyMutationInputSchema'
import { BotLogUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/BotLogUncheckedUpdateManyInputSchema'
import { BotLogWhereInputSchema } from '../inputTypeSchemas/BotLogWhereInputSchema'

export const BotLogUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.BotLogUpdateManyAndReturnArgs> = z.object({
  data: z.union([ BotLogUpdateManyMutationInputSchema,BotLogUncheckedUpdateManyInputSchema ]),
  where: BotLogWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.BotLogUpdateManyAndReturnArgs>;

export default BotLogUpdateManyAndReturnArgsSchema;
