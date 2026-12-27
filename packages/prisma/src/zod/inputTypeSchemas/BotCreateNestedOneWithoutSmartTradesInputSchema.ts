import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotCreateWithoutSmartTradesInputSchema } from './BotCreateWithoutSmartTradesInputSchema';
import { BotUncheckedCreateWithoutSmartTradesInputSchema } from './BotUncheckedCreateWithoutSmartTradesInputSchema';
import { BotCreateOrConnectWithoutSmartTradesInputSchema } from './BotCreateOrConnectWithoutSmartTradesInputSchema';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';

export const BotCreateNestedOneWithoutSmartTradesInputSchema: z.ZodType<Prisma.BotCreateNestedOneWithoutSmartTradesInput> = z.object({
  create: z.union([ z.lazy(() => BotCreateWithoutSmartTradesInputSchema),z.lazy(() => BotUncheckedCreateWithoutSmartTradesInputSchema) ]).optional(),
  connectOrCreate: z.lazy(() => BotCreateOrConnectWithoutSmartTradesInputSchema).optional(),
  connect: z.lazy(() => BotWhereUniqueInputSchema).optional()
}).strict() as z.ZodType<Prisma.BotCreateNestedOneWithoutSmartTradesInput>;

export default BotCreateNestedOneWithoutSmartTradesInputSchema;
