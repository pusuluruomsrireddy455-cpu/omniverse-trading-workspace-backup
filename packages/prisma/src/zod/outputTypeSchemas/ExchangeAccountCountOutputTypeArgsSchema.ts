import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ExchangeAccountCountOutputTypeSelectSchema } from './ExchangeAccountCountOutputTypeSelectSchema';

export const ExchangeAccountCountOutputTypeArgsSchema: z.ZodType<Prisma.ExchangeAccountCountOutputTypeDefaultArgs> = z.object({
  select: z.lazy(() => ExchangeAccountCountOutputTypeSelectSchema).nullish(),
}).strict();

export default ExchangeAccountCountOutputTypeSelectSchema;
