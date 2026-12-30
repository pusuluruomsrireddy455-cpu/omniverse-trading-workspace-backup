import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketQuoteRecordCreateManyInputSchema } from '../inputTypeSchemas/MarketQuoteRecordCreateManyInputSchema'

export const MarketQuoteRecordCreateManyArgsSchema: z.ZodType<Prisma.MarketQuoteRecordCreateManyArgs> = z.object({
  data: z.union([ MarketQuoteRecordCreateManyInputSchema,MarketQuoteRecordCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.MarketQuoteRecordCreateManyArgs>;

export default MarketQuoteRecordCreateManyArgsSchema;
