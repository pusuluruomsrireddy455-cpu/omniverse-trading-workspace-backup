import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotCreateWithoutSmartTradesInputSchema } from './BotCreateWithoutSmartTradesInputSchema';
import { BotUncheckedCreateWithoutSmartTradesInputSchema } from './BotUncheckedCreateWithoutSmartTradesInputSchema';
import { BotCreateOrConnectWithoutSmartTradesInputSchema } from './BotCreateOrConnectWithoutSmartTradesInputSchema';
import { BotUpsertWithoutSmartTradesInputSchema } from './BotUpsertWithoutSmartTradesInputSchema';
import { BotWhereInputSchema } from './BotWhereInputSchema';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';
import { BotUpdateToOneWithWhereWithoutSmartTradesInputSchema } from './BotUpdateToOneWithWhereWithoutSmartTradesInputSchema';
import { BotUpdateWithoutSmartTradesInputSchema } from './BotUpdateWithoutSmartTradesInputSchema';
import { BotUncheckedUpdateWithoutSmartTradesInputSchema } from './BotUncheckedUpdateWithoutSmartTradesInputSchema';

export const BotUpdateOneWithoutSmartTradesNestedInputSchema: z.ZodType<Prisma.BotUpdateOneWithoutSmartTradesNestedInput> = z.object({
  create: z.union([ z.lazy(() => BotCreateWithoutSmartTradesInputSchema),z.lazy(() => BotUncheckedCreateWithoutSmartTradesInputSchema) ]).optional(),
  connectOrCreate: z.lazy(() => BotCreateOrConnectWithoutSmartTradesInputSchema).optional(),
  upsert: z.lazy(() => BotUpsertWithoutSmartTradesInputSchema).optional(),
  disconnect: z.union([ z.boolean(),z.lazy(() => BotWhereInputSchema) ]).optional(),
  delete: z.union([ z.boolean(),z.lazy(() => BotWhereInputSchema) ]).optional(),
  connect: z.lazy(() => BotWhereUniqueInputSchema).optional(),
  update: z.union([ z.lazy(() => BotUpdateToOneWithWhereWithoutSmartTradesInputSchema),z.lazy(() => BotUpdateWithoutSmartTradesInputSchema),z.lazy(() => BotUncheckedUpdateWithoutSmartTradesInputSchema) ]).optional(),
}).strict() as z.ZodType<Prisma.BotUpdateOneWithoutSmartTradesNestedInput>;

export default BotUpdateOneWithoutSmartTradesNestedInputSchema;
