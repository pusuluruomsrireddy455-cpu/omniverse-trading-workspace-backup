import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketScanResultRecordCreateManyInputSchema } from '../inputTypeSchemas/MarketScanResultRecordCreateManyInputSchema'

export const MarketScanResultRecordCreateManyAndReturnArgsSchema: z.ZodType<Prisma.MarketScanResultRecordCreateManyAndReturnArgs> = z.object({
  data: z.union([ MarketScanResultRecordCreateManyInputSchema,MarketScanResultRecordCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.MarketScanResultRecordCreateManyAndReturnArgs>;

export default MarketScanResultRecordCreateManyAndReturnArgsSchema;
