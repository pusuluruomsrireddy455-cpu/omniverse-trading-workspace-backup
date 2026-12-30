import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { DataQualityEventCreateManyInputSchema } from '../inputTypeSchemas/DataQualityEventCreateManyInputSchema'

export const DataQualityEventCreateManyAndReturnArgsSchema: z.ZodType<Prisma.DataQualityEventCreateManyAndReturnArgs> = z.object({
  data: z.union([ DataQualityEventCreateManyInputSchema,DataQualityEventCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.DataQualityEventCreateManyAndReturnArgs>;

export default DataQualityEventCreateManyAndReturnArgsSchema;
