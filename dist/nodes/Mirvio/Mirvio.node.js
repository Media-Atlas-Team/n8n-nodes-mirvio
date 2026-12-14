"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Mirvio = void 0;
const client_1 = require("./client");
class Mirvio {
    description = {
        displayName: 'Mirvio',
        name: 'mirvio',
        icon: 'file:mirvio.svg',
        group: ['transform'],
        version: 1,
        subtitle: '={{$parameter["operation"]}}',
        description: 'Thin Streamable HTTP MCP client for Mirvio Cloud Video & Audio Tools (Media Atlas)',
        defaults: {
            name: 'Mirvio',
        },
        inputs: ['main'],
        outputs: ['main'],
        credentials: [
            {
                name: 'mirvioApi',
                required: true,
            },
        ],
        properties: [
            {
                displayName: 'Operation',
                name: 'operation',
                type: 'options',
                noDataExpression: true,
                default: 'list_tools',
                options: [
                    {
                        name: 'List MCP Tools',
                        value: 'list_tools',
                        description: 'JSON-RPC tools/list against https://mirvio.ai/api/mcp',
                        action: 'List Mirvio MCP tools',
                    },
                    {
                        name: 'Get Capabilities',
                        value: 'get_capabilities',
                        description: 'Lists 9 cloud operations, output costs, and effect recipes (free)',
                        action: 'Get cloud capabilities',
                    },
                    {
                        name: 'Get Account',
                        value: 'get_account',
                        description: 'Check Mirvio plan, remaining video jobs, and tool costs (free)',
                        action: 'Get account quota',
                    },
                    {
                        name: 'Create Upload',
                        value: 'create_upload',
                        description: 'Create a 1-hour signed upload URL for a video/audio file (free)',
                        action: 'Create signed upload URL',
                    },
                    {
                        name: 'Confirm Upload',
                        value: 'confirm_upload',
                        description: 'Confirm an uploaded file receipt before submitting jobs (free)',
                        action: 'Confirm file upload',
                    },
                    {
                        name: 'Submit Jobs',
                        value: 'submit_jobs',
                        description: 'Queue 1-10 cloud operations (reframe, compress, metadata, creative_mesh, audio_mesh, thumbnails, audio_split, video_join, audio_join)',
                        action: 'Submit cloud video/audio jobs',
                    },
                    {
                        name: 'Get Job Status',
                        value: 'get_job_status',
                        description: 'Check queued/running/done/failed/canceled/expired status (free)',
                        action: 'Check job status',
                    },
                    {
                        name: 'Get Download URL',
                        value: 'get_download_url',
                        description: 'Fetch a signed 5-minute download URL for a completed job (free)',
                        action: 'Get signed download URL',
                    },
                ],
            },
            {
                displayName: 'Filename',
                name: 'filename',
                type: 'string',
                default: '',
                required: true,
                placeholder: 'vsl-hook-01.mp4',
                displayOptions: {
                    show: { operation: ['create_upload'] },
                },
            },
            {
                displayName: 'Content Type',
                name: 'contentType',
                type: 'string',
                default: 'video/mp4',
                placeholder: 'video/mp4',
                displayOptions: {
                    show: { operation: ['create_upload'] },
                },
            },
            {
                displayName: 'Size (Bytes)',
                name: 'sizeBytes',
                type: 'number',
                default: 0,
                description: 'File size in bytes (max 250 MB free trial, 2 GB paid).',
                displayOptions: {
                    show: { operation: ['create_upload'] },
                },
            },
            {
                displayName: 'Upload ID',
                name: 'uploadId',
                type: 'string',
                default: '',
                required: true,
                displayOptions: {
                    show: { operation: ['confirm_upload'] },
                },
            },
            {
                displayName: 'Upload Receipt',
                name: 'receipt',
                type: 'string',
                default: '',
                required: true,
                displayOptions: {
                    show: { operation: ['confirm_upload'] },
                },
            },
            {
                displayName: 'Operations (JSON Array)',
                name: 'operations',
                type: 'json',
                default: '[{"kind":"reframe","uploadId":"UPLOAD_ID","aspectRatio":"9:16","mode":"blur"}]',
                required: true,
                description: '1-10 operations across reframe, compress, metadata, creative_mesh, audio_mesh, thumbnails, audio_split, video_join, audio_join.',
                displayOptions: {
                    show: { operation: ['submit_jobs'] },
                },
            },
            {
                displayName: 'Acknowledge Video Jobs Count',
                name: 'acknowledgeVideoJobs',
                type: 'number',
                default: 1,
                required: true,
                description: 'Must equal the exact total cloud output count (1-40).',
                displayOptions: {
                    show: { operation: ['submit_jobs'] },
                },
            },
            {
                displayName: 'Idempotency Request Key',
                name: 'requestKey',
                type: 'string',
                default: '',
                description: 'Optional idempotency key to prevent duplicate job submission.',
                displayOptions: {
                    show: { operation: ['submit_jobs'] },
                },
            },
            {
                displayName: 'Batch ID',
                name: 'batchId',
                type: 'string',
                default: '',
                displayOptions: {
                    show: { operation: ['get_job_status'] },
                },
            },
            {
                displayName: 'Job ID',
                name: 'jobId',
                type: 'string',
                default: '',
                required: false,
                displayOptions: {
                    show: { operation: ['get_job_status', 'get_download_url'] },
                },
            },
            {
                displayName: 'Extra Tool Arguments (JSON)',
                name: 'extraArguments',
                type: 'json',
                default: '{}',
                description: 'Optional additional arguments forwarded verbatim to the MCP tool.',
                displayOptions: {
                    hide: { operation: ['list_tools'] },
                },
            },
        ],
    };
    async execute() {
        const items = this.getInputData();
        const returnData = [];
        const creds = ((await this.getCredentials('mirvioApi')) ?? {});
        const clientConfig = {
            baseUrl: typeof creds.baseUrl === 'string' && creds.baseUrl.trim()
                ? creds.baseUrl.trim()
                : client_1.DEFAULT_MIRVIO_BASE_URL,
            mcpToken: typeof creds.mcpToken === 'string' ? creds.mcpToken : '',
        };
        for (let i = 0; i < items.length; i++) {
            try {
                const operation = this.getNodeParameter('operation', i);
                const params = {};
                if (operation !== 'list_tools') {
                    params.extraArguments = this.getNodeParameter('extraArguments', i, '{}');
                }
                if (operation === 'create_upload') {
                    params.filename = String(this.getNodeParameter('filename', i, '') ?? '');
                    params.contentType = String(this.getNodeParameter('contentType', i, '') ?? '');
                    params.sizeBytes = Number(this.getNodeParameter('sizeBytes', i, 0));
                }
                else if (operation === 'confirm_upload') {
                    params.uploadId = String(this.getNodeParameter('uploadId', i, '') ?? '');
                    params.receipt = String(this.getNodeParameter('receipt', i, '') ?? '');
                }
                else if (operation === 'submit_jobs') {
                    params.operations = this.getNodeParameter('operations', i, '[]');
                    params.acknowledgeVideoJobs = Number(this.getNodeParameter('acknowledgeVideoJobs', i, 1));
                    params.requestKey = String(this.getNodeParameter('requestKey', i, '') ?? '');
                }
                else if (operation === 'get_job_status') {
                    params.batchId = String(this.getNodeParameter('batchId', i, '') ?? '');
                    params.jobId = String(this.getNodeParameter('jobId', i, '') ?? '');
                }
                else if (operation === 'get_download_url') {
                    params.jobId = String(this.getNodeParameter('jobId', i, '') ?? '');
                }
                const result = await (0, client_1.executeMirvioOperation)(operation, params, clientConfig);
                returnData.push({
                    json: result,
                    pairedItem: { item: i },
                });
            }
            catch (error) {
                if (this.continueOnFail()) {
                    const err = error;
                    returnData.push({
                        json: {
                            ok: false,
                            error: err.message,
                            code: err.code ?? 'MIRVIO_MCP_ERROR',
                            status: err.status ?? 0,
                            endpoint: err.endpoint ?? '',
                        },
                        pairedItem: { item: i },
                    });
                    continue;
                }
                throw error;
            }
        }
        return [returnData];
    }
}
exports.Mirvio = Mirvio;
