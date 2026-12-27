import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { SmartTradeCountOutputTypeSelectSchema } from './SmartTradeCountOutputTypeSelectSchema';

export const SmartTradeCountOutputTypeArgsSchema: z.ZodType<Prisma.SmartTradeCountOutputTypeDefaultArgs> = z.object({
  select: z.lazy(() => SmartTradeCountOutputTypeSelectSchema).nullish(),
}).strict();

export default SmartTradeCountOutputTypeSelectSchema;
