import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotCreateWithoutAdditionalExchangeAccountsInputSchema } from './BotCreateWithoutAdditionalExchangeAccountsInputSchema';
import { BotUncheckedCreateWithoutAdditionalExchangeAccountsInputSchema } from './BotUncheckedCreateWithoutAdditionalExchangeAccountsInputSchema';
import { BotCreateOrConnectWithoutAdditionalExchangeAccountsInputSchema } from './BotCreateOrConnectWithoutAdditionalExchangeAccountsInputSchema';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';

export const BotCreateNestedManyWithoutAdditionalExchangeAccountsInputSchema: z.ZodType<Prisma.BotCreateNestedManyWithoutAdditionalExchangeAccountsInput> = z.object({
  create: z.union([ z.lazy(() => BotCreateWithoutAdditionalExchangeAccountsInputSchema),z.lazy(() => BotCreateWithoutAdditionalExchangeAccountsInputSchema).array(),z.lazy(() => BotUncheckedCreateWithoutAdditionalExchangeAccountsInputSchema),z.lazy(() => BotUncheckedCreateWithoutAdditionalExchangeAccountsInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => BotCreateOrConnectWithoutAdditionalExchangeAccountsInputSchema),z.lazy(() => BotCreateOrConnectWithoutAdditionalExchangeAccountsInputSchema).array() ]).optional(),
  connect: z.union([ z.lazy(() => BotWhereUniqueInputSchema),z.lazy(() => BotWhereUniqueInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.BotCreateNestedManyWithoutAdditionalExchangeAccountsInput>;

export default BotCreateNestedManyWithoutAdditionalExchangeAccountsInputSchema;
