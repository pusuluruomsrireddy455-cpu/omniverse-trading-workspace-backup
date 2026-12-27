import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountWhereInputSchema } from './ExchangeAccountWhereInputSchema';

export const ExchangeAccountScalarRelationFilterSchema: z.ZodType<Prisma.ExchangeAccountScalarRelationFilter> = z.object({
  is: z.lazy(() => ExchangeAccountWhereInputSchema).optional(),
  isNot: z.lazy(() => ExchangeAccountWhereInputSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountScalarRelationFilter>;

export default ExchangeAccountScalarRelationFilterSchema;
