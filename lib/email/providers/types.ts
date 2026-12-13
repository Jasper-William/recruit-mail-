export interface SendEmailInput {
  fromEmail: string;
  toEmail: string;
  subject: string;
  body: string;
  /** Optional HTML alternative; when absent the message stays plain text. */
  html?: string;
  idempotencyKey: string;
}
export interface SendEmailResult {
  /** ACCEPTED means the provider accepted the request, NOT that it was delivered. */
  status: "ACCEPTED";
  providerMessageId: string | null;
}
export interface EmailProvider {
  sendEmail(input: SendEmailInput): Promise<SendEmailResult>;
  testConnection(): Promise<{ ok: true }>;
}

export class ProviderError extends Error {
  constructor(
    public code: string,
    message: string,
    public retryable: boolean,
    public unknownOutcome = false,
  ) { super(message); }
}
