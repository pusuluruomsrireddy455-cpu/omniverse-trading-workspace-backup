import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { DataQualityEventWhereUniqueInputSchema } from '../inputTypeSchemas/DataQualityEventWhereUniqueInputSchema'
import { DataQualityEventCreateInputSchema } from '../inputTypeSchemas/DataQualityEventCreateInputSchema'
import { DataQualityEventUncheckedCreateInputSchema } from '../inputTypeSchemas/DataQualityEventUncheckedCreateInputSchema'
import { DataQualityEventUpdateInputSchema } from '../inputTypeSchemas/DataQualityEventUpdateInputSchema'
import { DataQualityEventUncheckedUpdateInputSchema } from '../inputTypeSchemas/DataQualityEventUncheckedUpdateInputSchema'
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

export const DataQualityEventUpsertArgsSchema: z.ZodType<Prisma.DataQualityEventUpsertArgs> = z.object({
  select: DataQualityEventSelectSchema.optional(),
  where: DataQualityEventWhereUniqueInputSchema,
  create: z.union([ DataQualityEventCreateInputSchema,DataQualityEventUncheckedCreateInputSchema ]),
  update: z.union([ DataQualityEventUpdateInputSchema,DataQualityEventUncheckedUpdateInputSchema ]),
}).strict() as z.ZodType<Prisma.DataQualityEventUpsertArgs>;

export default DataQualityEventUpsertArgsSchema;
