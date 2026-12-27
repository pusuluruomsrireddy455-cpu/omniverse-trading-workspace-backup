import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ExchangeAccountCreateManyInputSchema } from '../inputTypeSchemas/ExchangeAccountCreateManyInputSchema'

export const ExchangeAccountCreateManyAndReturnArgsSchema: z.ZodType<Prisma.ExchangeAccountCreateManyAndReturnArgs> = z.object({
  data: z.union([ ExchangeAccountCreateManyInputSchema,ExchangeAccountCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.ExchangeAccountCreateManyAndReturnArgs>;

export default ExchangeAccountCreateManyAndReturnArgsSchema;
