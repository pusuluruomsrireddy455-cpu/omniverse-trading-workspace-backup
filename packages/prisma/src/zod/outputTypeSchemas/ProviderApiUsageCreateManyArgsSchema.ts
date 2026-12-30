import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ProviderApiUsageCreateManyInputSchema } from '../inputTypeSchemas/ProviderApiUsageCreateManyInputSchema'

export const ProviderApiUsageCreateManyArgsSchema: z.ZodType<Prisma.ProviderApiUsageCreateManyArgs> = z.object({
  data: z.union([ ProviderApiUsageCreateManyInputSchema,ProviderApiUsageCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.ProviderApiUsageCreateManyArgs>;

export default ProviderApiUsageCreateManyArgsSchema;
