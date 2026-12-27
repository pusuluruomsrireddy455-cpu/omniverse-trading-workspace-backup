import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { UserCreateWithoutExchangeAccountsInputSchema } from './UserCreateWithoutExchangeAccountsInputSchema';
import { UserUncheckedCreateWithoutExchangeAccountsInputSchema } from './UserUncheckedCreateWithoutExchangeAccountsInputSchema';
import { UserCreateOrConnectWithoutExchangeAccountsInputSchema } from './UserCreateOrConnectWithoutExchangeAccountsInputSchema';
import { UserUpsertWithoutExchangeAccountsInputSchema } from './UserUpsertWithoutExchangeAccountsInputSchema';
import { UserWhereUniqueInputSchema } from './UserWhereUniqueInputSchema';
import { UserUpdateToOneWithWhereWithoutExchangeAccountsInputSchema } from './UserUpdateToOneWithWhereWithoutExchangeAccountsInputSchema';
import { UserUpdateWithoutExchangeAccountsInputSchema } from './UserUpdateWithoutExchangeAccountsInputSchema';
import { UserUncheckedUpdateWithoutExchangeAccountsInputSchema } from './UserUncheckedUpdateWithoutExchangeAccountsInputSchema';

export const UserUpdateOneRequiredWithoutExchangeAccountsNestedInputSchema: z.ZodType<Prisma.UserUpdateOneRequiredWithoutExchangeAccountsNestedInput> = z.object({
  create: z.union([ z.lazy(() => UserCreateWithoutExchangeAccountsInputSchema),z.lazy(() => UserUncheckedCreateWithoutExchangeAccountsInputSchema) ]).optional(),
  connectOrCreate: z.lazy(() => UserCreateOrConnectWithoutExchangeAccountsInputSchema).optional(),
  upsert: z.lazy(() => UserUpsertWithoutExchangeAccountsInputSchema).optional(),
  connect: z.lazy(() => UserWhereUniqueInputSchema).optional(),
  update: z.union([ z.lazy(() => UserUpdateToOneWithWhereWithoutExchangeAccountsInputSchema),z.lazy(() => UserUpdateWithoutExchangeAccountsInputSchema),z.lazy(() => UserUncheckedUpdateWithoutExchangeAccountsInputSchema) ]).optional(),
}).strict() as z.ZodType<Prisma.UserUpdateOneRequiredWithoutExchangeAccountsNestedInput>;

export default UserUpdateOneRequiredWithoutExchangeAccountsNestedInputSchema;
