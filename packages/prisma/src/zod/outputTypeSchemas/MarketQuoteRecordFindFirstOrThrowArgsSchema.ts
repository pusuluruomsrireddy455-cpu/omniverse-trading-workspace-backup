import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketQuoteRecordWhereInputSchema } from '../inputTypeSchemas/MarketQuoteRecordWhereInputSchema'
import { MarketQuoteRecordOrderByWithRelationInputSchema } from '../inputTypeSchemas/MarketQuoteRecordOrderByWithRelationInputSchema'
import { MarketQuoteRecordWhereUniqueInputSchema } from '../inputTypeSchemas/MarketQuoteRecordWhereUniqueInputSchema'
import { MarketQuoteRecordScalarFieldEnumSchema } from '../inputTypeSchemas/MarketQuoteRecordScalarFieldEnumSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const MarketQuoteRecordSelectSchema: z.ZodType<Prisma.MarketQuoteRecordSelect> = z.object({
  id: z.boolean().optional(),
  instrumentId: z.boolean().optional(),
  symbol: z.boolean().optional(),
  assetClass: z.boolean().optional(),
  exchange: z.boolean().optional(),
  price: z.boolean().optional(),
  currency: z.boolean().optional(),
  volume: z.boolean().optional(),
  marketCap: z.boolean().optional(),
  eventTimestamp: z.boolean().optional(),
  retrievedAt: z.boolean().optional(),
  provider: z.boolean().optional(),
  dataSource: z.boolean().optional(),
  classification: z.boolean().optional(),
  validationStatus: z.boolean().optional(),
  qualityScore: z.boolean().optional(),
  issuesJson: z.boolean().optional(),
}).strict()

export const MarketQuoteRecordFindFirstOrThrowArgsSchema: z.ZodType<Prisma.MarketQuoteRecordFindFirstOrThrowArgs> = z.object({
  select: MarketQuoteRecordSelectSchema.optional(),
  where: MarketQuoteRecordWhereInputSchema.optional(),
  orderBy: z.union([ MarketQuoteRecordOrderByWithRelationInputSchema.array(),MarketQuoteRecordOrderByWithRelationInputSchema ]).optional(),
  cursor: MarketQuoteRecordWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  distinct: z.union([ MarketQuoteRecordScalarFieldEnumSchema,MarketQuoteRecordScalarFieldEnumSchema.array() ]).optional(),
}).strict() as z.ZodType<Prisma.MarketQuoteRecordFindFirstOrThrowArgs>;

export default MarketQuoteRecordFindFirstOrThrowArgsSchema;
