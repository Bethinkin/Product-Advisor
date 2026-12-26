const STATUS = {
  unauthorized: 401,
  not_found: 404,
  wrong_step: 409,
  invalid: 422,
  no_speech: 422,
  transcription_failed: 502,
  coach_failed: 502,
} as const;

export class ApiError extends Error {
  code: keyof typeof STATUS;
  status: number;
  extra?: Record<string, unknown>;

  constructor(code: keyof typeof STATUS, message: string, extra?: Record<string, unknown>) {
    super(message);
    this.code = code;
    this.status = STATUS[code];
    this.extra = extra;
  }
}

export function withErrors(handler: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    try {
      return await handler(req);
    } catch (e) {
      if (e instanceof ApiError) {
        return Response.json({ ...e.extra, error: { code: e.code, message: e.message } }, { status: e.status });
      }
      // Only the error's type: its message could contain a transcript.
      console.error("Unhandled error:", e instanceof Error ? e.name : typeof e);
      return Response.json({ error: { code: "internal", message: "Something went wrong. Try again." } }, { status: 500 });
    }
  };
}
