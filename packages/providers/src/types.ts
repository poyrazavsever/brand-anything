import type { GenerationJob } from "@brand-anything/core";

/** A job as handed to a provider, with dependency outputs already resolved. */
export interface ProviderRequest {
  job: GenerationJob;
  /** Provider-side ids of finished jobs whose outputs feed this one as image references. */
  imageReferences: string[];
}

export type RemoteStatus = "queued" | "in_progress" | "completed" | "failed" | "nsfw" | "canceled" | "unknown";

export interface RemoteJob {
  /** Provider-side job id. */
  id: string;
  status: RemoteStatus;
  resultUrl?: string;
  previewUrl?: string;
  raw?: unknown;
}

/**
 * The contract every image provider adapter implements
 * (Higgsfield first; fal and Replicate later).
 */
export interface Provider {
  readonly name: string;
  /** Throws a ProviderError with a clear message if the job can't be sent as-is. */
  validate(req: ProviderRequest): void;
  /** Estimated cost in the provider's own unit (Higgsfield: credits). Creates no job. */
  estimate(req: ProviderRequest): Promise<number>;
  /** Starts the job and returns at once. */
  submit(req: ProviderRequest): Promise<RemoteJob>;
  /** Blocks until the job reaches a terminal status. */
  wait(id: string, opts?: { timeoutMs?: number }): Promise<RemoteJob>;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly jobId?: string,
    readonly detail?: string,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}
