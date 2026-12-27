import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperAssetWhereInputSchema } from '../inputTypeSchemas/PaperAssetWhereInputSchema'
import { PaperAssetOrderByWithRelationInputSchema } from '../inputTypeSchemas/PaperAssetOrderByWithRelationInputSchema'
import { PaperAssetWhereUniqueInputSchema } from '../inputTypeSchemas/PaperAssetWhereUniqueInputSchema'
import { PaperAssetScalarFieldEnumSchema } from '../inputTypeSchemas/PaperAssetScalarFieldEnumSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const PaperAssetSelectSchema: z.ZodType<Prisma.PaperAssetSelect> = z.object({
  currency: z.boolean().optional(),
  balance: z.boolean().optional(),
}).strict()

export const PaperAssetFindFirstOrThrowArgsSchema: z.ZodType<Prisma.PaperAssetFindFirstOrThrowArgs> = z.object({
  select: PaperAssetSelectSchema.optional(),
  where: PaperAssetWhereInputSchema.optional(),
  orderBy: z.union([ PaperAssetOrderByWithRelationInputSchema.array(),PaperAssetOrderByWithRelationInputSchema ]).optional(),
  cursor: PaperAssetWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  distinct: z.union([ PaperAssetScalarFieldEnumSchema,PaperAssetScalarFieldEnumSchema.array() ]).optional(),
}).strict() as z.ZodType<Prisma.PaperAssetFindFirstOrThrowArgs>;

export default PaperAssetFindFirstOrThrowArgsSchema;
