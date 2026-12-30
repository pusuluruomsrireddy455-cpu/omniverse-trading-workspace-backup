import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketScanResultRecordWhereUniqueInputSchema } from '../inputTypeSchemas/MarketScanResultRecordWhereUniqueInputSchema'
import { MarketScanResultRecordCreateInputSchema } from '../inputTypeSchemas/MarketScanResultRecordCreateInputSchema'
import { MarketScanResultRecordUncheckedCreateInputSchema } from '../inputTypeSchemas/MarketScanResultRecordUncheckedCreateInputSchema'
import { MarketScanResultRecordUpdateInputSchema } from '../inputTypeSchemas/MarketScanResultRecordUpdateInputSchema'
import { MarketScanResultRecordUncheckedUpdateInputSchema } from '../inputTypeSchemas/MarketScanResultRecordUncheckedUpdateInputSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const MarketScanResultRecordSelectSchema: z.ZodType<Prisma.MarketScanResultRecordSelect> = z.object({
  id: z.boolean().optional(),
  scanId: z.boolean().optional(),
  symbol: z.boolean().optional(),
  assetClass: z.boolean().optional(),
  exchange: z.boolean().optional(),
  marketStatus: z.boolean().optional(),
  price: z.boolean().optional(),
  currency: z.boolean().optional(),
  changePct: z.boolean().optional(),
  volatilityPct: z.boolean().optional(),
  volumeRatio: z.boolean().optional(),
  trend: z.boolean().optional(),
  unusualVolume: z.boolean().optional(),
  provider: z.boolean().optional(),
  classification: z.boolean().optional(),
  scannedAt: z.boolean().optional(),
}).strict()

export const MarketScanResultRecordUpsertArgsSchema: z.ZodType<Prisma.MarketScanResultRecordUpsertArgs> = z.object({
  select: MarketScanResultRecordSelectSchema.optional(),
  where: MarketScanResultRecordWhereUniqueInputSchema,
  create: z.union([ MarketScanResultRecordCreateInputSchema,MarketScanResultRecordUncheckedCreateInputSchema ]),
  update: z.union([ MarketScanResultRecordUpdateInputSchema,MarketScanResultRecordUncheckedUpdateInputSchema ]),
}).strict() as z.ZodType<Prisma.MarketScanResultRecordUpsertArgs>;

export default MarketScanResultRecordUpsertArgsSchema;
