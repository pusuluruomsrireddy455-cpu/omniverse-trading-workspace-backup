import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperAssetWhereUniqueInputSchema } from '../inputTypeSchemas/PaperAssetWhereUniqueInputSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const PaperAssetSelectSchema: z.ZodType<Prisma.PaperAssetSelect> = z.object({
  currency: z.boolean().optional(),
  balance: z.boolean().optional(),
}).strict()

export const PaperAssetFindUniqueOrThrowArgsSchema: z.ZodType<Prisma.PaperAssetFindUniqueOrThrowArgs> = z.object({
  select: PaperAssetSelectSchema.optional(),
  where: PaperAssetWhereUniqueInputSchema,
}).strict() as z.ZodType<Prisma.PaperAssetFindUniqueOrThrowArgs>;

export default PaperAssetFindUniqueOrThrowArgsSchema;
