import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ExchangeAccountSelectSchema } from '../inputTypeSchemas/ExchangeAccountSelectSchema';
import { ExchangeAccountIncludeSchema } from '../inputTypeSchemas/ExchangeAccountIncludeSchema';

export const ExchangeAccountArgsSchema: z.ZodType<Prisma.ExchangeAccountDefaultArgs> = z.object({
  select: z.lazy(() => ExchangeAccountSelectSchema).optional(),
  include: z.lazy(() => ExchangeAccountIncludeSchema).optional(),
}).strict();

export default ExchangeAccountArgsSchema;
