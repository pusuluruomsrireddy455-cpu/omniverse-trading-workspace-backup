import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const ExchangeAccountCreateManyInputSchema: z.ZodType<Prisma.ExchangeAccountCreateManyInput> = z.object({
  id: z.number().int().optional(),
  name: z.string(),
  label: z.string().optional().nullable(),
  exchangeCode: z.string(),
  apiKey: z.string(),
  secretKey: z.string(),
  password: z.string().optional().nullable(),
  isDemoAccount: z.boolean().optional(),
  isPaperAccount: z.boolean().optional(),
  ownerId: z.number().int(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
  expired: z.boolean().optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountCreateManyInput>;

export default ExchangeAccountCreateManyInputSchema;
