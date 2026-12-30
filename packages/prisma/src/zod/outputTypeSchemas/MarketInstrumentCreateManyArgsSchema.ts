import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketInstrumentCreateManyInputSchema } from '../inputTypeSchemas/MarketInstrumentCreateManyInputSchema'

export const MarketInstrumentCreateManyArgsSchema: z.ZodType<Prisma.MarketInstrumentCreateManyArgs> = z.object({
  data: z.union([ MarketInstrumentCreateManyInputSchema,MarketInstrumentCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.MarketInstrumentCreateManyArgs>;

export default MarketInstrumentCreateManyArgsSchema;
