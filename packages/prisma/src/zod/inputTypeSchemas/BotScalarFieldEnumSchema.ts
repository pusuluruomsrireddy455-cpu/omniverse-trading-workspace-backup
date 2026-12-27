import { z } from 'zod';

export const BotScalarFieldEnumSchema = z.enum(['id','type','name','label','symbol','enabled','logging','template','timeframe','processing','createdAt','settings','state','exchangeAccountId','ownerId']);

export default BotScalarFieldEnumSchema;
