import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { SmartTradeSelectSchema } from '../inputTypeSchemas/SmartTradeSelectSchema';
import { SmartTradeIncludeSchema } from '../inputTypeSchemas/SmartTradeIncludeSchema';

export const SmartTradeArgsSchema: z.ZodType<Prisma.SmartTradeDefaultArgs> = z.object({
  select: z.lazy(() => SmartTradeSelectSchema).optional(),
  include: z.lazy(() => SmartTradeIncludeSchema).optional(),
}).strict();

export default SmartTradeArgsSchema;
