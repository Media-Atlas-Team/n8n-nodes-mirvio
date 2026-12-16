# n8n-nodes-mirvio

Official thin n8n community node package by **Media Atlas** (`contact@mediaatl.as`) wrapping the hosted **Mirvio** Cloud Video & Audio Streamable HTTP MCP Server (`https://mirvio.ai/api/mcp`, protocol `2025-11-25`, **MCP `v1.2.0`** + **Wave 11** parity), backed by Mirvio's **12-network** paid video & native ad specs (`https://mirvio.ai/ad-specs.json`) and **59 zero-upload browser tools** (including [Meta Ad Preview & Safe Zone](https://mirvio.ai/tools/meta-ad-preview-and-safe-zone) and [Social-to-Native Ad Adapter](https://mirvio.ai/tools/social-to-native-ad-adapter)).

> **Thin Closed-Source Client Notice:** This MIT-licensed package contains only a typed JSON-RPC 2.0 Streamable HTTP MCP client. All video/audio transcoding, Creative Mesh, Audio Mesh, and cloud storage remain hosted on Mirvio.

## Supported Operations (Live `server.json` & `server-card.json` `v1.2.0`)

| Operation | MCP Method / Tool | Cost |
| --- | --- | --- |
| `list_tools` | `tools/list` (8 hosted MCP tools) | Free |
| `get_capabilities` | `tools/call` -> `get_capabilities` | Free |
| `get_account` | `tools/call` -> `get_account` | Free |
| `create_upload` | `tools/call` -> `create_upload` | Free |
| `confirm_upload` | `tools/call` -> `confirm_upload` | Free |
| `submit_jobs` | `tools/call` -> `submit_jobs` (9 cloud video/audio ops) | 1 cloud output / variant |
| `get_job_status` | `tools/call` -> `get_job_status` | Free |
| `get_download_url` | `tools/call` -> `get_download_url` | Free |
| `prepare_swipeharbor_remake_plan` | `tools/call` -> `prepare_swipeharbor_remake_plan` (12-network `/ad-specs.json` remake planner) | Free |

## Credentials

1. Create a personal Mirvio MCP bearer token (`MIRVIO_MCP_TOKEN`) at `https://mirvio.ai/account`.
2. In n8n, create a **Mirvio MCP API** credential:
   - **Base URL:** `https://mirvio.ai` (default; targets `/api/mcp`)
   - **Mirvio MCP Bearer Token:** Your personal token (`Authorization: Bearer <token>`)

## Fail-Closed Guarantees

- Missing tokens fail closed before sending any HTTP request.
- Non-2xx HTTP responses (`401`, `403`, `429`, `5xx`), JSON-RPC `error` envelopes, and MCP `result.isError === true` responses throw a structured `MirvioMcpError` with zero retry loops and zero synthetic fallback data.
- Supports both `application/json` and `text/event-stream` Streamable HTTP MCP responses.

## Ready-to-Import Workflow

- `workflows/new-vsl-hook-auto-transcriber.json` — Combines SwipeHarbor Rumble spoken video ad hooks/transcripts with Mirvio cloud video breakdown & reframe jobs.

## Support & Free Tools

- Hosted MCP Docs (`v1.2.0`, 8 tools / 9 cloud video, audio, metadata & hash ops): `https://mirvio.ai/mcp`
- Chrome Web Store Extension (`Mirvio Downloader v1.7.0`): `https://chromewebstore.google.com/detail/mirvio-downloader/dehkebdjcfhiflbbefoffldchgkfinne`
- Migration Playbooks & Pricing: `https://mirvio.ai/switch` · `https://mirvio.ai/pricing`
- Manifest: `https://mirvio.ai/server.json`
- 12-Network Ad Specs & JSON API: `https://mirvio.ai/specs` · `https://mirvio.ai/ad-specs.json`
- 59 Zero-Upload Browser Tools: `https://mirvio.ai/tools` (incl. `https://mirvio.ai/tools/meta-ad-preview-and-safe-zone` & `https://mirvio.ai/tools/social-to-native-ad-adapter`)
- Publisher: Media Atlas (`contact@mediaatl.as`)
