# llm-tool-convert

Convert tool and function definitions between OpenAI, Anthropic, Gemini and MCP formats, including Gemini schema cleanup and OpenAI strict mode.

Zero dependencies. ESM, with TypeScript types. Node 18+.

```sh
npm install llm-tool-convert
```

## Usage

```js
import convert, { convertToolChoice } from "llm-tool-convert";

const openaiTools = convert(mcpTools, { from: "mcp", to: "openai" });
const geminiTools = convert(openaiTools, { from: "openai", to: "gemini" });   // [{ functionDeclarations: [...] }]
const strict = convert(tools, { from: "anthropic", to: "openai", strict: true });

convertToolChoice({ name: "search" }, "anthropic");   // { type: "tool", name: "search" }
convertToolChoice("required", "gemini");              // { functionCallingConfig: { mode: "ANY" } }
```

Gemini does not accept every JSON Schema keyword, so `additionalProperties`, `default`, `$schema`, `examples` and similar are removed, and `["string","null"]` becomes `type: "string", nullable: true`. Pass `upperCaseTypes: true` for the older uppercase style (`STRING`).
`strict: true` makes OpenAI structured tools: every field required, optional fields become nullable, `additionalProperties: false`.

## License

MIT, by Ahmad Hassan Khan (Hassan AI Labs).
