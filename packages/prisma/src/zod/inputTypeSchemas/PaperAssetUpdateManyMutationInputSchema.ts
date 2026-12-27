import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { StringFieldUpdateOperationsInputSchema } from './StringFieldUpdateOperationsInputSchema';
import { FloatFieldUpdateOperationsInputSchema } from './FloatFieldUpdateOperationsInputSchema';

export const PaperAssetUpdateManyMutationInputSchema: z.ZodType<Prisma.PaperAssetUpdateManyMutationInput> = z.object({
  currency: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  balance: z.union([ z.number(),z.lazy(() => FloatFieldUpdateOperationsInputSchema) ]).optional(),
}).strict() as z.ZodType<Prisma.PaperAssetUpdateManyMutationInput>;

export default PaperAssetUpdateManyMutationInputSchema;
