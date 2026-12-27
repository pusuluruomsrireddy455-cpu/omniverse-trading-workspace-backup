import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { UserWhereUniqueInputSchema } from './UserWhereUniqueInputSchema';
import { UserCreateWithoutExchangeAccountsInputSchema } from './UserCreateWithoutExchangeAccountsInputSchema';
import { UserUncheckedCreateWithoutExchangeAccountsInputSchema } from './UserUncheckedCreateWithoutExchangeAccountsInputSchema';

export const UserCreateOrConnectWithoutExchangeAccountsInputSchema: z.ZodType<Prisma.UserCreateOrConnectWithoutExchangeAccountsInput> = z.object({
  where: z.lazy(() => UserWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => UserCreateWithoutExchangeAccountsInputSchema),z.lazy(() => UserUncheckedCreateWithoutExchangeAccountsInputSchema) ]),
}).strict() as z.ZodType<Prisma.UserCreateOrConnectWithoutExchangeAccountsInput>;

export default UserCreateOrConnectWithoutExchangeAccountsInputSchema;
