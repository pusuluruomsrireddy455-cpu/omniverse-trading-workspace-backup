import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketScanResultRecordCreateManyInputSchema } from '../inputTypeSchemas/MarketScanResultRecordCreateManyInputSchema'

export const MarketScanResultRecordCreateManyArgsSchema: z.ZodType<Prisma.MarketScanResultRecordCreateManyArgs> = z.object({
  data: z.union([ MarketScanResultRecordCreateManyInputSchema,MarketScanResultRecordCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.MarketScanResultRecordCreateManyArgs>;

export default MarketScanResultRecordCreateManyArgsSchema;
