/**
 * Response Utilities
 *
 * Utilities for formatting and processing MCP tool responses
 */

type ToolResponse = {
  content: Array<{
    type: string;
    text: string;
  }>;
};

export const DEFAULT_MAX_RESPONSE_CHARS = 5000;

const NARROWING_ARG = /^(limit|max_\w+|search|query|filter|tag_filter|category|section|slot|focus|affix_type)$/;

/** Optional input arguments that can narrow a tool's output, read from its schema. */
export function narrowingArgumentsOf(
  schema: { inputSchema: { properties?: Record<string, unknown>; required?: string[] } } | undefined
): string[] {
  if (!schema) return [];
  const required = new Set(schema.inputSchema.required ?? []);
  return Object.keys(schema.inputSchema.properties ?? {})
    .filter((name) => NARROWING_ARG.test(name) && !required.has(name));
}

/** Parses POB_MAX_RESPONSE_CHARS; 0 disables the cap. */
export function resolveMaxResponseChars(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === '') return DEFAULT_MAX_RESPONSE_CHARS;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 ? value : DEFAULT_MAX_RESPONSE_CHARS;
}

/**
 * Truncate response text if it exceeds a reasonable limit for Claude Desktop.
 * This prevents timeouts and reduces token usage when responses are too large.
 *
 * @param text - The text to truncate
 * @param maxLength - Maximum length before truncation
 * @returns Truncated text with helpful message if truncated
 */
function truncateResponse(text: string, maxLength: number, narrowing: string[]): string {
  if (text.length <= maxLength) {
    return text;
  }

  const truncated = text.substring(0, maxLength);
  const lastNewline = truncated.lastIndexOf('\n');
  const safeText = lastNewline > 0 ? truncated.substring(0, lastNewline) : truncated;

  const remaining = text.length - safeText.length;
  const remainingLines = text.substring(safeText.length).split('\n').length;

  const hint = narrowing.length > 0
    ? `Narrow the output with the ${narrowing.join(', ')} ${narrowing.length > 1 ? 'arguments' : 'argument'}.`
    : `This tool has no argument that narrows the output.`;

  return safeText + `\n\n[Response truncated: omitted ${remaining} of ${text.length} characters (~${remainingLines} lines). ${hint}]`;
}

/**
 * Wrap handler result with truncation for large responses
 *
 * @param result - The handler result to wrap
 * @param maxLength - Maximum length before truncation (default: 5000)
 * @param narrowing - Argument names the footer should point at
 * @returns The result with text truncated if needed
 */
export function wrapWithTruncation(
  result: ToolResponse,
  maxLength: number = DEFAULT_MAX_RESPONSE_CHARS,
  narrowing: string[] = []
): ToolResponse {
  if (maxLength <= 0) {
    return result;
  }
  for (const block of result.content) {
    if (block.type === 'text') {
      block.text = truncateResponse(block.text, maxLength, narrowing);
    }
  }
  return result;
}

export function shouldTruncate(
  toolName: string,
  tools: Array<{ name: string; truncatable?: boolean }>
): boolean {
  const tool = tools.find((t) => t.name === toolName);
  return tool !== undefined && tool.truncatable !== false;
}
