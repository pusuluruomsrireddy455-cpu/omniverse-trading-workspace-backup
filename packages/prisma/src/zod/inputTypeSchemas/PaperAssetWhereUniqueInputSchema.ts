import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { PaperAssetWhereInputSchema } from './PaperAssetWhereInputSchema';
import { FloatFilterSchema } from './FloatFilterSchema';

export const PaperAssetWhereUniqueInputSchema: z.ZodType<Prisma.PaperAssetWhereUniqueInput> = z.object({
  currency: z.string()
})
.and(z.object({
  currency: z.string().optional(),
  AND: z.union([ z.lazy(() => PaperAssetWhereInputSchema),z.lazy(() => PaperAssetWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => PaperAssetWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => PaperAssetWhereInputSchema),z.lazy(() => PaperAssetWhereInputSchema).array() ]).optional(),
  balance: z.union([ z.lazy(() => FloatFilterSchema),z.number() ]).optional(),
}).strict()) as z.ZodType<Prisma.PaperAssetWhereUniqueInput>;

export default PaperAssetWhereUniqueInputSchema;
