import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketQuoteRecordWhereInputSchema } from '../inputTypeSchemas/MarketQuoteRecordWhereInputSchema'

export const MarketQuoteRecordDeleteManyArgsSchema: z.ZodType<Prisma.MarketQuoteRecordDeleteManyArgs> = z.object({
  where: MarketQuoteRecordWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketQuoteRecordDeleteManyArgs>;

export default MarketQuoteRecordDeleteManyArgsSchema;
