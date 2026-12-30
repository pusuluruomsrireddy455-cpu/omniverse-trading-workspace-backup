import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketQuoteRecordUpdateInputSchema } from '../inputTypeSchemas/MarketQuoteRecordUpdateInputSchema'
import { MarketQuoteRecordUncheckedUpdateInputSchema } from '../inputTypeSchemas/MarketQuoteRecordUncheckedUpdateInputSchema'
import { MarketQuoteRecordWhereUniqueInputSchema } from '../inputTypeSchemas/MarketQuoteRecordWhereUniqueInputSchema'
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

export const MarketQuoteRecordUpdateArgsSchema: z.ZodType<Prisma.MarketQuoteRecordUpdateArgs> = z.object({
  select: MarketQuoteRecordSelectSchema.optional(),
  data: z.union([ MarketQuoteRecordUpdateInputSchema,MarketQuoteRecordUncheckedUpdateInputSchema ]),
  where: MarketQuoteRecordWhereUniqueInputSchema,
}).strict() as z.ZodType<Prisma.MarketQuoteRecordUpdateArgs>;

export default MarketQuoteRecordUpdateArgsSchema;
