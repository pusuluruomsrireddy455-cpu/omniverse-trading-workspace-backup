import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketScanResultRecordWhereInputSchema } from '../inputTypeSchemas/MarketScanResultRecordWhereInputSchema'
import { MarketScanResultRecordOrderByWithRelationInputSchema } from '../inputTypeSchemas/MarketScanResultRecordOrderByWithRelationInputSchema'
import { MarketScanResultRecordWhereUniqueInputSchema } from '../inputTypeSchemas/MarketScanResultRecordWhereUniqueInputSchema'
import { MarketScanResultRecordScalarFieldEnumSchema } from '../inputTypeSchemas/MarketScanResultRecordScalarFieldEnumSchema'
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

export const MarketScanResultRecordFindFirstOrThrowArgsSchema: z.ZodType<Prisma.MarketScanResultRecordFindFirstOrThrowArgs> = z.object({
  select: MarketScanResultRecordSelectSchema.optional(),
  where: MarketScanResultRecordWhereInputSchema.optional(),
  orderBy: z.union([ MarketScanResultRecordOrderByWithRelationInputSchema.array(),MarketScanResultRecordOrderByWithRelationInputSchema ]).optional(),
  cursor: MarketScanResultRecordWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  distinct: z.union([ MarketScanResultRecordScalarFieldEnumSchema,MarketScanResultRecordScalarFieldEnumSchema.array() ]).optional(),
}).strict() as z.ZodType<Prisma.MarketScanResultRecordFindFirstOrThrowArgs>;

export default MarketScanResultRecordFindFirstOrThrowArgsSchema;
