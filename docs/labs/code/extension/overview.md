# AZ-401 smoke test

Calls a URL until it answers with the expected status and text. It needs no permissions in Azure DevOps.

```yaml
- task: SmokeTest@1
  name: smoke
  inputs:
    url: https://example.com/healthz
    expectedText: ok
- script: echo "The call took $(smoke.durationMs) ms"
```
