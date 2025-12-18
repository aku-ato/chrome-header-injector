# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Chrome Manifest V3 extension that injects custom HTTP headers into all outgoing requests. Uses `declarativeNetRequest` API for header modification.

## Architecture

```
popup.js (UI) → chrome.runtime.sendMessage → background.js (service worker)
                                                    ↓
                                            declarativeNetRequest rules
```

**Data flow:**
1. User configures headers in popup UI
2. Popup saves to `chrome.storage.local` and sends message to background
3. Background service worker updates `declarativeNetRequest` dynamic rules
4. Rules apply headers to all matching requests

**Storage schema:**
```javascript
{
  headers: [{ name: string, value: string, enabled: boolean }],
  enabled: boolean  // global toggle
}
```

## Development

**Load extension in Chrome:**
1. Navigate to `chrome://extensions/`
2. Enable "Developer mode"
3. Click "Load unpacked" and select this directory

**Testing changes:**
- Popup changes: Close and reopen popup
- Background script changes: Click refresh icon on extension card in `chrome://extensions/`
- Manifest changes: Reload extension entirely

**Debugging:**
- Popup: Right-click extension icon → "Inspect popup"
- Background: `chrome://extensions/` → "Inspect views: service worker"
- Network rules: `chrome://net-internals/#events` or DevTools Network tab

## Key Implementation Details

- Single rule with multiple header operations (not one rule per header)
- Rules applied to all resource types including websockets
- `urlFilter: '*'` matches all URLs
- Headers validated before rule creation: must have non-empty `name` and `value`
- Import/export uses JSON format with timestamp
