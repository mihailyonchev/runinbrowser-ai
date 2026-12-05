import MarkdownIt from "markdown-it";
import hljs from "highlight.js/lib/common";

/**
 * Markdown renderer for model output.
 * `html` stays disabled (markdown-it default), so model text is never injected as raw HTML.
 */
export const md = new MarkdownIt({ linkify: true, breaks: true });

const escapeHtml = md.utils.escapeHtml;

// Code blocks: language label, copy button, syntax highlighting
md.renderer.rules.fence = (tokens, idx) => {
  const token = tokens[idx]!;
  const language = token.info.trim().split(/\s+/)[0] ?? "";
  const highlighted =
    language && hljs.getLanguage(language)
      ? hljs.highlight(token.content, { language, ignoreIllegals: true }).value
      : escapeHtml(token.content);
  return (
    `<div class="pb-code">` +
    `<div class="pb-code-head"><span>${escapeHtml(language || "text")}</span>` +
    `<button type="button" class="pb-code-copy" data-copy-code>Copy</button></div>` +
    `<pre><code class="hljs">${highlighted}</code></pre></div>`
  );
};

// Links open in a new tab and never hand over window.opener
const renderLinkOpen =
  md.renderer.rules.link_open ??
  ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));
md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  tokens[idx]!.attrSet("target", "_blank");
  tokens[idx]!.attrSet("rel", "noopener noreferrer");
  return renderLinkOpen(tokens, idx, options, env, self);
};

// Wide tables scroll inside their own box instead of stretching the message
md.renderer.rules.table_open = () => `<div class="pb-table"><table>`;
md.renderer.rules.table_close = () => `</table></div>`;

export function renderMarkdown(text: string): string {
  return md.render(text);
}
