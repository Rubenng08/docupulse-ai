import { NextResponse } from "next/server";
import { AppError, toAppError } from "./errors";

/** Standard JSON error envelope for every API route. */
export function errorResponse(err: unknown): NextResponse {
  const appErr = toAppError(err);
  return NextResponse.json(
    {
      error: {
        code: appErr.code,
        message: appErr.userMessage,
        detail: appErr.message !== appErr.userMessage ? appErr.message : undefined,
      },
    },
    { status: appErr.status }
  );
}
