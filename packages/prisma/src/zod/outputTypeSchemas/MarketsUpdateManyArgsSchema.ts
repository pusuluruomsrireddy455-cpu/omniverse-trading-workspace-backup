import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketsUpdateManyMutationInputSchema } from '../inputTypeSchemas/MarketsUpdateManyMutationInputSchema'
import { MarketsUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/MarketsUncheckedUpdateManyInputSchema'
import { MarketsWhereInputSchema } from '../inputTypeSchemas/MarketsWhereInputSchema'

export const MarketsUpdateManyArgsSchema: z.ZodType<Prisma.MarketsUpdateManyArgs> = z.object({
  data: z.union([ MarketsUpdateManyMutationInputSchema,MarketsUncheckedUpdateManyInputSchema ]),
  where: MarketsWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketsUpdateManyArgs>;

export default MarketsUpdateManyArgsSchema;
