import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketScanResultRecordUpdateManyMutationInputSchema } from '../inputTypeSchemas/MarketScanResultRecordUpdateManyMutationInputSchema'
import { MarketScanResultRecordUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/MarketScanResultRecordUncheckedUpdateManyInputSchema'
import { MarketScanResultRecordWhereInputSchema } from '../inputTypeSchemas/MarketScanResultRecordWhereInputSchema'

export const MarketScanResultRecordUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.MarketScanResultRecordUpdateManyAndReturnArgs> = z.object({
  data: z.union([ MarketScanResultRecordUpdateManyMutationInputSchema,MarketScanResultRecordUncheckedUpdateManyInputSchema ]),
  where: MarketScanResultRecordWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketScanResultRecordUpdateManyAndReturnArgs>;

export default MarketScanResultRecordUpdateManyAndReturnArgsSchema;
