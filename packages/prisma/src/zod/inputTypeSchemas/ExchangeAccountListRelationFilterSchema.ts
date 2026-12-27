import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountWhereInputSchema } from './ExchangeAccountWhereInputSchema';

export const ExchangeAccountListRelationFilterSchema: z.ZodType<Prisma.ExchangeAccountListRelationFilter> = z.object({
  every: z.lazy(() => ExchangeAccountWhereInputSchema).optional(),
  some: z.lazy(() => ExchangeAccountWhereInputSchema).optional(),
  none: z.lazy(() => ExchangeAccountWhereInputSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountListRelationFilter>;

export default ExchangeAccountListRelationFilterSchema;
