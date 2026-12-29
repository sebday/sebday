const input = document.getElementById("search-input");
const list = document.getElementById("search-results");

if (input instanceof HTMLInputElement && list) {
  let index = [];
  fetch("/search-index.json")
    .then(r => r.json())
    .then(data => {
      if (Array.isArray(data)) index = data;
      const q = new URLSearchParams(location.search).get("q");
      if (q) {
        input.value = q;
        render(q);
      }
    })
    .catch(() => {});

  function render(query) {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    list.replaceChildren();
    if (terms.length === 0) return;
    const hits = index.filter(item => {
      const hay = `${item.title} ${item.tags} ${item.excerpt}`.toLowerCase();
      return terms.every(t => hay.includes(t));
    });
    if (hits.length === 0) {
      const li = document.createElement("li");
      li.className = "muted-sm";
      li.textContent = "No matching posts.";
      list.append(li);
      return;
    }
    for (const hit of hits) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = hit.url;
      a.className = "tile";
      const chrome = document.createElement("p");
      chrome.className = "tile-chrome";
      const dot = document.createElement("span");
      dot.className = "tile-dot";
      const k = document.createElement("span");
      k.textContent = `[${hit.date}]`;
      chrome.append(dot, k);
      const body = document.createElement("div");
      body.className = "tile-body";
      const h2 = document.createElement("h2");
      h2.className = "post-tile-title";
      h2.textContent = hit.title;
      const p = document.createElement("p");
      p.className = "post-desc";
      p.textContent = hit.excerpt;
      body.append(h2, p);
      a.append(chrome, body);
      li.append(a);
      list.append(li);
    }
  }

  input.addEventListener("input", () => render(input.value));
}
