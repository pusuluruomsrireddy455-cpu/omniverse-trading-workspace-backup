import { z } from 'zod';
import type { Prisma } from '@prisma/client';

export const SmartTradeCountOutputTypeSelectSchema: z.ZodType<Prisma.SmartTradeCountOutputTypeSelect> = z.object({
  orders: z.boolean().optional(),
}).strict();

export default SmartTradeCountOutputTypeSelectSchema;
