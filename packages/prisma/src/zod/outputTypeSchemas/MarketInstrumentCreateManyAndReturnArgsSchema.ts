import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketInstrumentCreateManyInputSchema } from '../inputTypeSchemas/MarketInstrumentCreateManyInputSchema'

export const MarketInstrumentCreateManyAndReturnArgsSchema: z.ZodType<Prisma.MarketInstrumentCreateManyAndReturnArgs> = z.object({
  data: z.union([ MarketInstrumentCreateManyInputSchema,MarketInstrumentCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.MarketInstrumentCreateManyAndReturnArgs>;

export default MarketInstrumentCreateManyAndReturnArgsSchema;
