import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { DataQualityEventCreateManyInputSchema } from '../inputTypeSchemas/DataQualityEventCreateManyInputSchema'

export const DataQualityEventCreateManyArgsSchema: z.ZodType<Prisma.DataQualityEventCreateManyArgs> = z.object({
  data: z.union([ DataQualityEventCreateManyInputSchema,DataQualityEventCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.DataQualityEventCreateManyArgs>;

export default DataQualityEventCreateManyArgsSchema;
