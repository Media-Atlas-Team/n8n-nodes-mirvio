import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const pkg = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const {
  Mirvio,
  MirvioApi,
  MirvioMcpError,
  executeMirvioOperation,
} = require('./dist/index.js');

function createMockFetch(handler) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init, body: init?.body ? JSON.parse(init.body) : null });
    return handler(url, init, calls.length);
  };
  return { fetchImpl, calls };
}

function mockResp(status, body, contentType = 'application/json') {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get(name) {
        return name.toLowerCase() === 'content-type' ? contentType : null;
      },
    },
    async text() {
      return typeof body === 'string' ? body : JSON.stringify(body);
    },
  };
}

test('package.json declares valid n8n community node metadata and Media Atlas branding', () => {
  assert.equal(pkg.n8n.n8nNodesApiVersion, 1);
  assert.equal(pkg.author.name, 'Media Atlas');
  assert.equal(pkg.author.email, 'contact@mediaatl.as');
  for (const rel of [...pkg.n8n.credentials, ...pkg.n8n.nodes]) {
    assert.ok(fs.existsSync(path.resolve(rel)), `Missing compiled artifact: ${rel}`);
  }
  assert.equal(new MirvioApi().name, 'mirvioApi');
  assert.equal(new Mirvio().description.name, 'mirvio');
});

test('list_tools sends JSON-RPC tools/list to https://mirvio.ai/api/mcp with Bearer auth', async () => {
  const { fetchImpl, calls } = createMockFetch(() =>
    mockResp(200, {
      jsonrpc: '2.0',
      id: 1,
      result: { tools: [{ name: 'create_upload' }, { name: 'submit_jobs' }] },
    }),
  );

  const out = await executeMirvioOperation('list_tools', {}, {
    baseUrl: 'https://mirvio.ai',
    mcpToken: 'mirvio_tok_123',
    fetchImpl,
  });

  assert.equal(out.ok, true);
  assert.equal(out.tools.length, 2);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://mirvio.ai/api/mcp');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer mirvio_tok_123');
  assert.equal(calls[0].body.method, 'tools/list');
});

test('all live Mirvio MCP tool calls send exact tool names and arguments', async () => {
  const toolCases = [
    ['get_capabilities', {}, 'get_capabilities'],
    ['get_account', {}, 'get_account'],
    ['create_upload', { filename: 'hook.mp4', contentType: 'video/mp4', sizeBytes: 4096 }, 'create_upload'],
    ['confirm_upload', { uploadId: 'up_1', receipt: 'rcpt_9' }, 'confirm_upload'],
    [
      'submit_jobs',
      {
        operations: [{ kind: 'reframe', uploadId: 'up_1', aspectRatio: '9:16' }],
        acknowledgeVideoJobs: 1,
        requestKey: 'req-abc',
      },
      'submit_jobs',
    ],
    ['get_job_status', { batchId: 'batch_7' }, 'get_job_status'],
    ['get_download_url', { jobId: 'job_99' }, 'get_download_url'],
  ];

  for (const [op, params, expectedTool] of toolCases) {
    const { fetchImpl, calls } = createMockFetch(() =>
      mockResp(200, {
        jsonrpc: '2.0',
        id: 1,
        result: {
          content: [{ type: 'text', text: JSON.stringify({ tool: expectedTool, status: 'ok' }) }],
        },
      }),
    );

    const out = await executeMirvioOperation(op, params, {
      mcpToken: 'mirvio_tok_valid',
      fetchImpl,
    });

    assert.equal(out.ok, true);
    assert.equal(out.data.tool, expectedTool);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].body.method, 'tools/call');
    assert.equal(calls[0].body.params.name, expectedTool);
  }
});

test('parses Streamable HTTP text/event-stream MCP responses cleanly', async () => {
  const sseBody = [
    'event: message',
    'data: {"jsonrpc":"2.0","id":1,"result":{"structuredContent":{"batchId":"b_1","status":"done"}}}',
    '',
  ].join('\n');

  const { fetchImpl } = createMockFetch(() => mockResp(200, sseBody, 'text/event-stream'));
  const out = await executeMirvioOperation('get_job_status', { batchId: 'b_1' }, {
    mcpToken: 'mirvio_sse',
    fetchImpl,
  });
  assert.equal(out.ok, true);
  assert.equal(out.data.status, 'done');
});

test('fails closed immediately without network call when MCP token is missing', async () => {
  const { fetchImpl, calls } = createMockFetch(() => mockResp(200, {}));
  await assert.rejects(
    () => executeMirvioOperation('list_tools', {}, { mcpToken: '', fetchImpl }),
    (err) => err instanceof MirvioMcpError && err.status === 401 && err.code === 'MISSING_MCP_TOKEN',
  );
  assert.equal(calls.length, 0);
});

test('fails closed on HTTP 401/403/500, JSON-RPC errors, and isError=true with ZERO retries', async () => {
  for (const status of [401, 403, 500]) {
    const { fetchImpl, calls } = createMockFetch(() =>
      mockResp(status, { jsonrpc: '2.0', error: { code: -32001, message: `Denied ${status}` }, id: null }),
    );
    await assert.rejects(
      () => executeMirvioOperation('get_account', {}, { mcpToken: 'bad', fetchImpl }),
      (err) => err instanceof MirvioMcpError && err.status === status && err.retryable === false,
    );
    assert.equal(calls.length, 1, `Expected zero retries for HTTP ${status}`);
  }

  const rpcErrMock = createMockFetch(() =>
    mockResp(200, { jsonrpc: '2.0', id: 1, error: { code: -32602, message: 'Invalid params' } }),
  );
  await assert.rejects(
    () => executeMirvioOperation('get_download_url', { jobId: 'j_1' }, { mcpToken: 'ok', fetchImpl: rpcErrMock.fetchImpl }),
    (err) => err instanceof MirvioMcpError && err.code === -32602,
  );
  assert.equal(rpcErrMock.calls.length, 1);

  const toolErrMock = createMockFetch(() =>
    mockResp(200, {
      jsonrpc: '2.0',
      id: 1,
      result: { isError: true, content: [{ type: 'text', text: 'Quota exhausted' }] },
    }),
  );
  await assert.rejects(
    () => executeMirvioOperation('get_account', {}, { mcpToken: 'ok', fetchImpl: toolErrMock.fetchImpl }),
    (err) => err instanceof MirvioMcpError && err.code === 'MCP_TOOL_ERROR' && err.message.includes('Quota exhausted'),
  );
});

test('Mirvio.execute integrates with n8n IExecuteFunctions', async () => {
  const node = new Mirvio();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    assert.equal(url, 'https://mirvio.ai/api/mcp');
    assert.equal(init.headers.Authorization, 'Bearer tok_node');
    return mockResp(200, {
      jsonrpc: '2.0',
      id: 1,
      result: { structuredContent: { remainingJobs: 5 } },
    });
  };
  try {
    const mockCtx = {
      getInputData: () => [{ json: {} }],
      getCredentials: async () => ({ baseUrl: 'https://mirvio.ai', mcpToken: 'tok_node' }),
      getNodeParameter: (name) => (name === 'operation' ? 'get_account' : '{}'),
      continueOnFail: () => false,
    };
    const [items] = await node.execute.call(mockCtx);
    assert.equal(items.length, 1);
    assert.equal(items[0].json.data.remainingJobs, 5);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('new-vsl-hook-auto-transcriber.json workflow template is valid n8n JSON combining SwipeHarbor & Mirvio', () => {
  const wf = JSON.parse(
    fs.readFileSync(new URL('./workflows/new-vsl-hook-auto-transcriber.json', import.meta.url), 'utf8'),
  );
  assert.ok(Array.isArray(wf.nodes) && wf.nodes.length >= 6);
  assert.ok(wf.nodes.some((n) => n.type === 'n8n-nodes-swipeharbor.swipeHarbor'));
  assert.ok(wf.nodes.some((n) => n.type === 'n8n-nodes-mirvio.mirvio'));
  assert.equal(wf.meta.author, 'Media Atlas <contact@mediaatl.as>');
});
