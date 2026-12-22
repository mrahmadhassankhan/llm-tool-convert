export type Format = 'openai' | 'anthropic' | 'gemini' | 'mcp';
export interface Tool { name: string; description: string; parameters: any }
export interface Options { from: Format; to: Format; strict?: boolean; upperCaseTypes?: boolean }
export function convert(tools: any[], opts: Options): any[];
export function parse(tool: any, from: Format): Tool;
export function emit(tool: Tool, to: Format, opts?: { strict?: boolean; upperCaseTypes?: boolean }): any;
export function convertToolChoice(choice: any, to: 'openai' | 'anthropic' | 'gemini'): any;
export default convert;
