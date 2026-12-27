import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const ExchangeAccountCreateManyOwnerInputSchema: z.ZodType<Prisma.ExchangeAccountCreateManyOwnerInput> = z.object({
  id: z.number().int().optional(),
  name: z.string(),
  label: z.string().optional().nullable(),
  exchangeCode: z.string(),
  apiKey: z.string(),
  secretKey: z.string(),
  password: z.string().optional().nullable(),
  isDemoAccount: z.boolean().optional(),
  isPaperAccount: z.boolean().optional(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
  expired: z.boolean().optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountCreateManyOwnerInput>;

export default ExchangeAccountCreateManyOwnerInputSchema;
