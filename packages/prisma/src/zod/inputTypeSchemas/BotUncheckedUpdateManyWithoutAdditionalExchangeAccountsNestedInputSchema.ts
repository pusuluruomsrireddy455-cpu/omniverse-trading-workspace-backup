import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotCreateWithoutAdditionalExchangeAccountsInputSchema } from './BotCreateWithoutAdditionalExchangeAccountsInputSchema';
import { BotUncheckedCreateWithoutAdditionalExchangeAccountsInputSchema } from './BotUncheckedCreateWithoutAdditionalExchangeAccountsInputSchema';
import { BotCreateOrConnectWithoutAdditionalExchangeAccountsInputSchema } from './BotCreateOrConnectWithoutAdditionalExchangeAccountsInputSchema';
import { BotUpsertWithWhereUniqueWithoutAdditionalExchangeAccountsInputSchema } from './BotUpsertWithWhereUniqueWithoutAdditionalExchangeAccountsInputSchema';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';
import { BotUpdateWithWhereUniqueWithoutAdditionalExchangeAccountsInputSchema } from './BotUpdateWithWhereUniqueWithoutAdditionalExchangeAccountsInputSchema';
import { BotUpdateManyWithWhereWithoutAdditionalExchangeAccountsInputSchema } from './BotUpdateManyWithWhereWithoutAdditionalExchangeAccountsInputSchema';
import { BotScalarWhereInputSchema } from './BotScalarWhereInputSchema';

export const BotUncheckedUpdateManyWithoutAdditionalExchangeAccountsNestedInputSchema: z.ZodType<Prisma.BotUncheckedUpdateManyWithoutAdditionalExchangeAccountsNestedInput> = z.object({
  create: z.union([ z.lazy(() => BotCreateWithoutAdditionalExchangeAccountsInputSchema),z.lazy(() => BotCreateWithoutAdditionalExchangeAccountsInputSchema).array(),z.lazy(() => BotUncheckedCreateWithoutAdditionalExchangeAccountsInputSchema),z.lazy(() => BotUncheckedCreateWithoutAdditionalExchangeAccountsInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => BotCreateOrConnectWithoutAdditionalExchangeAccountsInputSchema),z.lazy(() => BotCreateOrConnectWithoutAdditionalExchangeAccountsInputSchema).array() ]).optional(),
  upsert: z.union([ z.lazy(() => BotUpsertWithWhereUniqueWithoutAdditionalExchangeAccountsInputSchema),z.lazy(() => BotUpsertWithWhereUniqueWithoutAdditionalExchangeAccountsInputSchema).array() ]).optional(),
  set: z.union([ z.lazy(() => BotWhereUniqueInputSchema),z.lazy(() => BotWhereUniqueInputSchema).array() ]).optional(),
  disconnect: z.union([ z.lazy(() => BotWhereUniqueInputSchema),z.lazy(() => BotWhereUniqueInputSchema).array() ]).optional(),
  delete: z.union([ z.lazy(() => BotWhereUniqueInputSchema),z.lazy(() => BotWhereUniqueInputSchema).array() ]).optional(),
  connect: z.union([ z.lazy(() => BotWhereUniqueInputSchema),z.lazy(() => BotWhereUniqueInputSchema).array() ]).optional(),
  update: z.union([ z.lazy(() => BotUpdateWithWhereUniqueWithoutAdditionalExchangeAccountsInputSchema),z.lazy(() => BotUpdateWithWhereUniqueWithoutAdditionalExchangeAccountsInputSchema).array() ]).optional(),
  updateMany: z.union([ z.lazy(() => BotUpdateManyWithWhereWithoutAdditionalExchangeAccountsInputSchema),z.lazy(() => BotUpdateManyWithWhereWithoutAdditionalExchangeAccountsInputSchema).array() ]).optional(),
  deleteMany: z.union([ z.lazy(() => BotScalarWhereInputSchema),z.lazy(() => BotScalarWhereInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.BotUncheckedUpdateManyWithoutAdditionalExchangeAccountsNestedInput>;

export default BotUncheckedUpdateManyWithoutAdditionalExchangeAccountsNestedInputSchema;
