import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketsWhereUniqueInputSchema } from '../inputTypeSchemas/MarketsWhereUniqueInputSchema'
import { MarketsCreateInputSchema } from '../inputTypeSchemas/MarketsCreateInputSchema'
import { MarketsUncheckedCreateInputSchema } from '../inputTypeSchemas/MarketsUncheckedCreateInputSchema'
import { MarketsUpdateInputSchema } from '../inputTypeSchemas/MarketsUpdateInputSchema'
import { MarketsUncheckedUpdateInputSchema } from '../inputTypeSchemas/MarketsUncheckedUpdateInputSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const MarketsSelectSchema: z.ZodType<Prisma.MarketsSelect> = z.object({
  exchangeCode: z.boolean().optional(),
  markets: z.boolean().optional(),
  updatedAt: z.boolean().optional(),
}).strict()

export const MarketsUpsertArgsSchema: z.ZodType<Prisma.MarketsUpsertArgs> = z.object({
  select: MarketsSelectSchema.optional(),
  where: MarketsWhereUniqueInputSchema,
  create: z.union([ MarketsCreateInputSchema,MarketsUncheckedCreateInputSchema ]),
  update: z.union([ MarketsUpdateInputSchema,MarketsUncheckedUpdateInputSchema ]),
}).strict() as z.ZodType<Prisma.MarketsUpsertArgs>;

export default MarketsUpsertArgsSchema;
