import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketsCreateManyInputSchema } from '../inputTypeSchemas/MarketsCreateManyInputSchema'

export const MarketsCreateManyArgsSchema: z.ZodType<Prisma.MarketsCreateManyArgs> = z.object({
  data: z.union([ MarketsCreateManyInputSchema,MarketsCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.MarketsCreateManyArgs>;

export default MarketsCreateManyArgsSchema;
