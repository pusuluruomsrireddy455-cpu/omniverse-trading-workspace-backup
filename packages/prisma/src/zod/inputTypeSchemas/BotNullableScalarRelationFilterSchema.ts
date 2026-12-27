import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotWhereInputSchema } from './BotWhereInputSchema';

export const BotNullableScalarRelationFilterSchema: z.ZodType<Prisma.BotNullableScalarRelationFilter> = z.object({
  is: z.lazy(() => BotWhereInputSchema).optional().nullable(),
  isNot: z.lazy(() => BotWhereInputSchema).optional().nullable()
}).strict() as z.ZodType<Prisma.BotNullableScalarRelationFilter>;

export default BotNullableScalarRelationFilterSchema;
