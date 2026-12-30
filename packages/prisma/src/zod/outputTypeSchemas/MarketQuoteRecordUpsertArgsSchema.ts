import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketQuoteRecordWhereUniqueInputSchema } from '../inputTypeSchemas/MarketQuoteRecordWhereUniqueInputSchema'
import { MarketQuoteRecordCreateInputSchema } from '../inputTypeSchemas/MarketQuoteRecordCreateInputSchema'
import { MarketQuoteRecordUncheckedCreateInputSchema } from '../inputTypeSchemas/MarketQuoteRecordUncheckedCreateInputSchema'
import { MarketQuoteRecordUpdateInputSchema } from '../inputTypeSchemas/MarketQuoteRecordUpdateInputSchema'
import { MarketQuoteRecordUncheckedUpdateInputSchema } from '../inputTypeSchemas/MarketQuoteRecordUncheckedUpdateInputSchema'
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

export const MarketQuoteRecordUpsertArgsSchema: z.ZodType<Prisma.MarketQuoteRecordUpsertArgs> = z.object({
  select: MarketQuoteRecordSelectSchema.optional(),
  where: MarketQuoteRecordWhereUniqueInputSchema,
  create: z.union([ MarketQuoteRecordCreateInputSchema,MarketQuoteRecordUncheckedCreateInputSchema ]),
  update: z.union([ MarketQuoteRecordUpdateInputSchema,MarketQuoteRecordUncheckedUpdateInputSchema ]),
}).strict() as z.ZodType<Prisma.MarketQuoteRecordUpsertArgs>;

export default MarketQuoteRecordUpsertArgsSchema;
