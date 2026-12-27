import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketsUpdateInputSchema } from '../inputTypeSchemas/MarketsUpdateInputSchema'
import { MarketsUncheckedUpdateInputSchema } from '../inputTypeSchemas/MarketsUncheckedUpdateInputSchema'
import { MarketsWhereUniqueInputSchema } from '../inputTypeSchemas/MarketsWhereUniqueInputSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const MarketsSelectSchema: z.ZodType<Prisma.MarketsSelect> = z.object({
  exchangeCode: z.boolean().optional(),
  markets: z.boolean().optional(),
  updatedAt: z.boolean().optional(),
}).strict()

export const MarketsUpdateArgsSchema: z.ZodType<Prisma.MarketsUpdateArgs> = z.object({
  select: MarketsSelectSchema.optional(),
  data: z.union([ MarketsUpdateInputSchema,MarketsUncheckedUpdateInputSchema ]),
  where: MarketsWhereUniqueInputSchema,
}).strict() as z.ZodType<Prisma.MarketsUpdateArgs>;

export default MarketsUpdateArgsSchema;
