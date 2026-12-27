import { z } from 'zod';

export const SmartTradeScalarFieldEnumSchema = z.enum(['id','type','entryType','takeProfitType','symbol','ref','exchangeAccountId','botId','ownerId','createdAt','updatedAt']);

export default SmartTradeScalarFieldEnumSchema;
