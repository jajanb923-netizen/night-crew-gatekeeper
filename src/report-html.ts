export function renderHtml(markdown: string, title: string): string {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const escapedTitle = esc(title);
  const escapedMarkdown = esc(markdown);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>${escapedTitle}</title>
<style>
  body {font-family: Arial, Helvetica, sans-serif; margin:0; padding:0; background:#121212; color:#e0e0e0; display:flex; justify-content:center;}
  .container {max-width:860px; padding:20px;}
  header {background:#1e1e1e; padding:10px; text-align:center;}
  h1 {margin:0; font-size:2em;}
  pre {white-space:pre-wrap; word-wrap:break-word;}
</style>
</head>
<body>
<div class="container">
<header><h1>${escapedTitle}</h1></header>
<pre>${escapedMarkdown}</pre>
</div>
</body>
</html>`;
}
