import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotSelectSchema } from '../inputTypeSchemas/BotSelectSchema';
import { BotIncludeSchema } from '../inputTypeSchemas/BotIncludeSchema';

export const BotArgsSchema: z.ZodType<Prisma.BotDefaultArgs> = z.object({
  select: z.lazy(() => BotSelectSchema).optional(),
  include: z.lazy(() => BotIncludeSchema).optional(),
}).strict();

export default BotArgsSchema;
