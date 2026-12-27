import { z } from 'zod';

export const OrderScalarFieldEnumSchema = z.enum(['id','status','type','entityType','side','price','stopPrice','relativePrice','filledPrice','fee','symbol','exchangeAccountId','exchangeOrderId','quantity','smartTradeId','createdAt','placedAt','syncedAt','filledAt','updatedAt']);

export default OrderScalarFieldEnumSchema;
