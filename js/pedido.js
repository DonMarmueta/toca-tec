(() => {
  const params = new URLSearchParams(window.location.search);
  const orderSlug = document.body.dataset.order;
  const dataUrl = document.body.dataset.orderUrl || `/orders/${orderSlug}.json`;
  const storageKey = `toca-pedido-auth:${orderSlug}`;

  const gate = document.getElementById("gate");
  const app = document.getElementById("app");
  const form = document.getElementById("gate-form");
  const passwordInput = document.getElementById("password");
  const gateError = document.getElementById("gate-error");
  const logoutBtn = document.getElementById("logout");

  async function sha256Hex(text) {
    const data = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return [...new Uint8Array(digest)]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  function formatDate(iso) {
    if (!iso) return "—";
    const [y, m, d] = iso.split("-").map(Number);
    if (!y || !m || !d) return iso;
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("pt-BR", {
      timeZone: "UTC",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }

  function stageIndex(order, stageId) {
    return order.stages.findIndex((s) => s.id === stageId);
  }

  function unlock() {
    sessionStorage.setItem(storageKey, "1");
    gate.classList.add("hidden");
    app.classList.remove("hidden");
  }

  function lock() {
    sessionStorage.removeItem(storageKey);
    app.classList.add("hidden");
    gate.classList.remove("hidden");
    if (passwordInput) {
      passwordInput.value = "";
      passwordInput.focus();
    }
  }

  function render(order) {
    const current = order.stages.find((s) => s.id === order.currentStageId) || order.stages[0];
    const currentIdx = stageIndex(order, order.currentStageId);

    document.getElementById("order-number").textContent = order.orderNumber;
    document.getElementById("client-name").textContent = order.clientName;
    document.getElementById("product").textContent = order.product;
    document.getElementById("product-detail").textContent = order.productDetail || "";
    document.getElementById("last-updated").textContent = formatDate(order.lastUpdated);
    document.getElementById("current-stage").textContent = current ? current.title : "—";
    document.getElementById("schedule-note").textContent = order.scheduleNote || "";

    const timeline = document.getElementById("timeline");
    timeline.innerHTML = "";
    order.stages.forEach((stage, idx) => {
      const li = document.createElement("li");
      const done = idx < currentIdx || (idx === currentIdx && stage.id === "enviado");
      const isCurrent = idx === currentIdx;
      li.className = [
        done && !isCurrent ? "is-done" : "",
        isCurrent ? "is-current" : "",
      ]
        .filter(Boolean)
        .join(" ");

      const photosHtml =
        stage.photos && stage.photos.length
          ? `<div class="gallery">${stage.photos
              .map((p) => {
                const isVideo =
                  p.type === "video" || /\.mp4($|\?)/i.test(p.src || "");
                const media = isVideo
                  ? `<video src="${p.src}" poster="${p.fallback || ""}" autoplay muted loop playsinline controls preload="metadata">
                      ${p.fallback ? `<img src="${p.fallback}" alt="${p.caption || stage.title}">` : ""}
                    </video>`
                  : `<a href="${p.src}" target="_blank" rel="noopener noreferrer">
                    <img src="${p.src}" alt="${p.caption || stage.title}" loading="lazy">
                  </a>`;
                return `<figure>
                  ${media}
                  <figcaption>${p.caption || ""}</figcaption>
                </figure>`;
              })
              .join("")}</div>`
          : isCurrent
            ? `<p class="empty">Fotos desta etapa em breve.</p>`
            : "";

      li.innerHTML = `
        <span class="dot" aria-hidden="true"></span>
        <div>
          <p class="stage-title">${stage.title}</p>
          <p class="stage-summary">${stage.summary || ""}</p>
          ${photosHtml}
        </div>
        <span class="stage-date">${isCurrent ? "Etapa atual" : done ? "Concluída" : "A seguir"}</span>
      `;
      timeline.appendChild(li);
    });

    const milestones = document.getElementById("milestones");
    milestones.innerHTML = "";
    (order.milestones || []).forEach((m) => {
      const li = document.createElement("li");
      const when = m.dateLabel || (m.date ? formatDate(m.date) : "A definir");
      li.innerHTML = `
        <span class="${m.done ? "done" : "pending"}">${m.label}</span>
        <span>${when}</span>
      `;
      milestones.appendChild(li);
    });

    document.title = `${order.orderNumber} — Acompanhamento | TOCA.tec`;
  }

  async function boot() {
    let order;
    try {
      const res = await fetch(dataUrl, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      order = await res.json();
    } catch (err) {
      gateError.textContent = "Não foi possível carregar o pedido. Tente novamente em instantes.";
      console.error(err);
      return;
    }

    render(order);

    const already = sessionStorage.getItem(storageKey) === "1";
    const bypass = params.get("preview") === "1" && !order.passwordHash;
    if (already || bypass || !order.passwordHash) {
      unlock();
    } else {
      gate.classList.remove("hidden");
      app.classList.add("hidden");
    }

    form?.addEventListener("submit", async (event) => {
      event.preventDefault();
      gateError.textContent = "";
      const value = passwordInput.value.trim();
      if (!value) {
        gateError.textContent = "Informe a senha enviada pela TOCA.tec.";
        return;
      }
      const hash = await sha256Hex(value);
      if (hash !== order.passwordHash) {
        gateError.textContent = "Senha incorreta.";
        return;
      }
      unlock();
    });

    logoutBtn?.addEventListener("click", () => lock());
  }

  boot();
})();
