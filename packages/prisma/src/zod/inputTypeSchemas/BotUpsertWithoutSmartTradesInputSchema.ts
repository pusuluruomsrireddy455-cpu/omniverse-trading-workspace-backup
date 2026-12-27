import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotUpdateWithoutSmartTradesInputSchema } from './BotUpdateWithoutSmartTradesInputSchema';
import { BotUncheckedUpdateWithoutSmartTradesInputSchema } from './BotUncheckedUpdateWithoutSmartTradesInputSchema';
import { BotCreateWithoutSmartTradesInputSchema } from './BotCreateWithoutSmartTradesInputSchema';
import { BotUncheckedCreateWithoutSmartTradesInputSchema } from './BotUncheckedCreateWithoutSmartTradesInputSchema';
import { BotWhereInputSchema } from './BotWhereInputSchema';

export const BotUpsertWithoutSmartTradesInputSchema: z.ZodType<Prisma.BotUpsertWithoutSmartTradesInput> = z.object({
  update: z.union([ z.lazy(() => BotUpdateWithoutSmartTradesInputSchema),z.lazy(() => BotUncheckedUpdateWithoutSmartTradesInputSchema) ]),
  create: z.union([ z.lazy(() => BotCreateWithoutSmartTradesInputSchema),z.lazy(() => BotUncheckedCreateWithoutSmartTradesInputSchema) ]),
  where: z.lazy(() => BotWhereInputSchema).optional()
}).strict() as z.ZodType<Prisma.BotUpsertWithoutSmartTradesInput>;

export default BotUpsertWithoutSmartTradesInputSchema;
