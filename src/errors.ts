export class AppError extends Error {
  constructor(
    message: string,
    public readonly status = 500,
    public readonly code = "APP_ERROR"
  ) {
    super(message);
    this.name = "AppError";
  }
}

export class UnsupportedProviderError extends AppError {
  constructor(provider: string) {
    super(`Provider no soportado: ${provider}`, 400, "UNSUPPORTED_PROVIDER");
  }
}

export class ProviderRequestError extends AppError {
  constructor(message: string, status = 502) {
    super(message, status, "PROVIDER_REQUEST_ERROR");
  }
}
