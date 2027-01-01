import { NextResponse } from "next/server";
import { ZodError } from "zod";
import type { ApiErrorBody, ApiSuccess, FieldError } from "@/types";

export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: FieldError[],
  ) {
    super(message);
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

export function ok<T>(data: T, meta?: Record<string, unknown>, status = 200) {
  const body: ApiSuccess<T> = meta ? { data, meta } : { data };
  return NextResponse.json(body, { status });
}

export function created<T>(data: T, location?: string) {
  return NextResponse.json<ApiSuccess<T>>(
    { data },
    {
      status: 201,
      headers: location ? { Location: location } : undefined,
    },
  );
}

export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, "invalid_json", "Body permintaan bukan JSON valid.");
  }
}

export function handleApiError(error: unknown): NextResponse<ApiErrorBody> {
  if (error instanceof ApiError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
      { status: error.statusCode },
    );
  }

  if (error instanceof ZodError) {
    const details: FieldError[] = error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
      code: issue.code,
    }));
    return NextResponse.json(
      {
        error: {
          code: "validation_error",
          message: "Validasi data gagal.",
          details,
        },
      },
      { status: 422 },
    );
  }

  console.error("[api_error]", error);
  return NextResponse.json(
    {
      error: {
        code: "internal_error",
        message: "Terjadi kesalahan pada server.",
      },
    },
    { status: 500 },
  );
}
