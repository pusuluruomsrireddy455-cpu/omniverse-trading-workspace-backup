import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperAssetUpdateInputSchema } from '../inputTypeSchemas/PaperAssetUpdateInputSchema'
import { PaperAssetUncheckedUpdateInputSchema } from '../inputTypeSchemas/PaperAssetUncheckedUpdateInputSchema'
import { PaperAssetWhereUniqueInputSchema } from '../inputTypeSchemas/PaperAssetWhereUniqueInputSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const PaperAssetSelectSchema: z.ZodType<Prisma.PaperAssetSelect> = z.object({
  currency: z.boolean().optional(),
  balance: z.boolean().optional(),
}).strict()

export const PaperAssetUpdateArgsSchema: z.ZodType<Prisma.PaperAssetUpdateArgs> = z.object({
  select: PaperAssetSelectSchema.optional(),
  data: z.union([ PaperAssetUpdateInputSchema,PaperAssetUncheckedUpdateInputSchema ]),
  where: PaperAssetWhereUniqueInputSchema,
}).strict() as z.ZodType<Prisma.PaperAssetUpdateArgs>;

export default PaperAssetUpdateArgsSchema;
