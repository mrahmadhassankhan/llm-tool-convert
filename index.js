// Convert tool / function definitions between OpenAI, Anthropic, Gemini and MCP formats.
const GEMINI_DROP = new Set(['$schema', '$id', '$defs', 'definitions', 'additionalProperties', 'default', 'examples', 'exclusiveMinimum', 'exclusiveMaximum', 'patternProperties', 'const', 'title', 'not', 'if', 'then', 'else', 'readOnly', 'writeOnly', 'deprecated', 'contentEncoding', 'contentMediaType']);
function clean(schema, { upper }) {
  if (Array.isArray(schema)) return schema.map((s) => clean(s, { upper }));
  if (!schema || typeof schema !== 'object') return schema;
  const o = {};
  for (const [k, v] of Object.entries(schema)) {
    if (GEMINI_DROP.has(k)) continue;
    if (k === 'properties') { o[k] = Object.fromEntries(Object.entries(v).map(([n, s]) => [n, clean(s, { upper })])); continue; }
    if (k === 'type') {
      if (Array.isArray(v)) { const t = v.filter((x) => x !== 'null'); o.type = t[0] ?? 'string'; if (v.includes('null')) o.nullable = true; }
      else o.type = v;
      if (upper) o.type = String(o.type).toUpperCase(); continue;
    }
    o[k] = typeof v === 'object' ? clean(v, { upper }) : v;
  }
  if (o.const !== undefined) o.enum = [o.const];
  return o;
}
function strictify(s) {
  if (!s || typeof s !== 'object') return s; const o = { ...s };
  if (o.type === 'object' && o.properties) { const keys = Object.keys(o.properties); const req = new Set(o.required ?? []); o.properties = Object.fromEntries(keys.map((k) => { let p = strictify(o.properties[k]); if (!req.has(k) && p.type && !Array.isArray(p.type)) p = { ...p, type: [p.type, 'null'] }; return [k, p]; })); o.required = keys; o.additionalProperties = false; }
  if (o.items) o.items = strictify(o.items);
  return o;
}
const EMPTY = { type: 'object', properties: {} };
export function parse(tool, from) {
  if (from === 'openai') { const f = tool.function ?? tool; return { name: f.name, description: f.description ?? '', parameters: f.parameters ?? EMPTY }; }
  if (from === 'anthropic') return { name: tool.name, description: tool.description ?? '', parameters: tool.input_schema ?? EMPTY };
  if (from === 'mcp') return { name: tool.name, description: tool.description ?? '', parameters: tool.inputSchema ?? EMPTY };
  if (from === 'gemini') return { name: tool.name, description: tool.description ?? '', parameters: lowerTypes(tool.parameters ?? EMPTY) };
  throw new Error('llm-tool-convert: unknown format "' + from + '"');
}
function lowerTypes(s) { if (Array.isArray(s)) return s.map(lowerTypes); if (!s || typeof s !== 'object') return s; return Object.fromEntries(Object.entries(s).map(([k, v]) => [k, k === 'type' && typeof v === 'string' ? v.toLowerCase() : k === 'properties' ? Object.fromEntries(Object.entries(v).map(([n, x]) => [n, lowerTypes(x)])) : typeof v === 'object' ? lowerTypes(v) : v])); }
export function emit(t, to, { strict = false, upperCaseTypes = false } = {}) {
  if (to === 'openai') return { type: 'function', function: { name: t.name, description: t.description, parameters: strict ? strictify(t.parameters) : t.parameters, ...(strict ? { strict: true } : {}) } };
  if (to === 'anthropic') return { name: t.name, description: t.description, input_schema: t.parameters };
  if (to === 'mcp') return { name: t.name, description: t.description, inputSchema: t.parameters };
  if (to === 'gemini') { const hasParams = t.parameters && Object.keys(t.parameters.properties ?? {}).length > 0; return { name: t.name, description: t.description, ...(hasParams ? { parameters: clean(t.parameters, { upper: upperCaseTypes }) } : {}) }; }
  throw new Error('llm-tool-convert: unknown format "' + to + '"');
}
// Convert a list. For Gemini the result is wrapped as [{ functionDeclarations: [...] }] (what the API expects).
export function convert(tools, { from, to, ...opts }) {
  const out = tools.map((t) => emit(parse(t, from), to, opts));
  return to === 'gemini' ? [{ functionDeclarations: out }] : out;
}
export function convertToolChoice(choice, to) {
  const c = choice ?? 'auto'; const name = typeof c === 'object' ? (c.name ?? c.function?.name ?? c.functionCallingConfig?.allowedFunctionNames?.[0]) : null;
  const mode = typeof c === 'string' ? c : name ? 'tool' : 'auto';
  if (to === 'openai') return mode === 'tool' ? { type: 'function', function: { name } } : mode === 'any' || mode === 'required' ? 'required' : mode === 'none' ? 'none' : 'auto';
  if (to === 'anthropic') return mode === 'tool' ? { type: 'tool', name } : mode === 'any' || mode === 'required' ? { type: 'any' } : mode === 'none' ? { type: 'none' } : { type: 'auto' };
  if (to === 'gemini') return { functionCallingConfig: mode === 'tool' ? { mode: 'ANY', allowedFunctionNames: [name] } : { mode: mode === 'any' || mode === 'required' ? 'ANY' : mode === 'none' ? 'NONE' : 'AUTO' } };
  throw new Error('llm-tool-convert: unknown format "' + to + '"');
}
export default convert;
