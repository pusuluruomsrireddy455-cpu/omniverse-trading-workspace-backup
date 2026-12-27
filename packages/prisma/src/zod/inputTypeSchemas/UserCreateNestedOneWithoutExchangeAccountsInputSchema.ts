import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { UserCreateWithoutExchangeAccountsInputSchema } from './UserCreateWithoutExchangeAccountsInputSchema';
import { UserUncheckedCreateWithoutExchangeAccountsInputSchema } from './UserUncheckedCreateWithoutExchangeAccountsInputSchema';
import { UserCreateOrConnectWithoutExchangeAccountsInputSchema } from './UserCreateOrConnectWithoutExchangeAccountsInputSchema';
import { UserWhereUniqueInputSchema } from './UserWhereUniqueInputSchema';

export const UserCreateNestedOneWithoutExchangeAccountsInputSchema: z.ZodType<Prisma.UserCreateNestedOneWithoutExchangeAccountsInput> = z.object({
  create: z.union([ z.lazy(() => UserCreateWithoutExchangeAccountsInputSchema),z.lazy(() => UserUncheckedCreateWithoutExchangeAccountsInputSchema) ]).optional(),
  connectOrCreate: z.lazy(() => UserCreateOrConnectWithoutExchangeAccountsInputSchema).optional(),
  connect: z.lazy(() => UserWhereUniqueInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserCreateNestedOneWithoutExchangeAccountsInput>;

export default UserCreateNestedOneWithoutExchangeAccountsInputSchema;
