import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { DataQualityEventCreateInputSchema } from '../inputTypeSchemas/DataQualityEventCreateInputSchema'
import { DataQualityEventUncheckedCreateInputSchema } from '../inputTypeSchemas/DataQualityEventUncheckedCreateInputSchema'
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

export const DataQualityEventCreateArgsSchema: z.ZodType<Prisma.DataQualityEventCreateArgs> = z.object({
  select: DataQualityEventSelectSchema.optional(),
  data: z.union([ DataQualityEventCreateInputSchema,DataQualityEventUncheckedCreateInputSchema ]),
}).strict() as z.ZodType<Prisma.DataQualityEventCreateArgs>;

export default DataQualityEventCreateArgsSchema;
