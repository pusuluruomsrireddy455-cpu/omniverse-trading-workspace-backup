import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotUpdateManyMutationInputSchema } from '../inputTypeSchemas/BotUpdateManyMutationInputSchema'
import { BotUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/BotUncheckedUpdateManyInputSchema'
import { BotWhereInputSchema } from '../inputTypeSchemas/BotWhereInputSchema'

export const BotUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.BotUpdateManyAndReturnArgs> = z.object({
  data: z.union([ BotUpdateManyMutationInputSchema,BotUncheckedUpdateManyInputSchema ]),
  where: BotWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.BotUpdateManyAndReturnArgs>;

export default BotUpdateManyAndReturnArgsSchema;
