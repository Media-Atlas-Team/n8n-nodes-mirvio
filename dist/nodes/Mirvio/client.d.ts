export type MirvioOperation = 'list_tools' | 'get_capabilities' | 'get_account' | 'create_upload' | 'confirm_upload' | 'submit_jobs' | 'get_job_status' | 'get_download_url';
export interface MirvioClientConfig {
    baseUrl?: string;
    mcpToken: string;
    fetchImpl?: typeof fetch;
}
export interface MirvioOperationParams {
    filename?: string;
    contentType?: string;
    sizeBytes?: number;
    uploadId?: string;
    receipt?: string;
    operations?: unknown[] | string;
    acknowledgeVideoJobs?: number;
    requestKey?: string;
    batchId?: string;
    jobId?: string;
    extraArguments?: Record<string, unknown> | string;
}
export declare class MirvioMcpError extends Error {
    readonly status: number;
    readonly code: string | number;
    readonly endpoint: string;
    readonly retryable: boolean;
    readonly details?: unknown;
    constructor(options: {
        message: string;
        status: number;
        code: string | number;
        endpoint: string;
        details?: unknown;
    });
}
export declare const DEFAULT_MIRVIO_BASE_URL = "https://mirvio.ai";
export declare const MIRVIO_MCP_PATH = "/api/mcp";
export declare function resolveMirvioMcpUrl(raw?: string): string;
export declare function buildMirvioJsonRpcBody(operation: MirvioOperation, params: MirvioOperationParams, requestId?: number): Record<string, unknown>;
export declare function parseStreamableHttpPayload(bodyText: string, contentType: string, endpoint: string): Record<string, unknown>;
export declare function executeMirvioOperation(operation: MirvioOperation, params: MirvioOperationParams, config: MirvioClientConfig): Promise<Record<string, unknown>>;
