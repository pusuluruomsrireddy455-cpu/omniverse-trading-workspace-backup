import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotWhereInputSchema } from './BotWhereInputSchema';
import { BotUpdateWithoutSmartTradesInputSchema } from './BotUpdateWithoutSmartTradesInputSchema';
import { BotUncheckedUpdateWithoutSmartTradesInputSchema } from './BotUncheckedUpdateWithoutSmartTradesInputSchema';

export const BotUpdateToOneWithWhereWithoutSmartTradesInputSchema: z.ZodType<Prisma.BotUpdateToOneWithWhereWithoutSmartTradesInput> = z.object({
  where: z.lazy(() => BotWhereInputSchema).optional(),
  data: z.union([ z.lazy(() => BotUpdateWithoutSmartTradesInputSchema),z.lazy(() => BotUncheckedUpdateWithoutSmartTradesInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotUpdateToOneWithWhereWithoutSmartTradesInput>;

export default BotUpdateToOneWithWhereWithoutSmartTradesInputSchema;
