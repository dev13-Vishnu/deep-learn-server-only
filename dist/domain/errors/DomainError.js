export class DomainError extends Error {
    code;
    details;
    constructor(code, message, details) {
        super(message);
        Object.setPrototypeOf(this, new.target.prototype);
        this.name = new.target.name;
        this.code = code;
        if (details !== undefined) {
            this.details = details;
        }
        if (typeof Error.captureStackTrace === 'function') {
            Error.captureStackTrace(this, new.target);
        }
    }
}
export class ValidationError extends DomainError {
    constructor(message, details) {
        super('VALIDATION_ERROR', message, details);
    }
}
export class UnauthorizedError extends DomainError {
    constructor(message, details) {
        super('UNAUTHORIZED', message, details);
    }
}
export class ForbiddenError extends DomainError {
    constructor(message, details) {
        super('FORBIDDEN', message, details);
    }
}
export class NotFoundError extends DomainError {
    constructor(message, details) {
        super('NOT_FOUND', message, details);
    }
}
export class ConflictError extends DomainError {
    constructor(message, details) {
        super('CONFLICT', message, details);
    }
}
export class InvalidStateTransitionError extends DomainError {
    constructor(message, details) {
        super('INVALID_STATE_TRANSITION', message, details);
    }
}
//# sourceMappingURL=DomainError.js.map