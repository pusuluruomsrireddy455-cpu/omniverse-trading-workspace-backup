import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ExchangeAccountCreateManyInputSchema } from '../inputTypeSchemas/ExchangeAccountCreateManyInputSchema'

export const ExchangeAccountCreateManyArgsSchema: z.ZodType<Prisma.ExchangeAccountCreateManyArgs> = z.object({
  data: z.union([ ExchangeAccountCreateManyInputSchema,ExchangeAccountCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.ExchangeAccountCreateManyArgs>;

export default ExchangeAccountCreateManyArgsSchema;
