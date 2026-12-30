import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketQuoteRecordCreateManyInputSchema } from '../inputTypeSchemas/MarketQuoteRecordCreateManyInputSchema'

export const MarketQuoteRecordCreateManyAndReturnArgsSchema: z.ZodType<Prisma.MarketQuoteRecordCreateManyAndReturnArgs> = z.object({
  data: z.union([ MarketQuoteRecordCreateManyInputSchema,MarketQuoteRecordCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.MarketQuoteRecordCreateManyAndReturnArgs>;

export default MarketQuoteRecordCreateManyAndReturnArgsSchema;
