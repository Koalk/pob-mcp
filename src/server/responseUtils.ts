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
function truncateResponse(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }

  const truncated = text.substring(0, maxLength);
  const lastNewline = truncated.lastIndexOf('\n');
  const safeText = lastNewline > 0 ? truncated.substring(0, lastNewline) : truncated;

  const remaining = text.length - safeText.length;
  const remainingLines = text.substring(safeText.length).split('\n').length;

  return safeText + `\n\n[Response truncated: ${remaining} characters, ~${remainingLines} lines remaining]\n` +
         `[Use more specific queries to see detailed information]`;
}

/**
 * Wrap handler result with truncation for large responses
 *
 * @param result - The handler result to wrap
 * @param maxLength - Maximum length before truncation (default: 5000)
 * @returns The result with text truncated if needed
 */
export function wrapWithTruncation(
  result: ToolResponse,
  maxLength: number = DEFAULT_MAX_RESPONSE_CHARS
): ToolResponse {
  if (maxLength <= 0) {
    return result;
  }
  for (const block of result.content) {
    if (block.type === 'text') {
      block.text = truncateResponse(block.text, maxLength);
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
