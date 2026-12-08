// ── errorHandler.js ───────────────────────────────────────────────────────────
// Глобальный обработчик ошибок Express (4 аргумента — обязательно).
// Должен регистрироваться ПОСЛЕДНИМ после всех роутов в server.js,
// иначе не будет перехватывать ошибки переданные через next(err).

import {ApiError} from "../utils/ApiError.js";
import config from "../config/index.js"
import getLogger from "../utils/logger.js";
import {loggerStorage} from "./requestContext.js";

const moduleName = 'Middleware'

// PostgreSQL error messages and Drizzle's query/params can contain private form data.
// Only expose SQLSTATE, never the driver's message, detail, query or parameters.
export function databaseSqlState(err) {
    const visited = new Set();
    let current = err;
    while (current && typeof current === 'object' && !visited.has(current)) {
        visited.add(current);
        if (typeof current.code === 'string' && /^[0-9A-Z]{5}$/.test(current.code)) return current.code;
        current = current.cause;
    }
    return undefined;
}
// eslint-disable-next-line no-unused-vars
export default function errorHandler(err, req, res, _next) {

    const request_id = loggerStorage.getStore()?.request_id

    const log = getLogger(moduleName).child({
        function: 'errorHandler',
    })

    if (err instanceof ApiError) {
        log.warn({
            status: err.status,
            message: err.message,
            request_id
        }, 'API Expected Warning');

        return res.status(err.status).json({
            status: 'error',
            request_id,
            message: err.message,
        })
    }

    if (err.name === 'MulterError') {
        const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
        const message = err.code === 'LIMIT_FILE_SIZE' ? 'File too large' : err.message;
        log.warn({status, code: err.code, message, request_id}, 'Upload Warning');
        return res.status(status).json({
            status: 'error',
            request_id,
            message,
        });
    }

    if (err.name === 'ValidationError') {
        log.warn({
            status: 400,
            message: err.message,
            request_id
        }, 'Validation Warning');

        return res.status(400).json({
            status: 'error',
            request_id,
            message: 'Validation error',
        })
    }

    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
        log.warn({
            status: 401,
            message: err.message,
            request_id
        }, 'Token Warning');

        return res.status(401).json({
            status: 'error',
            request_id,
            message: 'Invalid token',
        })
    }

    if (req.path === '/health/') {
        console.log(err.code)
        if (err.code === 'ENOTFOUND' || err.code === 'EAI_AGAIN') {
            log.warn({ status: 503, code: err.code, request_id }, 'Docker container "db" is down');

            return res.status(503).json({
                status: 'degraded',
                timestamp: new Date().toISOString(),
                components: { catalog_db: 'error', reports_db: 'error', users_db: 'error' }
            });
        }

        if (err.code === '57P01' || err.code === 'ECONNREFUSED' || err.severity === 'FATAL') {
            log.warn({ status: 503, code: err.code, message: err.message, request_id }, 'Database pool process error');

            const isCatalog = err.message.includes('catalog') || req.stack?.includes('catalogDbHealth');
            const isReports = err.message.includes('reports') || req.stack?.includes('reportsDbHealth');
            const isUsers = err.message.includes('users') || req.stack?.includes('usersDbHealth');

            return res.status(503).json({
                status: 'degraded',
                timestamp: new Date().toISOString(),
                components: {
                    catalog_db: isCatalog ? 'error' : 'ok',
                    reports_db: isReports ? 'error' : 'ok',
                    users_db: isUsers ? 'error' : 'ok'
                }
            });
        }
    }


    const isDev = config.env === 'development';

    const sqlState = databaseSqlState(err);
    const isDatabaseError = err.name === 'DrizzleQueryError' || Boolean(sqlState);
    log.error({
        status: 500,
        errorType: err.name || 'Error',
        ...(isDatabaseError
            ? {sqlState, message: 'Database operation failed'}
            : {message: err.message, stack: err.stack}),
        request_id,
    }, 'Internal Server Crash');

    return res.status(500).json({
        status: 'error',
        request_id,
        message: 'Internal server error',
        ...(isDev && !isDatabaseError && {details: err.message, stack: err.stack})
    });
}
