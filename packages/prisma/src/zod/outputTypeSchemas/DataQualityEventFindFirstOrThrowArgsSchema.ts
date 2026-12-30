import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { DataQualityEventWhereInputSchema } from '../inputTypeSchemas/DataQualityEventWhereInputSchema'
import { DataQualityEventOrderByWithRelationInputSchema } from '../inputTypeSchemas/DataQualityEventOrderByWithRelationInputSchema'
import { DataQualityEventWhereUniqueInputSchema } from '../inputTypeSchemas/DataQualityEventWhereUniqueInputSchema'
import { DataQualityEventScalarFieldEnumSchema } from '../inputTypeSchemas/DataQualityEventScalarFieldEnumSchema'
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

export const DataQualityEventFindFirstOrThrowArgsSchema: z.ZodType<Prisma.DataQualityEventFindFirstOrThrowArgs> = z.object({
  select: DataQualityEventSelectSchema.optional(),
  where: DataQualityEventWhereInputSchema.optional(),
  orderBy: z.union([ DataQualityEventOrderByWithRelationInputSchema.array(),DataQualityEventOrderByWithRelationInputSchema ]).optional(),
  cursor: DataQualityEventWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  distinct: z.union([ DataQualityEventScalarFieldEnumSchema,DataQualityEventScalarFieldEnumSchema.array() ]).optional(),
}).strict() as z.ZodType<Prisma.DataQualityEventFindFirstOrThrowArgs>;

export default DataQualityEventFindFirstOrThrowArgsSchema;
