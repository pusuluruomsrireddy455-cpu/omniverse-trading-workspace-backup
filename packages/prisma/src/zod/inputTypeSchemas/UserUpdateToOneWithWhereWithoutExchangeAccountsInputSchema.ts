import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { UserWhereInputSchema } from './UserWhereInputSchema';
import { UserUpdateWithoutExchangeAccountsInputSchema } from './UserUpdateWithoutExchangeAccountsInputSchema';
import { UserUncheckedUpdateWithoutExchangeAccountsInputSchema } from './UserUncheckedUpdateWithoutExchangeAccountsInputSchema';

export const UserUpdateToOneWithWhereWithoutExchangeAccountsInputSchema: z.ZodType<Prisma.UserUpdateToOneWithWhereWithoutExchangeAccountsInput> = z.object({
  where: z.lazy(() => UserWhereInputSchema).optional(),
  data: z.union([ z.lazy(() => UserUpdateWithoutExchangeAccountsInputSchema),z.lazy(() => UserUncheckedUpdateWithoutExchangeAccountsInputSchema) ]),
}).strict() as z.ZodType<Prisma.UserUpdateToOneWithWhereWithoutExchangeAccountsInput>;

export default UserUpdateToOneWithWhereWithoutExchangeAccountsInputSchema;
