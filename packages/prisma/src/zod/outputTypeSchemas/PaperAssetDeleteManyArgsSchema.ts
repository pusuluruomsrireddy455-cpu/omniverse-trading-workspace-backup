import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { PaperAssetWhereInputSchema } from '../inputTypeSchemas/PaperAssetWhereInputSchema'

export const PaperAssetDeleteManyArgsSchema: z.ZodType<Prisma.PaperAssetDeleteManyArgs> = z.object({
  where: PaperAssetWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.PaperAssetDeleteManyArgs>;

export default PaperAssetDeleteManyArgsSchema;
