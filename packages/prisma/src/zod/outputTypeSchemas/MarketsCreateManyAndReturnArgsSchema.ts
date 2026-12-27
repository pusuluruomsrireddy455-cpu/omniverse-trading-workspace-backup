import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketsCreateManyInputSchema } from '../inputTypeSchemas/MarketsCreateManyInputSchema'

export const MarketsCreateManyAndReturnArgsSchema: z.ZodType<Prisma.MarketsCreateManyAndReturnArgs> = z.object({
  data: z.union([ MarketsCreateManyInputSchema,MarketsCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.MarketsCreateManyAndReturnArgs>;

export default MarketsCreateManyAndReturnArgsSchema;
