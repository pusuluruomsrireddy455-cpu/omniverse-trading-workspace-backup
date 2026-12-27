import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { UserCreateWithoutBotsInputSchema } from './UserCreateWithoutBotsInputSchema';
import { UserUncheckedCreateWithoutBotsInputSchema } from './UserUncheckedCreateWithoutBotsInputSchema';
import { UserCreateOrConnectWithoutBotsInputSchema } from './UserCreateOrConnectWithoutBotsInputSchema';
import { UserUpsertWithoutBotsInputSchema } from './UserUpsertWithoutBotsInputSchema';
import { UserWhereUniqueInputSchema } from './UserWhereUniqueInputSchema';
import { UserUpdateToOneWithWhereWithoutBotsInputSchema } from './UserUpdateToOneWithWhereWithoutBotsInputSchema';
import { UserUpdateWithoutBotsInputSchema } from './UserUpdateWithoutBotsInputSchema';
import { UserUncheckedUpdateWithoutBotsInputSchema } from './UserUncheckedUpdateWithoutBotsInputSchema';

export const UserUpdateOneRequiredWithoutBotsNestedInputSchema: z.ZodType<Prisma.UserUpdateOneRequiredWithoutBotsNestedInput> = z.object({
  create: z.union([ z.lazy(() => UserCreateWithoutBotsInputSchema),z.lazy(() => UserUncheckedCreateWithoutBotsInputSchema) ]).optional(),
  connectOrCreate: z.lazy(() => UserCreateOrConnectWithoutBotsInputSchema).optional(),
  upsert: z.lazy(() => UserUpsertWithoutBotsInputSchema).optional(),
  connect: z.lazy(() => UserWhereUniqueInputSchema).optional(),
  update: z.union([ z.lazy(() => UserUpdateToOneWithWhereWithoutBotsInputSchema),z.lazy(() => UserUpdateWithoutBotsInputSchema),z.lazy(() => UserUncheckedUpdateWithoutBotsInputSchema) ]).optional(),
}).strict() as z.ZodType<Prisma.UserUpdateOneRequiredWithoutBotsNestedInput>;

export default UserUpdateOneRequiredWithoutBotsNestedInputSchema;
