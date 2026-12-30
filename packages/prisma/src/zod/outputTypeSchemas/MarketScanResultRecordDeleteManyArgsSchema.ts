import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketScanResultRecordWhereInputSchema } from '../inputTypeSchemas/MarketScanResultRecordWhereInputSchema'

export const MarketScanResultRecordDeleteManyArgsSchema: z.ZodType<Prisma.MarketScanResultRecordDeleteManyArgs> = z.object({
  where: MarketScanResultRecordWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketScanResultRecordDeleteManyArgs>;

export default MarketScanResultRecordDeleteManyArgsSchema;
