import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketQuoteRecordUpdateManyMutationInputSchema } from '../inputTypeSchemas/MarketQuoteRecordUpdateManyMutationInputSchema'
import { MarketQuoteRecordUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/MarketQuoteRecordUncheckedUpdateManyInputSchema'
import { MarketQuoteRecordWhereInputSchema } from '../inputTypeSchemas/MarketQuoteRecordWhereInputSchema'

export const MarketQuoteRecordUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.MarketQuoteRecordUpdateManyAndReturnArgs> = z.object({
  data: z.union([ MarketQuoteRecordUpdateManyMutationInputSchema,MarketQuoteRecordUncheckedUpdateManyInputSchema ]),
  where: MarketQuoteRecordWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketQuoteRecordUpdateManyAndReturnArgs>;

export default MarketQuoteRecordUpdateManyAndReturnArgsSchema;
