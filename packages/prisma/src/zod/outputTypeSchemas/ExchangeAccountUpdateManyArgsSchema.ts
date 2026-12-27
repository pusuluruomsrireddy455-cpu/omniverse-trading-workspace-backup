import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ExchangeAccountUpdateManyMutationInputSchema } from '../inputTypeSchemas/ExchangeAccountUpdateManyMutationInputSchema'
import { ExchangeAccountUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/ExchangeAccountUncheckedUpdateManyInputSchema'
import { ExchangeAccountWhereInputSchema } from '../inputTypeSchemas/ExchangeAccountWhereInputSchema'

export const ExchangeAccountUpdateManyArgsSchema: z.ZodType<Prisma.ExchangeAccountUpdateManyArgs> = z.object({
  data: z.union([ ExchangeAccountUpdateManyMutationInputSchema,ExchangeAccountUncheckedUpdateManyInputSchema ]),
  where: ExchangeAccountWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.ExchangeAccountUpdateManyArgs>;

export default ExchangeAccountUpdateManyArgsSchema;
