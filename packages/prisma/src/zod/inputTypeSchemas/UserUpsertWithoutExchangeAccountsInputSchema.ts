import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { UserUpdateWithoutExchangeAccountsInputSchema } from './UserUpdateWithoutExchangeAccountsInputSchema';
import { UserUncheckedUpdateWithoutExchangeAccountsInputSchema } from './UserUncheckedUpdateWithoutExchangeAccountsInputSchema';
import { UserCreateWithoutExchangeAccountsInputSchema } from './UserCreateWithoutExchangeAccountsInputSchema';
import { UserUncheckedCreateWithoutExchangeAccountsInputSchema } from './UserUncheckedCreateWithoutExchangeAccountsInputSchema';
import { UserWhereInputSchema } from './UserWhereInputSchema';

export const UserUpsertWithoutExchangeAccountsInputSchema: z.ZodType<Prisma.UserUpsertWithoutExchangeAccountsInput> = z.object({
  update: z.union([ z.lazy(() => UserUpdateWithoutExchangeAccountsInputSchema),z.lazy(() => UserUncheckedUpdateWithoutExchangeAccountsInputSchema) ]),
  create: z.union([ z.lazy(() => UserCreateWithoutExchangeAccountsInputSchema),z.lazy(() => UserUncheckedCreateWithoutExchangeAccountsInputSchema) ]),
  where: z.lazy(() => UserWhereInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserUpsertWithoutExchangeAccountsInput>;

export default UserUpsertWithoutExchangeAccountsInputSchema;
