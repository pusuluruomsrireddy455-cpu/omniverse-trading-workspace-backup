import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketsCreateInputSchema } from '../inputTypeSchemas/MarketsCreateInputSchema'
import { MarketsUncheckedCreateInputSchema } from '../inputTypeSchemas/MarketsUncheckedCreateInputSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const MarketsSelectSchema: z.ZodType<Prisma.MarketsSelect> = z.object({
  exchangeCode: z.boolean().optional(),
  markets: z.boolean().optional(),
  updatedAt: z.boolean().optional(),
}).strict()

export const MarketsCreateArgsSchema: z.ZodType<Prisma.MarketsCreateArgs> = z.object({
  select: MarketsSelectSchema.optional(),
  data: z.union([ MarketsCreateInputSchema,MarketsUncheckedCreateInputSchema ]),
}).strict() as z.ZodType<Prisma.MarketsCreateArgs>;

export default MarketsCreateArgsSchema;
