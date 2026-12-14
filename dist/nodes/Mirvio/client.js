"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MIRVIO_MCP_PATH = exports.DEFAULT_MIRVIO_BASE_URL = exports.MirvioMcpError = void 0;
exports.resolveMirvioMcpUrl = resolveMirvioMcpUrl;
exports.buildMirvioJsonRpcBody = buildMirvioJsonRpcBody;
exports.parseStreamableHttpPayload = parseStreamableHttpPayload;
exports.executeMirvioOperation = executeMirvioOperation;
class MirvioMcpError extends Error {
    status;
    code;
    endpoint;
    retryable;
    details;
    constructor(options) {
        super(options.message);
        this.name = 'MirvioMcpError';
        this.status = options.status;
        this.code = options.code;
        this.endpoint = options.endpoint;
        this.retryable = false;
        this.details = options.details;
    }
}
exports.MirvioMcpError = MirvioMcpError;
exports.DEFAULT_MIRVIO_BASE_URL = 'https://mirvio.ai';
exports.MIRVIO_MCP_PATH = '/api/mcp';
function resolveMirvioMcpUrl(raw) {
    const candidate = (raw ?? exports.DEFAULT_MIRVIO_BASE_URL).trim();
    let parsed;
    try {
        parsed = new URL(candidate);
    }
    catch {
        throw new MirvioMcpError({
            message: `Invalid Mirvio base URL: "${candidate}"`,
            status: 0,
            code: 'INVALID_BASE_URL',
            endpoint: candidate,
        });
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new MirvioMcpError({
            message: `Unsupported Mirvio URL protocol: ${parsed.protocol}`,
            status: 0,
            code: 'INVALID_BASE_URL',
            endpoint: candidate,
        });
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    if (cleanPath.endsWith('/api/mcp')) {
        return `${parsed.origin}${cleanPath}`;
    }
    return `${parsed.origin}${cleanPath}${exports.MIRVIO_MCP_PATH}`;
}
function parseJsonObjectParam(raw, fieldName) {
    if (!raw)
        return {};
    if (typeof raw === 'string') {
        const trimmed = raw.trim();
        if (!trimmed)
            return {};
        let parsed;
        try {
            parsed = JSON.parse(trimmed);
        }
        catch {
            throw new MirvioMcpError({
                message: `Invalid JSON in "${fieldName}".`,
                status: 0,
                code: 'INVALID_PARAMETER',
                endpoint: exports.MIRVIO_MCP_PATH,
            });
        }
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            throw new MirvioMcpError({
                message: `"${fieldName}" must be a JSON object.`,
                status: 0,
                code: 'INVALID_PARAMETER',
                endpoint: exports.MIRVIO_MCP_PATH,
            });
        }
        return parsed;
    }
    return raw;
}
function parseOperationsParam(raw) {
    if (Array.isArray(raw)) {
        if (raw.length === 0) {
            throw new MirvioMcpError({
                message: '"operations" must contain 1 to 10 cloud video/audio operations.',
                status: 0,
                code: 'INVALID_PARAMETER',
                endpoint: exports.MIRVIO_MCP_PATH,
            });
        }
        return raw;
    }
    if (typeof raw === 'string' && raw.trim()) {
        let parsed;
        try {
            parsed = JSON.parse(raw);
        }
        catch {
            throw new MirvioMcpError({
                message: '"operations" must be valid JSON array.',
                status: 0,
                code: 'INVALID_PARAMETER',
                endpoint: exports.MIRVIO_MCP_PATH,
            });
        }
        if (!Array.isArray(parsed) || parsed.length === 0) {
            throw new MirvioMcpError({
                message: '"operations" must be a non-empty JSON array of 1 to 10 operations.',
                status: 0,
                code: 'INVALID_PARAMETER',
                endpoint: exports.MIRVIO_MCP_PATH,
            });
        }
        return parsed;
    }
    throw new MirvioMcpError({
        message: '"operations" is required for submit_jobs.',
        status: 0,
        code: 'MISSING_PARAMETER',
        endpoint: exports.MIRVIO_MCP_PATH,
    });
}
function buildMirvioJsonRpcBody(operation, params, requestId = 1) {
    if (operation === 'list_tools') {
        return {
            jsonrpc: '2.0',
            id: requestId,
            method: 'tools/list',
            params: {},
        };
    }
    const extra = parseJsonObjectParam(params.extraArguments, 'extraArguments');
    let toolArgs = { ...extra };
    switch (operation) {
        case 'get_capabilities':
        case 'get_account':
            break;
        case 'create_upload': {
            if (!params.filename?.trim()) {
                throw new MirvioMcpError({
                    message: '"filename" is required for create_upload.',
                    status: 0,
                    code: 'MISSING_PARAMETER',
                    endpoint: exports.MIRVIO_MCP_PATH,
                });
            }
            toolArgs = {
                ...toolArgs,
                filename: params.filename.trim(),
                ...(params.contentType?.trim() ? { contentType: params.contentType.trim() } : {}),
                ...(typeof params.sizeBytes === 'number' && params.sizeBytes > 0
                    ? { sizeBytes: params.sizeBytes }
                    : {}),
            };
            break;
        }
        case 'confirm_upload': {
            if (!params.uploadId?.trim() || !params.receipt?.trim()) {
                throw new MirvioMcpError({
                    message: 'Both "uploadId" and "receipt" are required for confirm_upload.',
                    status: 0,
                    code: 'MISSING_PARAMETER',
                    endpoint: exports.MIRVIO_MCP_PATH,
                });
            }
            toolArgs = {
                ...toolArgs,
                uploadId: params.uploadId.trim(),
                receipt: params.receipt.trim(),
            };
            break;
        }
        case 'submit_jobs': {
            const operations = parseOperationsParam(params.operations);
            if (typeof params.acknowledgeVideoJobs !== 'number' ||
                !Number.isInteger(params.acknowledgeVideoJobs) ||
                params.acknowledgeVideoJobs < 1) {
                throw new MirvioMcpError({
                    message: '"acknowledgeVideoJobs" must be a positive integer matching exact output count for submit_jobs.',
                    status: 0,
                    code: 'MISSING_PARAMETER',
                    endpoint: exports.MIRVIO_MCP_PATH,
                });
            }
            toolArgs = {
                ...toolArgs,
                operations,
                acknowledgeVideoJobs: params.acknowledgeVideoJobs,
                ...(params.requestKey?.trim() ? { requestKey: params.requestKey.trim() } : {}),
            };
            break;
        }
        case 'get_job_status': {
            const batchId = params.batchId?.trim();
            const jobId = params.jobId?.trim();
            if (!batchId && !jobId && Object.keys(extra).length === 0) {
                throw new MirvioMcpError({
                    message: 'Either "batchId" or "jobId" is required for get_job_status.',
                    status: 0,
                    code: 'MISSING_PARAMETER',
                    endpoint: exports.MIRVIO_MCP_PATH,
                });
            }
            toolArgs = {
                ...toolArgs,
                ...(batchId ? { batchId } : {}),
                ...(jobId ? { jobId } : {}),
            };
            break;
        }
        case 'get_download_url': {
            if (!params.jobId?.trim()) {
                throw new MirvioMcpError({
                    message: '"jobId" is required for get_download_url.',
                    status: 0,
                    code: 'MISSING_PARAMETER',
                    endpoint: exports.MIRVIO_MCP_PATH,
                });
            }
            toolArgs = {
                ...toolArgs,
                jobId: params.jobId.trim(),
            };
            break;
        }
        default:
            throw new MirvioMcpError({
                message: `Unsupported Mirvio MCP operation: ${String(operation)}`,
                status: 0,
                code: 'UNSUPPORTED_OPERATION',
                endpoint: exports.MIRVIO_MCP_PATH,
            });
    }
    return {
        jsonrpc: '2.0',
        id: requestId,
        method: 'tools/call',
        params: {
            name: operation,
            arguments: toolArgs,
        },
    };
}
function parseStreamableHttpPayload(bodyText, contentType, endpoint) {
    const isSse = contentType.toLowerCase().includes('text/event-stream');
    if (isSse) {
        const dataPayloads = [];
        for (const line of bodyText.split(/\r?\n/)) {
            if (line.startsWith('data:')) {
                const chunk = line.slice(5).trim();
                if (chunk && chunk !== '[DONE]') {
                    dataPayloads.push(chunk);
                }
            }
        }
        const lastPayload = dataPayloads[dataPayloads.length - 1];
        if (!lastPayload) {
            throw new MirvioMcpError({
                message: `Mirvio MCP SSE stream on ${endpoint} contained no JSON-RPC data payload.`,
                status: 200,
                code: 'EMPTY_SSE_RESPONSE',
                endpoint,
            });
        }
        try {
            const parsed = JSON.parse(lastPayload);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                return parsed;
            }
        }
        catch {
            // fall through to structured error
        }
        throw new MirvioMcpError({
            message: `Mirvio MCP SSE stream on ${endpoint} contained invalid JSON.`,
            status: 200,
            code: 'INVALID_SSE_JSON',
            endpoint,
        });
    }
    try {
        const parsed = JSON.parse(bodyText);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return parsed;
        }
    }
    catch {
        // fall through
    }
    throw new MirvioMcpError({
        message: `Mirvio MCP server returned non-JSON response on ${endpoint}.`,
        status: 200,
        code: 'INVALID_JSON_RESPONSE',
        endpoint,
    });
}
function unwrapMcpToolResult(result, endpoint) {
    if (result.isError === true) {
        const content = Array.isArray(result.content) ? result.content : [];
        const firstText = content.find((c) => Boolean(c) && typeof c === 'object' && typeof c.text === 'string')?.text;
        throw new MirvioMcpError({
            message: `Mirvio MCP tool execution failed: ${firstText ?? 'Tool returned isError=true.'}`,
            status: 200,
            code: 'MCP_TOOL_ERROR',
            endpoint,
            details: result,
        });
    }
    if (result.structuredContent && typeof result.structuredContent === 'object') {
        return {
            ok: true,
            data: result.structuredContent,
            raw: result,
        };
    }
    if (Array.isArray(result.content)) {
        const textBlock = result.content.find((c) => Boolean(c) && typeof c === 'object' && typeof c.text === 'string');
        if (textBlock) {
            try {
                const parsedText = JSON.parse(textBlock.text);
                return {
                    ok: true,
                    data: parsedText,
                    raw: result,
                };
            }
            catch {
                return {
                    ok: true,
                    text: textBlock.text,
                    raw: result,
                };
            }
        }
    }
    return {
        ok: true,
        ...result,
    };
}
async function executeMirvioOperation(operation, params, config) {
    const endpoint = resolveMirvioMcpUrl(config.baseUrl);
    const token = (config.mcpToken ?? '').trim();
    if (!token) {
        throw new MirvioMcpError({
            message: 'Mirvio MCP bearer token is required. Create one at https://mirvio.ai/account.',
            status: 401,
            code: 'MISSING_MCP_TOKEN',
            endpoint,
        });
    }
    const rpcBody = buildMirvioJsonRpcBody(operation, params, 1);
    const fetchFn = config.fetchImpl ?? globalThis.fetch;
    if (typeof fetchFn !== 'function') {
        throw new MirvioMcpError({
            message: 'Global fetch is unavailable in this Node runtime (requires Node 18+).',
            status: 0,
            code: 'FETCH_UNAVAILABLE',
            endpoint,
        });
    }
    // Strictly single request — fail closed on non-2xx or JSON-RPC errors with zero retry loops.
    const response = await fetchFn(endpoint, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json, text/event-stream',
            Authorization: `Bearer ${token}`,
            'User-Agent': 'n8n-nodes-mirvio/1.0.0 (Media Atlas)',
        },
        body: JSON.stringify(rpcBody),
    });
    const bodyText = await response.text();
    const contentType = response.headers?.get?.('content-type') ?? 'application/json';
    if (!response.ok) {
        let errMsg = `Mirvio MCP request failed with HTTP ${response.status} on ${endpoint}.`;
        let rpcCode = response.status === 401
            ? 'UNAUTHORIZED'
            : response.status === 403
                ? 'FORBIDDEN'
                : response.status === 429
                    ? 'QUOTA_EXCEEDED'
                    : `HTTP_${response.status}`;
        let details;
        try {
            const parsedErr = JSON.parse(bodyText);
            details = parsedErr;
            const errObj = parsedErr.error;
            if (errObj && typeof errObj.message === 'string') {
                errMsg = `Mirvio MCP error (${response.status}): ${errObj.message}`;
                if (typeof errObj.code === 'number' || typeof errObj.code === 'string') {
                    rpcCode = errObj.code;
                }
            }
            else if (typeof parsedErr.message === 'string') {
                errMsg = `Mirvio MCP error (${response.status}): ${parsedErr.message}`;
            }
        }
        catch {
            const snippet = bodyText.replace(/\s+/g, ' ').trim().slice(0, 180);
            if (snippet)
                errMsg = `${errMsg} ${snippet}`;
        }
        throw new MirvioMcpError({
            message: errMsg,
            status: response.status,
            code: rpcCode,
            endpoint,
            details,
        });
    }
    const rpcEnvelope = parseStreamableHttpPayload(bodyText, contentType, endpoint);
    if (rpcEnvelope.error && typeof rpcEnvelope.error === 'object') {
        const errObj = rpcEnvelope.error;
        throw new MirvioMcpError({
            message: `Mirvio MCP JSON-RPC error (${String(errObj.code ?? 'UNKNOWN')}): ${String(errObj.message ?? 'Unknown MCP error')}`,
            status: response.status,
            code: typeof errObj.code === 'number' || typeof errObj.code === 'string'
                ? errObj.code
                : 'JSONRPC_ERROR',
            endpoint,
            details: errObj,
        });
    }
    const result = rpcEnvelope.result;
    if (!result || typeof result !== 'object' || Array.isArray(result)) {
        throw new MirvioMcpError({
            message: `Mirvio MCP response missing valid JSON-RPC "result" object on ${endpoint}.`,
            status: response.status,
            code: 'MISSING_JSONRPC_RESULT',
            endpoint,
            details: rpcEnvelope,
        });
    }
    if (operation === 'list_tools') {
        return {
            ok: true,
            ...result,
        };
    }
    return unwrapMcpToolResult(result, endpoint);
}
