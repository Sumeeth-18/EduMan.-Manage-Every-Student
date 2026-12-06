# AI Studio Capability Check

Before relying on any uploaded instructions or external tool, ask the current AI Studio Build environment:

1. Can you enumerate and read every uploaded artifact by filename?
2. Can you read nested folders, or do files need to be uploaded individually?
3. Do uploaded artifacts persist across sessions and code-generation iterations?
4. Can you execute local shell commands in the project environment?
5. Can you launch a real browser automation tool or connect to an MCP server?
6. Can you inspect browser console and network requests?
7. Can you access the GitHub repository directly, or only files manually imported/synced?

Require a concrete demonstration for each “yes” answer. Do not infer tool support from the existence of an app preview or GitHub integration.
