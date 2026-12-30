import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketProviderRecordWhereInputSchema } from '../inputTypeSchemas/MarketProviderRecordWhereInputSchema'
import { MarketProviderRecordOrderByWithRelationInputSchema } from '../inputTypeSchemas/MarketProviderRecordOrderByWithRelationInputSchema'
import { MarketProviderRecordWhereUniqueInputSchema } from '../inputTypeSchemas/MarketProviderRecordWhereUniqueInputSchema'

export const MarketProviderRecordAggregateArgsSchema: z.ZodType<Prisma.MarketProviderRecordAggregateArgs> = z.object({
  where: MarketProviderRecordWhereInputSchema.optional(),
  orderBy: z.union([ MarketProviderRecordOrderByWithRelationInputSchema.array(),MarketProviderRecordOrderByWithRelationInputSchema ]).optional(),
  cursor: MarketProviderRecordWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketProviderRecordAggregateArgs>;

export default MarketProviderRecordAggregateArgsSchema;
