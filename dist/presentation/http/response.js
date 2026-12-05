export function sendSuccess(res, data, statusCode = 200) {
    const payload = {
        success: true,
        data,
    };
    return res.status(statusCode).json(payload);
}
export function sendPaginated(res, data, statusCode = 200) {
    return sendSuccess(res, data, statusCode);
}
export function sendError(res, statusCode, code, message, details) {
    const error = {
        code,
        message,
    };
    if (details !== undefined) {
        error.details = details;
    }
    const payload = {
        success: false,
        error,
    };
    return res.status(statusCode).json(payload);
}
//# sourceMappingURL=response.js.map