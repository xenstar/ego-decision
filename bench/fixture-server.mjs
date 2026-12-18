import { createServer } from "node:http";

const page = (title, body) => `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>${title}</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 720px; margin: 40px auto; line-height: 1.5; }
  nav a { margin-right: 16px; }
  input, select, textarea, button { font-size: 16px; padding: 6px 10px; margin: 4px 0; }
  label { display: block; margin-top: 10px; }
</style></head>
<body>
<nav><a href="/">Home</a> <a href="/category/widgets">Widgets</a> <a href="/article">Article</a> <a href="/docs">Docs</a></nav>
<h1>${title}</h1>
${body}
</body></html>`;

const pages = {
  "/": () => page("Fixture Home", `
    <form action="/results" method="get">
      <label for="q">Search the catalog</label>
      <input id="q" name="q" placeholder="Search products" />
      <button type="submit">Search</button>
    </form>
    <ul>
      <li><a href="/category/widgets">Widgets</a></li>
      <li><a href="/article">Article</a></li>
      <li><a href="/docs">Docs</a></li>
      <li><a href="/target" target="_blank">Target Page</a></li>
    </ul>`),
  "/results": (q) => page("Search Results", `
    <p>Results for: <strong>${q || "nothing"}</strong></p>
    <ul><li><a href="/product/aurora-lamp">Aurora Lamp</a></li></ul>`),
  "/category/widgets": () => page("Widgets", `
    <ul>
      <li><a href="/product/blue-widget">Blue Widget</a></li>
      <li><a href="/product/red-widget">Red Widget</a></li>
    </ul>`),
  "/product/blue-widget": () => page("Blue Widget", "<p>Price: $12. Blue Widget details.</p>"),
  "/product/red-widget": () => page("Red Widget", "<p>Price: $15. Red Widget details.</p>"),
  "/product/aurora-lamp": () => page("Aurora Lamp", "<p>Price: $30. Aurora Lamp details.</p>"),
  "/list": (q) => {
    const p = Number(q.get("page") || "1");
    const items = p === 1
      ? `<ul><li><a href="/item/alpha">Alpha Item</a></li><li><a href="/item/beta">Beta Item</a></li></ul><p><a href="/list?page=2">Next</a></p>`
      : `<ul><li><a href="/item/target-item">Target Item</a></li></ul><p><a href="/list?page=1">Previous</a></p>`;
    return page("Item List", `<p>Page ${p}</p>${items}`);
  },
  "/item/target-item": () => page("Target Item", "<p>You found the Target Item.</p>"),
  "/item/alpha": () => page("Alpha Item", "<p>Alpha.</p>"),
  "/item/beta": () => page("Beta Item", "<p>Beta.</p>"),
  "/contact": () => page("Contact", `
    <form action="/thanks" method="get">
      <label for="name">Name</label><input id="name" name="name" />
      <label for="email">Email</label><input id="email" name="email" />
      <button type="submit">Send message</button>
    </form>`),
  "/thanks": (q) => page("Thank you", `<p>Thanks, ${q.get("name") || "friend"}. Your message was sent.</p>`),
  "/target": () => page("Target Page", "<p>This is the target page.</p>"),
  "/plans": () => page("Plans", `
    <form action="/choice" method="get">
      <label for="plan">Choose a plan</label>
      <select id="plan" name="plan">
        <option value="free">Free</option>
        <option value="pro">Pro</option>
        <option value="team">Team</option>
      </select>
      <button type="submit">Continue</button>
    </form>`),
  "/choice": (q) => page("Plan chosen", `<p>Selected plan: ${q.get("plan") || "none"}.</p>`),
  "/article": () => page("Article", "<p>The secret code word is ORCHID-42. Keep it for your report.</p>"),
  "/docs": () => page("Docs", "<ul><li><a href='/docs/api'>API Reference</a></li></ul>"),
  "/docs/api": () => page("API Reference", "<p>Your API token is TOKEN-7F3A.</p>"),
};

export const TASKS = [
  { id: "search", goal: "Type aurora into the search box and submit the search", path: "/", until: "/results?q=aurora", texts: ["aurora"], mustRequest: ["/results?q=aurora"] },
  { id: "click-chain", goal: "Open the Widgets category, then open the Blue Widget product", path: "/", until: "/product/blue-widget", mustRequest: ["/category/widgets", "/product/blue-widget"] },
  { id: "pagination", goal: "Click Next to go to page 2, then open the Target Item", path: "/list?page=1", until: "/item/target-item", mustRequest: ["/list?page=2", "/item/target-item"] },
  { id: "form", goal: "Fill the contact form: name Ada, email ada@example.com. Then click Send message", path: "/contact", until: "/thanks", texts: ["Ada", "ada@example.com"], mustRequest: ["/thanks", "name=Ada", "email=ada%40example.com"] },
  { id: "new-tab", goal: "Click the Target Page link", path: "/", until: "/target", mustRequest: ["/target"] },
  { id: "select", goal: "Choose the Pro plan in the dropdown and click Continue", path: "/plans", until: "/choice?plan=pro", mustRequest: ["/choice?plan=pro"] },
  { id: "read", goal: "Open the Article and find the code word", path: "/", until: "/article", mustRequest: ["/article"], answerContains: "ORCHID-42" },
  { id: "multi-step", goal: "Open Docs, then open API Reference and find the API token", path: "/", until: "/docs/api", mustRequest: ["/docs", "/docs/api"], answerContains: "TOKEN-7F3A" },
];

export function createFixtureServer() {
  const requests = [];
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    requests.push(url.pathname + url.search);
    const handler = pages[url.pathname];
    if (!handler) {
      res.writeHead(404, { "content-type": "text/html; charset=utf-8" });
      res.end(page("Not found", "<p>404</p>"));
      return;
    }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    res.end(handler(url.searchParams));
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}`, requests });
    });
  });
}
