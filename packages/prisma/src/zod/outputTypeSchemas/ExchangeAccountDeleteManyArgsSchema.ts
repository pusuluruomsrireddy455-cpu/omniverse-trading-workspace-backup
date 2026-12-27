import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ExchangeAccountWhereInputSchema } from '../inputTypeSchemas/ExchangeAccountWhereInputSchema'

export const ExchangeAccountDeleteManyArgsSchema: z.ZodType<Prisma.ExchangeAccountDeleteManyArgs> = z.object({
  where: ExchangeAccountWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.ExchangeAccountDeleteManyArgs>;

export default ExchangeAccountDeleteManyArgsSchema;
