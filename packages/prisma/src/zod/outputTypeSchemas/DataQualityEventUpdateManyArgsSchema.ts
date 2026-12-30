import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { DataQualityEventUpdateManyMutationInputSchema } from '../inputTypeSchemas/DataQualityEventUpdateManyMutationInputSchema'
import { DataQualityEventUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/DataQualityEventUncheckedUpdateManyInputSchema'
import { DataQualityEventWhereInputSchema } from '../inputTypeSchemas/DataQualityEventWhereInputSchema'

export const DataQualityEventUpdateManyArgsSchema: z.ZodType<Prisma.DataQualityEventUpdateManyArgs> = z.object({
  data: z.union([ DataQualityEventUpdateManyMutationInputSchema,DataQualityEventUncheckedUpdateManyInputSchema ]),
  where: DataQualityEventWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.DataQualityEventUpdateManyArgs>;

export default DataQualityEventUpdateManyArgsSchema;
