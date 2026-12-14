import type { ICredentialTestRequest, ICredentialType, INodeProperties } from 'n8n-workflow';

export class MirvioApi implements ICredentialType {
  name = 'mirvioApi';
  displayName = 'Mirvio MCP API';
  documentationUrl = 'https://mirvio.ai/mcp';

  properties: INodeProperties[] = [
    {
      displayName: 'Base URL',
      name: 'baseUrl',
      type: 'string',
      default: 'https://mirvio.ai',
      required: true,
      description: 'Mirvio hosted origin (default: https://mirvio.ai; MCP endpoint is /api/mcp).',
    },
    {
      displayName: 'Mirvio MCP Bearer Token',
      name: 'mcpToken',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      required: true,
      description:
        'Personal Mirvio MCP bearer token (MIRVIO_MCP_TOKEN) created at https://mirvio.ai/account.',
    },
  ];

  test: ICredentialTestRequest = {
    request: {
      baseURL: '={{$credentials.baseUrl}}',
      url: '/api/mcp',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        Authorization: '={{"Bearer " + $credentials.mcpToken}}',
      },
      body: {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/list',
        params: {},
      },
    },
  };
}
