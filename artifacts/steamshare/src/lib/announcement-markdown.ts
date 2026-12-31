export function renderAnnouncementMarkdown(text: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  };
  const links: string[] = [];
  let rendered = text.replace(/[&<>"']/g, (char) => entities[char]);

  rendered = rendered.replace(
    /\[([^\]]+)\]\((https?:\/\/[^)\s]+|mailto:[^)\s]+|\/(?!\/)[^)\s]*|#[^)\s]*)\)/gi,
    (_match, label: string, href: string) => {
      const token = `\uE000${links.length}\uE001`;
      links.push(
        `<a href="${href}" target="_blank" rel="noopener noreferrer" class="text-primary underline">${label}</a>`,
      );
      return token;
    },
  );

  rendered = rendered
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/__(.+?)__/g, "<u>$1</u>")
    .replace(/_(.+?)_/g, "<em>$1</em>")
    .replace(/`(.+?)`/g, '<code class="rounded bg-muted px-1 font-mono text-xs">$1</code>')
    .replace(/\n/g, "<br/>");

  return links.reduce(
    (result, link, index) => result.replace(`\uE000${index}\uE001`, link),
    rendered,
  );
}
