import { z } from 'zod';

export const BotLogScalarFieldEnumSchema = z.enum(['id','action','triggerEventType','context','error','startedAt','endedAt','createdAt','botId']);

export default BotLogScalarFieldEnumSchema;
