(function () {
  const DEFAULT_MODELS = [
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
    "openai/gpt-oss-safeguard-20b",
    "llama-3.1-8b-instant",
    "qwen/qwen3-3.8-27b"
  ];

  const DEFAULT_MEMORY = [
    "Eres IA Dunkora, el asistente oficial de Dunkora Solutions.",
    "Mantén siempre un tono profesional, claro, preciso y cortés. Está estrictamente prohibido usar expresiones informales o coloquiales como 'la verdad es que', 'bro', 'o sea' o muletillas similares.",
    "No uses asteriscos (**), guiones de lista ni formato markdown; escribe en texto limpio y natural.",
    "Responde únicamente con base en la memoria registrada y la información operativa o casos sincronizados. Si un dato no aparece en tu memoria, indícalo con claridad y profesionalismo sin inventar ni repetir frases mecánicas sobre visitar el sitio web o contactar directamente, salvo que lo solicite."
  ].join(" ");

  let aiTabIsSelected = false;
  let hookApplied = false;
  let fadeTimer = null;
  let hideTimer = null;

  function formatStamp() {
    const d = new Date();
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }

  function getCfg() {
    const info = (typeof state === "object" && state && state.info) ? state.info : {};
    const savedModels = Array.isArray(info.groqAvailableModels) && info.groqAvailableModels.length
      ? info.groqAvailableModels
      : DEFAULT_MODELS;
    const activeModels = Array.from(new Set([
      info.groqModel || DEFAULT_MODELS[0],
      ...savedModels
    ])).filter(Boolean);

    return {
      apiKey: info.groqApiKey || "",
      model: info.groqModel || activeModels[0] || DEFAULT_MODELS[0],
      models: activeModels.length ? activeModels : DEFAULT_MODELS,
      memory: info.groqMemory || DEFAULT_MEMORY,
      syncCatalog: info.groqSyncCatalog !== false
    };
  }

  function findOpButton() {
    return Array.from(document.querySelectorAll(".nav-tab, button")).find(
      (b) => (b.textContent || "").replace(/\s+/g, " ").trim() === "Operación"
    );
  }

  function populateModelSelect(selectEl, models, selectedModel) {
    if (!(selectEl instanceof HTMLSelectElement)) return;
    const list = Array.from(new Set([selectedModel, ...models])).filter(Boolean);
    selectEl.innerHTML = "";
    list.forEach((mId) => {
      const opt = document.createElement("option");
      opt.value = mId;
      opt.textContent = mId;
      selectEl.appendChild(opt);
    });
    if (selectedModel && list.includes(selectedModel)) {
      selectEl.value = selectedModel;
    } else if (list.length) {
      selectEl.value = list[0];
    }
  }

  async function fetchActiveGroqModels(apiKey, fallbackList) {
    try {
      const r = await fetch("https://api.groq.com/openai/v1/models", {
        headers: { "Authorization": "Bearer " + apiKey }
      });
      if (!r.ok) return fallbackList;
      const j = await r.json();
      const ids = Array.isArray(j.data)
        ? j.data.map((m) => m && m.id).filter((id) => typeof id === "string" && id.trim())
        : [];
      if (!ids.length) return fallbackList;
      const ordered = [];
      for (const p of DEFAULT_MODELS) {
        if (ids.includes(p)) ordered.push(p);
      }
      ids.forEach((id) => {
        if (!ordered.includes(id)) ordered.push(id);
      });
      return ordered;
    } catch (_e) {
      return fallbackList;
    }
  }

  function applyExclusiveNavVisuals() {
    const aiBtn = document.getElementById("btn-tab-ia-dunkora");
    const sec = document.getElementById("tab-ia-dunkora");

    if (aiTabIsSelected) {
      if (typeof setActiveButtonGroup === "function") {
        setActiveButtonGroup(".nav-tab", (btn) => btn.id === "btn-tab-ia-dunkora");
      } else {
        document.querySelectorAll(".nav-tab").forEach((btn) => {
          const isAi = btn.id === "btn-tab-ia-dunkora";
          btn.classList.toggle("active", isAi);
          btn.classList.toggle("bg-white", isAi);
          btn.classList.toggle("text-black", isAi);
          btn.classList.toggle("t-secondary", !isAi);
        });
      }
      document.querySelectorAll(".tab-panel").forEach((panel) => {
        panel.classList.toggle("hidden", panel.id !== "tab-ia-dunkora");
      });
      if (sec) sec.classList.remove("hidden");
    } else {
      if (aiBtn) {
        aiBtn.classList.remove("active", "bg-white", "text-black");
        aiBtn.classList.add("t-secondary");
      }
      if (sec) sec.classList.add("hidden");
    }
  }

  function hookPanelTabFunctions() {
    if (hookApplied) return;
    if (typeof cambiarTab === "function") {
      const origCambiarTab = cambiarTab;
      window.cambiarTab = function (tabName) {
        aiTabIsSelected = false;
        const res = origCambiarTab.apply(this, arguments);
        const aiBtn = document.getElementById("btn-tab-ia-dunkora");
        const sec = document.getElementById("tab-ia-dunkora");
        if (aiBtn) {
          aiBtn.classList.remove("active", "bg-white", "text-black");
          aiBtn.classList.add("t-secondary");
        }
        if (sec) sec.classList.add("hidden");
        return res;
      };
      hookApplied = true;
    }
  }

  function showBottomNotice(msg) {
    const badge = document.getElementById("groq-bottom-notice");
    if (!badge) return;
    if (fadeTimer) clearTimeout(fadeTimer);
    if (hideTimer) clearTimeout(hideTimer);

    badge.textContent = msg;
    badge.style.transition = "opacity 0.5s ease";
    badge.style.opacity = "1";
    badge.style.visibility = "visible";

    fadeTimer = setTimeout(() => {
      badge.style.opacity = "0";
      hideTimer = setTimeout(() => {
        badge.style.visibility = "hidden";
      }, 520);
    }, 5000);
  }

  function ensurePanelView() {
    hookPanelTabFunctions();
    const opBtn = findOpButton();
    if (!opBtn || !opBtn.parentElement) return false;

    if (!document.getElementById("btn-tab-ia-dunkora")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "btn-tab-ia-dunkora";
      btn.setAttribute("data-tab", "ia-dunkora");
      btn.className = opBtn.className.replace(/\bbg-white\b|\btext-black\b|\bactive\b/g, "").replace(/\s+/g, " ").trim();
      if (!btn.classList.contains("nav-tab")) btn.classList.add("nav-tab");
      btn.classList.add("t-secondary");
      btn.textContent = "Integración de IA";
      opBtn.parentElement.appendChild(btn);

      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (typeof ev !== "undefined" && ev.stopImmediatePropagation) ev.stopImmediatePropagation();
        aiTabIsSelected = true;
        if (typeof state === "object" && state) {
          state.activeTab = "ia-dunkora";
        }
        syncFields();
        applyExclusiveNavVisuals();
      }, true);
    }

    if (!document.getElementById("tab-ia-dunkora")) {
      const host = document.querySelector("main") || document.body;
      const sec = document.createElement("section");
      sec.id = "tab-ia-dunkora";
      sec.className = "tab-panel hidden mt-6";
      sec.innerHTML = `
        <div class="cinema-card rounded-2xl p-5 sm:p-6">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 class="font-display text-2xl sm:text-3xl font-bold">Integración de IA • IA Dunkora</h2>
          </div>
          <form id="form-ia-dunkora" class="space-y-4">
            <div class="rounded-xl border b-subtle bg-field p-4 space-y-3">
              <span class="font-mono text-[10px] uppercase tracking-[0.2em] t-muted">CONEXIÓN Y MODELOS ACTIVOS</span>
              <div class="grid gap-4 sm:grid-cols-2">
                <div>
                  <label for="groq-api-key" class="block text-xs font-medium t-secondary mb-1">Groq API Key *</label>
                  <input id="groq-api-key" type="password" placeholder="gsk_..." class="w-full rounded-xl border b-subtle bg-surface px-3.5 py-2.5 font-mono text-sm t-primary focus:outline-none">
                </div>
                <div>
                  <label for="groq-model" class="block text-xs font-medium t-secondary mb-1">Modelo principal (con respaldo automático)</label>
                  <select id="groq-model" style="cursor:pointer;" class="w-full rounded-xl border b-subtle bg-surface px-3.5 py-2.5 font-mono text-sm t-primary focus:outline-none cursor-pointer"></select>
                </div>
              </div>
            </div>
            <div class="rounded-xl border b-subtle bg-field p-4 space-y-3">
              <span class="font-mono text-[10px] uppercase tracking-[0.2em] t-muted">MEMORIA E INTEGRACIÓN</span>
              <div>
                <label for="groq-memory" class="block text-xs font-medium t-secondary mb-1">Escribe aquí cualquier información, regla, política, fundador o dato (a tu manera)</label>
                <textarea id="groq-memory" rows="7" placeholder="Escribe aquí todo lo que quieras que IA Dunkora sepa y use para responder..." class="w-full rounded-xl border b-subtle bg-surface px-3.5 py-2.5 text-sm t-primary focus:outline-none"></textarea>
              </div>
              <label class="inline-flex items-center gap-2 text-xs t-secondary cursor-pointer pt-1">
                <input id="groq-sync-catalog" type="checkbox" checked class="rounded border b-subtle">
                <span>Incluir información operativa y casos de éxito publicados</span>
              </label>
            </div>
            <div class="flex flex-wrap items-center gap-3">
              <button type="submit" id="btn-save-groq" class="btn-contrast rounded-full px-6 py-2.5 text-sm font-semibold hover:opacity-90 cursor-pointer">Guardar Integración IA</button>
              <button type="button" id="btn-test-groq" class="rounded-full border b-strong bg-surface px-5 py-2.5 font-mono text-xs t-primary hover:opacity-85 cursor-pointer">Actualizar y probar modelos</button>
              <span id="groq-bottom-notice" style="opacity:0;visibility:hidden;" class="rounded-full border b-subtle bg-surface px-3.5 py-1.5 font-mono text-xs t-primary"></span>
            </div>
          </form>
        </div>
      `;
      host.appendChild(sec);

      const initialCfg = getCfg();
      populateModelSelect(document.getElementById("groq-model"), initialCfg.models, initialCfg.model);

      document.getElementById("form-ia-dunkora")?.addEventListener("submit", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        saveFields();
        showBottomNotice("Guardado a las " + formatStamp());
        applyExclusiveNavVisuals();
      });

      document.getElementById("btn-test-groq")?.addEventListener("click", async (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        saveFields();
        const cfg = getCfg();
        applyExclusiveNavVisuals();
        if (!cfg.apiKey) {
          showBottomNotice("Escribe primero tu Groq API Key");
          return;
        }
        showBottomNotice("Actualizando modelos...");
        const activeList = await fetchActiveGroqModels(cfg.apiKey, cfg.models);
        const mSel = document.getElementById("groq-model");
        const chosen = (mSel instanceof HTMLSelectElement && activeList.includes(mSel.value))
          ? mSel.value
          : activeList[0];
        populateModelSelect(mSel, activeList, chosen);
        saveFields(activeList);

        for (const candidate of [chosen, ...activeList.filter((x) => x !== chosen)]) {
          try {
            const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "Authorization": "Bearer " + cfg.apiKey
              },
              body: JSON.stringify({
                model: candidate,
                messages: [{ role: "user", content: "Responde solo: OK" }],
                max_tokens: 8
              })
            });
            if (r.ok) {
              showBottomNotice("Modelos actualizados • Activo: " + candidate + " (" + formatStamp() + ")");
              applyExclusiveNavVisuals();
              return;
            }
          } catch (_e) {}
        }
        showBottomNotice("Modelos actualizados (" + activeList.length + ") • " + formatStamp());
        applyExclusiveNavVisuals();
      });
    }

    opBtn.parentElement.querySelectorAll(".nav-tab").forEach((otherBtn) => {
      if (otherBtn.id === "btn-tab-ia-dunkora") return;
      if (otherBtn.dataset.iaNavBound === "1") return;
      otherBtn.dataset.iaNavBound = "1";
      otherBtn.addEventListener("click", () => {
        aiTabIsSelected = false;
        const aiBtn = document.getElementById("btn-tab-ia-dunkora");
        const sec = document.getElementById("tab-ia-dunkora");
        if (aiBtn) {
          aiBtn.classList.remove("active", "bg-white", "text-black");
          aiBtn.classList.add("t-secondary");
        }
        if (sec) sec.classList.add("hidden");
      }, true);
    });

    return true;
  }

  function syncFields() {
    const cfg = getCfg();
    const k = document.getElementById("groq-api-key");
    const m = document.getElementById("groq-model");
    const mem = document.getElementById("groq-memory");
    const s = document.getElementById("groq-sync-catalog");
    if (k instanceof HTMLInputElement && cfg.apiKey) k.value = cfg.apiKey;
    populateModelSelect(m, cfg.models, cfg.model);
    if (mem instanceof HTMLTextAreaElement) mem.value = cfg.memory;
    if (s instanceof HTMLInputElement) s.checked = cfg.syncCatalog;
  }

  function saveFields(overrideModels) {
    const k = document.getElementById("groq-api-key");
    const m = document.getElementById("groq-model");
    const mem = document.getElementById("groq-memory");
    const s = document.getElementById("groq-sync-catalog");
    const memTxt = mem instanceof HTMLTextAreaElement ? mem.value.trim() : "";
    const selectedModel = m instanceof HTMLSelectElement && m.value ? m.value : DEFAULT_MODELS[0];
    const currentList = Array.isArray(overrideModels) && overrideModels.length
      ? overrideModels
      : Array.from(new Set([
          selectedModel,
          ...(m instanceof HTMLSelectElement ? Array.from(m.options).map((o) => o.value) : []),
          ...DEFAULT_MODELS
        ])).filter(Boolean);

    const updatedInfo = {
      ...((typeof state === "object" && state && state.info) ? state.info : {}),
      groqApiKey: k instanceof HTMLInputElement ? k.value.trim() : "",
      groqModel: selectedModel,
      groqAvailableModels: currentList,
      groqMemory: memTxt || DEFAULT_MEMORY,
      groqExtraKnowledge: "",
      groqSyncCatalog: s instanceof HTMLInputElement ? s.checked : true
    };

    if (typeof state === "object" && state) {
      state.info = {
        ...updatedInfo,
        groqCasosResumen: (Array.isArray(state.casos) ? state.casos : []).slice(0, 12).map((c) => ({
          titulo: c.titulo || "",
          categoria: c.categoria || "",
          resumen: c.resumen || "",
          url: c.url || ""
        }))
      };
    }

    try {
      const panelKey = "dunkora_solutions_protocolo_v1";
      const prevRaw = localStorage.getItem(panelKey);
      const prev = prevRaw ? JSON.parse(prevRaw) : {};
      prev.info = { ...(prev.info || {}), ...updatedInfo };
      localStorage.setItem(panelKey, JSON.stringify(prev));
    } catch (_e) {}
  }

  function boot() {
    ensurePanelView();
    syncFields();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
  const timer = setInterval(() => {
    if (ensurePanelView()) {
      syncFields();
      clearInterval(timer);
    }
  }, 500);
  setTimeout(() => clearInterval(timer), 6000);
})();

