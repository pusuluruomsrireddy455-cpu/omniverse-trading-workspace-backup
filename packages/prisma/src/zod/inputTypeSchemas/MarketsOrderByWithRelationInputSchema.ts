import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const MarketsOrderByWithRelationInputSchema: z.ZodType<Prisma.MarketsOrderByWithRelationInput> = z.object({
  exchangeCode: z.lazy(() => SortOrderSchema).optional(),
  markets: z.lazy(() => SortOrderSchema).optional(),
  updatedAt: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.MarketsOrderByWithRelationInput>;

export default MarketsOrderByWithRelationInputSchema;
