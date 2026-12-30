import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketQuoteRecordUpdateManyMutationInputSchema } from '../inputTypeSchemas/MarketQuoteRecordUpdateManyMutationInputSchema'
import { MarketQuoteRecordUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/MarketQuoteRecordUncheckedUpdateManyInputSchema'
import { MarketQuoteRecordWhereInputSchema } from '../inputTypeSchemas/MarketQuoteRecordWhereInputSchema'

export const MarketQuoteRecordUpdateManyArgsSchema: z.ZodType<Prisma.MarketQuoteRecordUpdateManyArgs> = z.object({
  data: z.union([ MarketQuoteRecordUpdateManyMutationInputSchema,MarketQuoteRecordUncheckedUpdateManyInputSchema ]),
  where: MarketQuoteRecordWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketQuoteRecordUpdateManyArgs>;

export default MarketQuoteRecordUpdateManyArgsSchema;
