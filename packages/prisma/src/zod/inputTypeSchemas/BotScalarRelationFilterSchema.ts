import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotWhereInputSchema } from './BotWhereInputSchema';

export const BotScalarRelationFilterSchema: z.ZodType<Prisma.BotScalarRelationFilter> = z.object({
  is: z.lazy(() => BotWhereInputSchema).optional(),
  isNot: z.lazy(() => BotWhereInputSchema).optional()
}).strict() as z.ZodType<Prisma.BotScalarRelationFilter>;

export default BotScalarRelationFilterSchema;
