export enum ErrorCategory {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  AUTHENTICATION_ERROR = 'AUTHENTICATION_ERROR',
  AUTHORIZATION_ERROR = 'AUTHORIZATION_ERROR',
  NOT_FOUND_ERROR = 'NOT_FOUND_ERROR',
  DUPLICATE_ERROR = 'DUPLICATE_ERROR',
  RATE_LIMIT_ERROR = 'RATE_LIMIT_ERROR',
  TIMEOUT_ERROR = 'TIMEOUT_ERROR',
  DATABASE_ERROR = 'DATABASE_ERROR',
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
}

export type ErrorDetails = Record<string, unknown>;

export class AppError extends Error {
  constructor(
    public readonly category: ErrorCategory,
    message: string,
    public readonly statusCode: number,
    public readonly details?: ErrorDetails,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: ErrorDetails) {
    super(ErrorCategory.VALIDATION_ERROR, message, 400, details);
  }
}

export class AuthenticationError extends AppError {
  constructor(message: string, details?: ErrorDetails) {
    super(ErrorCategory.AUTHENTICATION_ERROR, message, 401, details);
  }
}

export class AuthorizationError extends AppError {
  constructor(message: string, details?: ErrorDetails) {
    super(ErrorCategory.AUTHORIZATION_ERROR, message, 403, details);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string, details?: ErrorDetails) {
    super(ErrorCategory.NOT_FOUND_ERROR, message, 404, details);
  }
}

export class DuplicateError extends AppError {
  constructor(message: string, details?: ErrorDetails) {
    super(ErrorCategory.DUPLICATE_ERROR, message, 409, details);
  }
}

export class RateLimitError extends AppError {
  constructor(message: string, details?: ErrorDetails) {
    super(ErrorCategory.RATE_LIMIT_ERROR, message, 429, details);
  }
}

export class TimeoutError extends AppError {
  constructor(message: string, details?: ErrorDetails) {
    super(ErrorCategory.TIMEOUT_ERROR, message, 504, details);
  }
}

export class DatabaseError extends AppError {
  constructor(message: string, details?: ErrorDetails) {
    super(ErrorCategory.DATABASE_ERROR, message, 500, details);
  }
}
