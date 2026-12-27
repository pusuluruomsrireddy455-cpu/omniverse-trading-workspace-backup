import { initTRPC } from "@trpc/server";
import superjson from "superjson";
import type { Context } from "./utils/context.js";

export const trpc = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape }) {
    const { stack: _stack, ...safeData } = shape.data ?? {};
    return {
      ...shape,
      data: safeData,
    };
  },
});
export const router = trpc.router;
export const mergeRouters = trpc.mergeRouters;
export const middleware = trpc.middleware;
