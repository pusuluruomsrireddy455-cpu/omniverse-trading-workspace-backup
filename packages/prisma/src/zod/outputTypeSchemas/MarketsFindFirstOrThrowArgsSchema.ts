import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketsWhereInputSchema } from '../inputTypeSchemas/MarketsWhereInputSchema'
import { MarketsOrderByWithRelationInputSchema } from '../inputTypeSchemas/MarketsOrderByWithRelationInputSchema'
import { MarketsWhereUniqueInputSchema } from '../inputTypeSchemas/MarketsWhereUniqueInputSchema'
import { MarketsScalarFieldEnumSchema } from '../inputTypeSchemas/MarketsScalarFieldEnumSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const MarketsSelectSchema: z.ZodType<Prisma.MarketsSelect> = z.object({
  exchangeCode: z.boolean().optional(),
  markets: z.boolean().optional(),
  updatedAt: z.boolean().optional(),
}).strict()

export const MarketsFindFirstOrThrowArgsSchema: z.ZodType<Prisma.MarketsFindFirstOrThrowArgs> = z.object({
  select: MarketsSelectSchema.optional(),
  where: MarketsWhereInputSchema.optional(),
  orderBy: z.union([ MarketsOrderByWithRelationInputSchema.array(),MarketsOrderByWithRelationInputSchema ]).optional(),
  cursor: MarketsWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  distinct: z.union([ MarketsScalarFieldEnumSchema,MarketsScalarFieldEnumSchema.array() ]).optional(),
}).strict() as z.ZodType<Prisma.MarketsFindFirstOrThrowArgs>;

export default MarketsFindFirstOrThrowArgsSchema;
