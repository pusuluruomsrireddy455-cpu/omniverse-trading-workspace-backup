import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketProviderRecordCreateManyInputSchema } from '../inputTypeSchemas/MarketProviderRecordCreateManyInputSchema'

export const MarketProviderRecordCreateManyAndReturnArgsSchema: z.ZodType<Prisma.MarketProviderRecordCreateManyAndReturnArgs> = z.object({
  data: z.union([ MarketProviderRecordCreateManyInputSchema,MarketProviderRecordCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.MarketProviderRecordCreateManyAndReturnArgs>;

export default MarketProviderRecordCreateManyAndReturnArgsSchema;
