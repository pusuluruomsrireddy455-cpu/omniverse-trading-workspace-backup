import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { DataQualityEventUpdateInputSchema } from '../inputTypeSchemas/DataQualityEventUpdateInputSchema'
import { DataQualityEventUncheckedUpdateInputSchema } from '../inputTypeSchemas/DataQualityEventUncheckedUpdateInputSchema'
import { DataQualityEventWhereUniqueInputSchema } from '../inputTypeSchemas/DataQualityEventWhereUniqueInputSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const DataQualityEventSelectSchema: z.ZodType<Prisma.DataQualityEventSelect> = z.object({
  id: z.boolean().optional(),
  symbol: z.boolean().optional(),
  provider: z.boolean().optional(),
  eventType: z.boolean().optional(),
  severity: z.boolean().optional(),
  details: z.boolean().optional(),
  detectedAt: z.boolean().optional(),
}).strict()

export const DataQualityEventUpdateArgsSchema: z.ZodType<Prisma.DataQualityEventUpdateArgs> = z.object({
  select: DataQualityEventSelectSchema.optional(),
  data: z.union([ DataQualityEventUpdateInputSchema,DataQualityEventUncheckedUpdateInputSchema ]),
  where: DataQualityEventWhereUniqueInputSchema,
}).strict() as z.ZodType<Prisma.DataQualityEventUpdateArgs>;

export default DataQualityEventUpdateArgsSchema;
