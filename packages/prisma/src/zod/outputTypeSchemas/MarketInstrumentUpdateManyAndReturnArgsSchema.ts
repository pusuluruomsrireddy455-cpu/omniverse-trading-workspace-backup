import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketInstrumentUpdateManyMutationInputSchema } from '../inputTypeSchemas/MarketInstrumentUpdateManyMutationInputSchema'
import { MarketInstrumentUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/MarketInstrumentUncheckedUpdateManyInputSchema'
import { MarketInstrumentWhereInputSchema } from '../inputTypeSchemas/MarketInstrumentWhereInputSchema'

export const MarketInstrumentUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.MarketInstrumentUpdateManyAndReturnArgs> = z.object({
  data: z.union([ MarketInstrumentUpdateManyMutationInputSchema,MarketInstrumentUncheckedUpdateManyInputSchema ]),
  where: MarketInstrumentWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketInstrumentUpdateManyAndReturnArgs>;

export default MarketInstrumentUpdateManyAndReturnArgsSchema;
