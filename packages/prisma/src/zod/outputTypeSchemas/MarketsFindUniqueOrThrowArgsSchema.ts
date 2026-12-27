import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketsWhereUniqueInputSchema } from '../inputTypeSchemas/MarketsWhereUniqueInputSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const MarketsSelectSchema: z.ZodType<Prisma.MarketsSelect> = z.object({
  exchangeCode: z.boolean().optional(),
  markets: z.boolean().optional(),
  updatedAt: z.boolean().optional(),
}).strict()

export const MarketsFindUniqueOrThrowArgsSchema: z.ZodType<Prisma.MarketsFindUniqueOrThrowArgs> = z.object({
  select: MarketsSelectSchema.optional(),
  where: MarketsWhereUniqueInputSchema,
}).strict() as z.ZodType<Prisma.MarketsFindUniqueOrThrowArgs>;

export default MarketsFindUniqueOrThrowArgsSchema;
