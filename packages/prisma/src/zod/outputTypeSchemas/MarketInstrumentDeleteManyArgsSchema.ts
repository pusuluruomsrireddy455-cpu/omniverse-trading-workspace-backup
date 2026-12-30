import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketInstrumentWhereInputSchema } from '../inputTypeSchemas/MarketInstrumentWhereInputSchema'

export const MarketInstrumentDeleteManyArgsSchema: z.ZodType<Prisma.MarketInstrumentDeleteManyArgs> = z.object({
  where: MarketInstrumentWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketInstrumentDeleteManyArgs>;

export default MarketInstrumentDeleteManyArgsSchema;
