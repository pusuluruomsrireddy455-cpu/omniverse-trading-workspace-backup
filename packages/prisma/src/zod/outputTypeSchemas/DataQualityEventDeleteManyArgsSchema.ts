import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { DataQualityEventWhereInputSchema } from '../inputTypeSchemas/DataQualityEventWhereInputSchema'

export const DataQualityEventDeleteManyArgsSchema: z.ZodType<Prisma.DataQualityEventDeleteManyArgs> = z.object({
  where: DataQualityEventWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.DataQualityEventDeleteManyArgs>;

export default DataQualityEventDeleteManyArgsSchema;
