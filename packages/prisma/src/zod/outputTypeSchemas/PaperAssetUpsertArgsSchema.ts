import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperAssetWhereUniqueInputSchema } from '../inputTypeSchemas/PaperAssetWhereUniqueInputSchema'
import { PaperAssetCreateInputSchema } from '../inputTypeSchemas/PaperAssetCreateInputSchema'
import { PaperAssetUncheckedCreateInputSchema } from '../inputTypeSchemas/PaperAssetUncheckedCreateInputSchema'
import { PaperAssetUpdateInputSchema } from '../inputTypeSchemas/PaperAssetUpdateInputSchema'
import { PaperAssetUncheckedUpdateInputSchema } from '../inputTypeSchemas/PaperAssetUncheckedUpdateInputSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const PaperAssetSelectSchema: z.ZodType<Prisma.PaperAssetSelect> = z.object({
  currency: z.boolean().optional(),
  balance: z.boolean().optional(),
}).strict()

export const PaperAssetUpsertArgsSchema: z.ZodType<Prisma.PaperAssetUpsertArgs> = z.object({
  select: PaperAssetSelectSchema.optional(),
  where: PaperAssetWhereUniqueInputSchema,
  create: z.union([ PaperAssetCreateInputSchema,PaperAssetUncheckedCreateInputSchema ]),
  update: z.union([ PaperAssetUpdateInputSchema,PaperAssetUncheckedUpdateInputSchema ]),
}).strict() as z.ZodType<Prisma.PaperAssetUpsertArgs>;

export default PaperAssetUpsertArgsSchema;
