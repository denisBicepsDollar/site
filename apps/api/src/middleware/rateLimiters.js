import rateLimit from "express-rate-limit";

export const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 минут
    max: 500,
    // SSR catalog requests come from the shared Next container. The edge nginx
    // rate-limits clients; counting these by container IP blocks every shopper.
    skip: req => req.method === "GET" && /^\/v1\/products(?:\/|$)/.test(req.path),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
        status: 'error',
        message: 'Too many requests. Please try again later.',
    },
});
export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 минут
    max: 30,
    statusCode: 429,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
        status: 'error',
        message: 'Too many requests. Please try again later.',
    },
});
