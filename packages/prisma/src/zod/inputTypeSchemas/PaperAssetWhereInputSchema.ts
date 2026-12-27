import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { StringFilterSchema } from './StringFilterSchema';
import { FloatFilterSchema } from './FloatFilterSchema';

export const PaperAssetWhereInputSchema: z.ZodType<Prisma.PaperAssetWhereInput> = z.object({
  AND: z.union([ z.lazy(() => PaperAssetWhereInputSchema),z.lazy(() => PaperAssetWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => PaperAssetWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => PaperAssetWhereInputSchema),z.lazy(() => PaperAssetWhereInputSchema).array() ]).optional(),
  currency: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  balance: z.union([ z.lazy(() => FloatFilterSchema),z.number() ]).optional(),
}).strict() as z.ZodType<Prisma.PaperAssetWhereInput>;

export default PaperAssetWhereInputSchema;
