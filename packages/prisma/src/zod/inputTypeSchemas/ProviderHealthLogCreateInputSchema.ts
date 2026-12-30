import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const ProviderHealthLogCreateInputSchema: z.ZodType<Prisma.ProviderHealthLogCreateInput> = z.object({
  providerId: z.string(),
  status: z.string(),
  circuitState: z.string(),
  latencyMs: z.number().optional().nullable(),
  consecutiveFailures: z.number().int().optional(),
  errorClass: z.string().optional().nullable(),
  message: z.string().optional().nullable(),
  checkedAt: z.coerce.date().optional()
}).strict() as z.ZodType<Prisma.ProviderHealthLogCreateInput>;

export default ProviderHealthLogCreateInputSchema;
