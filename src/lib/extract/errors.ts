export type ExtractErrorCode =
  | 'INVALID_URL'
  | 'INVALID_PHOTO'
  | 'UPLOAD_FAILED'
  | 'FETCH_FAILED'
  | 'INSUFFICIENT_CONTENT'
  | 'NOT_A_RECIPE'
  | 'QUOTA_EXCEEDED'
  | 'AI_FAILED';

export class ExtractError extends Error {
  readonly code: ExtractErrorCode;

  constructor(code: ExtractErrorCode, detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'ExtractError';
    this.code = code;
  }
}
