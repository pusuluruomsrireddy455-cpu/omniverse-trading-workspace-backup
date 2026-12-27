import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { UserCreateWithoutSmartTradesInputSchema } from './UserCreateWithoutSmartTradesInputSchema';
import { UserUncheckedCreateWithoutSmartTradesInputSchema } from './UserUncheckedCreateWithoutSmartTradesInputSchema';
import { UserCreateOrConnectWithoutSmartTradesInputSchema } from './UserCreateOrConnectWithoutSmartTradesInputSchema';
import { UserUpsertWithoutSmartTradesInputSchema } from './UserUpsertWithoutSmartTradesInputSchema';
import { UserWhereUniqueInputSchema } from './UserWhereUniqueInputSchema';
import { UserUpdateToOneWithWhereWithoutSmartTradesInputSchema } from './UserUpdateToOneWithWhereWithoutSmartTradesInputSchema';
import { UserUpdateWithoutSmartTradesInputSchema } from './UserUpdateWithoutSmartTradesInputSchema';
import { UserUncheckedUpdateWithoutSmartTradesInputSchema } from './UserUncheckedUpdateWithoutSmartTradesInputSchema';

export const UserUpdateOneRequiredWithoutSmartTradesNestedInputSchema: z.ZodType<Prisma.UserUpdateOneRequiredWithoutSmartTradesNestedInput> = z.object({
  create: z.union([ z.lazy(() => UserCreateWithoutSmartTradesInputSchema),z.lazy(() => UserUncheckedCreateWithoutSmartTradesInputSchema) ]).optional(),
  connectOrCreate: z.lazy(() => UserCreateOrConnectWithoutSmartTradesInputSchema).optional(),
  upsert: z.lazy(() => UserUpsertWithoutSmartTradesInputSchema).optional(),
  connect: z.lazy(() => UserWhereUniqueInputSchema).optional(),
  update: z.union([ z.lazy(() => UserUpdateToOneWithWhereWithoutSmartTradesInputSchema),z.lazy(() => UserUpdateWithoutSmartTradesInputSchema),z.lazy(() => UserUncheckedUpdateWithoutSmartTradesInputSchema) ]).optional(),
}).strict() as z.ZodType<Prisma.UserUpdateOneRequiredWithoutSmartTradesNestedInput>;

export default UserUpdateOneRequiredWithoutSmartTradesNestedInputSchema;
