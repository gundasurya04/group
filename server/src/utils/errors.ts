import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

export class AppError extends Error {
  status: number;
  errorLabel: string;
  fieldErrors?: Record<string, string>;

  constructor(
    status: number,
    errorLabel: string,
    message: string,
    fieldErrors?: Record<string, string>
  ) {
    super(message);
    this.status = status;
    this.errorLabel = errorLabel;
    this.fieldErrors = fieldErrors;
  }
}

export class BadRequestError extends AppError {
  constructor(message: string, fieldErrors?: Record<string, string>) {
    super(400, "Bad Request", message, fieldErrors);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required.") {
    super(401, "Unauthorized", message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to perform this action.") {
    super(403, "Forbidden", message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found.") {
    super(404, "Not Found", message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, "Conflict", message);
  }
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of err.issues) {
      const path = issue.path.join(".") || "body";
      fieldErrors[path] = issue.message;
    }
    const firstMsg = err.issues[0]?.message || "Validation failed.";
    res.status(400).json({
      timestamp: new Date().toISOString(),
      status: 400,
      error: "Validation Error",
      message: firstMsg,
      path: req.originalUrl,
      fieldErrors,
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.status).json({
      timestamp: new Date().toISOString(),
      status: err.status,
      error: err.errorLabel,
      message: err.message,
      path: req.originalUrl,
      fieldErrors: err.fieldErrors || {},
    });
    return;
  }

  console.error("[GroupCart API Error]", err);
  res.status(500).json({
    timestamp: new Date().toISOString(),
    status: 500,
    error: "Internal Server Error",
    message: err instanceof Error ? err.message : "Unexpected server error.",
    path: req.originalUrl,
    fieldErrors: {},
  });
}
