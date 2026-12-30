import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketProviderRecordCreateManyInputSchema } from '../inputTypeSchemas/MarketProviderRecordCreateManyInputSchema'

export const MarketProviderRecordCreateManyArgsSchema: z.ZodType<Prisma.MarketProviderRecordCreateManyArgs> = z.object({
  data: z.union([ MarketProviderRecordCreateManyInputSchema,MarketProviderRecordCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.MarketProviderRecordCreateManyArgs>;

export default MarketProviderRecordCreateManyArgsSchema;
