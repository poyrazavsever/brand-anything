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
 * (Higgsfield CLI, fal and Replicate HTTP APIs, and the demo provider).
 */
export interface Provider {
  readonly name: string;
  /**
   * The unit `estimate` returns, for people: "kredi" (Higgsfield, the default)
   * or "USD". `approximate` when the prices are list prices, not a quote.
   */
  readonly unit?: { label: string; approximate?: boolean };
  /**
   * How dependency outputs are handed over as image references: Higgsfield
   * takes its own job ids ("id", the default); HTTP APIs need the image itself,
   * so they get the downloaded file's absolute path ("file").
   */
  readonly references?: "id" | "file";
  /** Saves a finished result; for APIs whose result URLs need auth. */
  download?(url: string, dest: string): Promise<void>;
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
