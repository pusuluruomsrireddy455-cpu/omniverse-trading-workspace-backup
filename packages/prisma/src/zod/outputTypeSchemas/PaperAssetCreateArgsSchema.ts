import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperAssetCreateInputSchema } from '../inputTypeSchemas/PaperAssetCreateInputSchema'
import { PaperAssetUncheckedCreateInputSchema } from '../inputTypeSchemas/PaperAssetUncheckedCreateInputSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const PaperAssetSelectSchema: z.ZodType<Prisma.PaperAssetSelect> = z.object({
  currency: z.boolean().optional(),
  balance: z.boolean().optional(),
}).strict()

export const PaperAssetCreateArgsSchema: z.ZodType<Prisma.PaperAssetCreateArgs> = z.object({
  select: PaperAssetSelectSchema.optional(),
  data: z.union([ PaperAssetCreateInputSchema,PaperAssetUncheckedCreateInputSchema ]),
}).strict() as z.ZodType<Prisma.PaperAssetCreateArgs>;

export default PaperAssetCreateArgsSchema;
