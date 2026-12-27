import { z } from 'zod';

export const PaperOrderScalarFieldEnumSchema = z.enum(['id','type','symbol','side','quantity','price','filledPrice','lastTradeTimestamp','status','fee','createdAt']);

export default PaperOrderScalarFieldEnumSchema;
