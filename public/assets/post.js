(() => {
  const wrap = document.createElement("div");
  wrap.className = "progress-container";
  const bar = document.createElement("div");
  bar.className = "progress-bar";
  wrap.appendChild(bar);
  document.body.appendChild(wrap);

  document.addEventListener("scroll", () => {
    const top = document.documentElement.scrollTop || document.body.scrollTop;
    const h = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    bar.style.width = h > 0 ? `${(top / h) * 100}%` : "0%";
  });

  document.querySelectorAll("pre.astro-code").forEach(pre => {
    const parent = pre.parentElement;
    if (!parent) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "copy-code font-pixel";
    btn.textContent = "Copy";
    btn.addEventListener("click", async () => {
      const code = pre.querySelector("code");
      await navigator.clipboard.writeText(code?.innerText ?? "");
      btn.textContent = "Copied";
      setTimeout(() => { btn.textContent = "Copy"; }, 700);
    });
    parent.appendChild(btn);
  });
})();
