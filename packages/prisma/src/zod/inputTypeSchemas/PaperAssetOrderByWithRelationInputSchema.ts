import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const PaperAssetOrderByWithRelationInputSchema: z.ZodType<Prisma.PaperAssetOrderByWithRelationInput> = z.object({
  currency: z.lazy(() => SortOrderSchema).optional(),
  balance: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.PaperAssetOrderByWithRelationInput>;

export default PaperAssetOrderByWithRelationInputSchema;
