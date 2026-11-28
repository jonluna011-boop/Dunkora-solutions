(function () {
    const ADMIN_GROQ_API_KEY = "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";
  const ADMIN_PRIMARY_MODEL = "openai/gpt-oss-120b";
  const ADMIN_ACTIVE_MODELS = ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "openai/gpt-oss-safeguard-20b", "meta-llama/llama-prompt-guard-2-22m", "allam-2-7b", "whisper-large-v3-turbo", "whisper-large-v3", "qwen/qwen3.8-27b", "meta-llama/llama-prompt-guard-2-86m", "canopylabs/orpheus-v1-english", "canopylabs/orpheus-arabic-saudi", "llama-3.1-8b-instant"];
  const PANEL_KEY = "dunkora_solutions_protocolo_v1";
  const CHANNEL_NAME = "dunkora_solutions_sync_channel";
  const FALLBACK_MODELS = ["openai/gpt-oss-safeguard-20b", "llama-3.1-8b-instant", "qwen/qwen3-3.8-27b"];

  try { sessionStorage.removeItem("ia_dunkora_session_history_v1"); } catch (_e) {}

  const history = [];

  function cleanNaturalText(str) {
    let out = String(str || "")
      .replace(/^\s*(la verdad es que|la verdad|pues mira|bro)\s*,?\s*/i, "")
      .replace(/\*\*/g, "")
      .replace(/^\s*[\*\-•]+\s+/gm, "")
      .replace(/:\s*-\s*$/gm, "")
      .replace(/\s+-\s*$/gm, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    out = out
      .replace(/\ben la memoria registrada de dunkora solutions\b/gi, "en este momento")
      .replace(/\ben la memoria registrada\b/gi, "por ahora")
      .replace(/\ben mi memoria registrada\b/gi, "por ahora")
      .replace(/\ben mi memoria\b/gi, "por ahora")
      .replace(/\bla memoria registrada\b/gi, "la información disponible")
      .replace(/\bmi memoria\b/gi, "la información que tengo disponible")
      .replace(/\bgroq\b/gi, "")
      .replace(/\s{2,}/g, " ")
      .trim();

    return out;
  }

  function extractPageContent() {
    try {
      const footerEl = document.querySelector("footer");
      const footerClone = footerEl ? footerEl.cloneNode(true) : null;
      if (footerClone) {
        footerClone.querySelectorAll("script, style, noscript, svg, #ia-dunkora-fab, #ia-dunkora-drawer, #ia-dunkora-style").forEach((el) => el.remove());
      }
      const footerText = footerClone
        ? (footerClone.innerText || footerClone.textContent || "").replace(/\s+/g, " ").trim()
        : "";

      const bodyClone = document.body.cloneNode(true);
      bodyClone.querySelectorAll("script, style, noscript, svg, pre, code, footer, #ia-dunkora-fab, #ia-dunkora-drawer, #ia-dunkora-style").forEach((el) => el.remove());
      const bodyText = (bodyClone.innerText || bodyClone.textContent || "").replace(/\s+/g, " ").trim();

      const combinedAll = [footerText, bodyText].filter(Boolean).join(" ");
      const emails = Array.from(new Set(combinedAll.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []));
      const phones = Array.from(new Set(combinedAll.match(/\+?\d[\d\s\-()]{8,}\d/g) || []))
        .map((p) => p.replace(/\s+/g, " ").trim())
        .filter((p) => p.replace(/\D/g, "").length >= 9);

      const parts = [];
      if (emails.length || phones.length) {
        parts.push(
          "Contacto oficial en la página: " +
          [
            emails.length ? "Correo: " + emails.join(", ") : "",
            phones.length ? "WhatsApp: " + phones.join(", ") : ""
          ].filter(Boolean).join(" | ")
        );
      }
      if (footerText) {
        parts.push("Pie de página y Nosotros: " + footerText.slice(0, 1200));
      }
      if (bodyText) {
        parts.push("Contenido de la página: " + bodyText.slice(0, 1800));
      }

      return parts.join("\n\n").slice(0, 3600);
    } catch (_e) {
      return "";
    }
  }

  const GLOBAL_AI_DEFAULTS = {
    apiKey: "TU_GROQ_API_KEY_AQUI",
    model: "openai/gpt-oss-120b",
    memory: "Eres IA Dunkora, el asistente oficial de Dunkora Solutions. Ayudas a diagnosticar cuellos de botella, explicas servicios web, sistemas internos y agentes de IA, y orientas cotizaciones a medida."
  };
  const FIRESTORE_PROJECT_ID = "dunkora-solutions";
  const FIRESTORE_DOC_URL = "https://firestore.googleapis.com/v1/projects/" + FIRESTORE_PROJECT_ID + "/databases/(default)/documents/config/ia_dunkora";
  let remoteGlobalCfgCache = null;
  let remoteGlobalCfgPromise = null;

  function unwrapFirestoreValue(v) {
    if (!v || typeof v !== "object") return undefined;
    if ("stringValue" in v) return v.stringValue;
    if ("booleanValue" in v) return v.booleanValue;
    if ("integerValue" in v) return Number(v.integerValue);
    if ("arrayValue" in v) {
      const arr = v.arrayValue?.values || [];
      return arr.map(unwrapFirestoreValue);
    }
    return undefined;
  }

    const RTDB_DOC_URL = "https://dunkora-solutions-default-rtdb.firebaseio.com/config/ia_dunkora.json";


  async function fetchRemoteGlobalAiConfig() {
    remoteGlobalCfgCache = null;
    try {
      const rRtdb = await fetch(RTDB_DOC_URL + "?t=" + Date.now(), { cache: "no-store" });
      if (rRtdb.ok) {
        const jRtdb = await rRtdb.json();
        if (jRtdb && typeof jRtdb === "object" && ("groqMemory" in jRtdb || "groqModel" in jRtdb)) {
          remoteGlobalCfgCache = jRtdb;
          return jRtdb;
        }
      }
    } catch (_e) {}

    try {
      const r = await fetch(FIRESTORE_DOC_URL + "?t=" + Date.now(), { cache: "no-store" });
      if (!r.ok) return null;
      const j = await r.json();
      const fields = j?.fields || {};
      const out = {
        groqModel: unwrapFirestoreValue(fields.groqModel) || "",
        groqAvailableModels: unwrapFirestoreValue(fields.groqAvailableModels) || [],
        groqMemory: unwrapFirestoreValue(fields.groqMemory) || "",
        groqRules: unwrapFirestoreValue(fields.groqRules) || "",
        groqMemoryBase: unwrapFirestoreValue(fields.groqMemoryBase) || "",
        groqExtraKnowledge: unwrapFirestoreValue(fields.groqExtraKnowledge) || "",
        groqSyncCatalog: unwrapFirestoreValue(fields.groqSyncCatalog)
      };
      remoteGlobalCfgCache = out;
      return out;
    } catch (_e) {
      return null;
    }
  }
  fetchRemoteGlobalAiConfig();
  function readPanelCfg() {
    try {
      const raw = localStorage.getItem(PANEL_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      const remoteInfo = remoteGlobalCfgCache || {}; const localInfo = parsed.info || {}; const cleanRemote = Object.fromEntries(Object.entries(remoteInfo).filter(([, v]) => v !== "" && v !== undefined && v !== null)); const info = { ...localInfo, ...cleanRemote };
      const casos = Array.isArray(parsed.casos) ? parsed.casos : (Array.isArray(info.groqCasosResumen) ? info.groqCasosResumen : []);
      const mem = info.groqMemory || [info.groqMemoryBase, info.groqExtraKnowledge].filter(Boolean).join("\n") || GLOBAL_AI_DEFAULTS.memory || "";
      const savedModels = Array.isArray(info.groqAvailableModels) && info.groqAvailableModels.length
        ? info.groqAvailableModels
        : FALLBACK_MODELS;
      const primaryModel = String(info.groqModel || ADMIN_PRIMARY_MODEL).trim();
      const chain = Array.from(new Set([primaryModel, ...savedModels, ...ADMIN_ACTIVE_MODELS, ...FALLBACK_MODELS])).filter(Boolean);

      return {
        apiKey: String(info.groqApiKey || ADMIN_GROQ_API_KEY).trim(),
        model: primaryModel,
        modelsChain: chain,
        memory: String(mem).trim(),
        rules: String(info.groqRules || "").trim(),
        syncCatalog: info.groqSyncCatalog !== false,
        info,
        casos
      };
    } catch (_e) {
      return {
        apiKey: String(info.groqApiKey || ADMIN_GROQ_API_KEY).trim(),
        model: String(GLOBAL_AI_DEFAULTS.model || FALLBACK_MODELS[0]).trim(),
        modelsChain: FALLBACK_MODELS,
        memory: String(GLOBAL_AI_DEFAULTS.memory || "").trim(),
        syncCatalog: true,
        info: {},
        casos: []
      };
    }
  }

  function buildSystemPrompt(cfg) {
    let sys = [
      "Eres IA Dunkora, el asistente oficial de Dunkora Solutions.",
      "Sigue este orden de información: primero aplica las reglas, estilo y datos configurados en el panel de integración; si un dato no está ahí pero sí aparece en la página principal, úsalo desde la página principal.",
      "Si el usuario pregunta por contacto y está en la página principal, entrega directamente el WhatsApp y el correo sin decir que no están disponibles.",
      "Respeta estrictamente las reglas de extensión o tono configuradas (por ejemplo, si piden respuestas cortas y claras, sé breve, directo y sin rodeos).",
      "Nunca menciones palabras como 'memoria', 'base de datos', 'sistema', 'prompt' ni el nombre del proveedor o modelo de IA.",
      "No uses asteriscos (**), viñetas (* o -) ni formato markdown; escribe en texto limpio y natural.",
      "Si un dato no aparece ni en el panel ni en la página principal, dilo de forma breve y natural sin inventar."
    ].join("\n");

    if (cfg.memory) {
      sys += "\n\nPanel de integración (PRIORITARIO):\n" + cfg.memory;
    }

    const pageText = extractPageContent();
    if (pageText) {
      sys += "\n\nPágina principal (respaldo y datos públicos):\n" + pageText;
    }

    if (cfg.syncCatalog) {
      const op = [
        cfg.info.empresa ? "Empresa: " + cfg.info.empresa : "",
        cfg.info.ubicacion ? "Ubicación/Modalidad: " + cfg.info.ubicacion : "",
        cfg.info.notas ? "Notas: " + cfg.info.notas : ""
      ].filter(Boolean).join(" | ");
      const casos = (cfg.casos || []).slice(0, 8).map((c) => (c.titulo || "") + " (" + (c.categoria || "") + "): " + (c.resumen || "")).join("\n");
      if (op) sys += "\n\nDatos operativos:\n" + op;
      if (casos) sys += "\n\nProyectos:\n" + casos;
    }
    const integrationSection = (cfg && cfg.memory)
      ? "INFORMACIÓN DE INTEGRACIÓN (BASE Y ACTUALIZACIÓN OFICIAL; SI CONTRADICE UN DATO ANTERIOR DE LA PÁGINA, ESTA INFORMACIÓN MANDA):\n" + cfg.memory
      : "";
    const rulesSection = (cfg && cfg.rules)
      ? "REGLAS DE RESPUESTA Y COMPORTAMIENTO (OBLIGATORIAS PARA RESPONDER):\n" + cfg.rules
      : "";
    const combinedHeader = [
      "Usa la información de la página como referencia general, cruza primero lo que pregunta el usuario con la INFORMACIÓN DE INTEGRACIÓN y responde aplicando estrictamente las REGLAS DE RESPUESTA Y COMPORTAMIENTO.",
      integrationSection,
      rulesSection
    ].filter(Boolean).join("\n\n");

    sys = combinedHeader ? (combinedHeader + "\n\n" + sys) : sys;
    const noGuessRule = "REGLA ANTI-INVENCION: Si un dato no aparece ni en la pagina ni en la Integracion, NO lo inventes ni supongas; indica que no cuentas con ese dato confirmado y ofrece ayuda o contacto segun la regla activa."; sys = noGuessRule + "\n\n" + sys;
    return sys;
  }

  async function requestWithModelFallback(apiKey, modelsChain, messages) {
    let lastError = null;
    for (const candidate of modelsChain) {
      try {
        const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + apiKey
          },
          body: JSON.stringify({
            model: candidate,
            messages,
            temperature: 0.3,
            max_tokens: 900
          })
        });
        const data = await res.json();
        if (res.ok && data?.choices?.[0]?.message?.content) {
          return {
            text: data.choices[0].message.content.trim(),
            usedModel: candidate
          };
        }
        lastError = new Error(data?.error?.message || ("HTTP " + res.status));
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError || new Error("No fue posible obtener respuesta en este momento");
  }

  function mountWidget() {
    if (document.getElementById("ia-dunkora-fab")) return;
    const style = document.createElement("style");
    style.id = "ia-dunkora-style";
    style.textContent = `
      @keyframes iadkLogoSpin {
        0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
        50% { transform: translate3d(0, 0, 0) rotate(180deg) scale(1.03); }
        100% { transform: translate3d(0, 0, 0) rotate(360deg) scale(1); }
      }
      @keyframes iadkFloatPulse {
        0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
        50% { transform: translate3d(0, -3px, 0) scale(1.03); }
      }
      @keyframes iadkWaterDrift {
        0% { transform: translate3d(-6%, -5%, 0) scale(1.08) rotate(0deg); opacity: 0.22; }
        50% { transform: translate3d(6%, 4%, 0) scale(1.12) rotate(180deg); opacity: 0.32; }
        100% { transform: translate3d(-6%, -5%, 0) scale(1.08) rotate(360deg); opacity: 0.22; }
      }
      @keyframes iadkWaterCaustic {
        0% { transform: translate3d(5%, 4%, 0) scale(1.06) rotate(360deg); opacity: 0.14; }
        50% { transform: translate3d(-5%, -4%, 0) scale(1.1) rotate(180deg); opacity: 0.24; }
        100% { transform: translate3d(5%, 4%, 0) scale(1.06) rotate(0deg); opacity: 0.14; }
      }
      @keyframes iadkShellPop {
        0% { transform: translate3d(0, 0, 0) scale(0.94); opacity: 0.55; }
        40% { transform: translate3d(0, 0, 0) scale(1.25); opacity: 0.85; }
        100% { transform: translate3d(0, 0, 0) scale(1.62); opacity: 0; }
      }
      @keyframes iadkBurstRing {
        0% { transform: translate3d(0, 0, 0) scale(0.88); opacity: 0.88; }
        55% { transform: translate3d(0, 0, 0) scale(1.38); opacity: 0.5; }
        100% { transform: translate3d(0, 0, 0) scale(1.82); opacity: 0; }
      }
      @keyframes iadkPearlPure {
        0% { transform: translate3d(0, 0, 0) scale(0.95); }
        45% { transform: translate3d(0, 0, 0) scale(1.1); }
        100% { transform: translate3d(0, 0, 0) scale(1); }
      }
      @keyframes iadkAmbientFlow {
        0% { transform: translate3d(-12%, -10%, 0) scale(1) rotate(0deg); opacity: 0.42; }
        50% { transform: translate3d(12%, 8%, 0) scale(1.14) rotate(180deg); opacity: 0.62; }
        100% { transform: translate3d(-12%, -10%, 0) scale(1) rotate(360deg); opacity: 0.42; }
      }
      @keyframes iadkPulseDot {
        0%, 80%, 100% { transform: translate3d(0, 0, 0) scale(0.75); opacity: 0.45; }
        40% { transform: translate3d(0, -3px, 0) scale(1.15); opacity: 1; }
      }
      @keyframes iadkDrawerEnter {
        0% { opacity: 0; transform: translate3d(0, 22px, 0) scale(0.95); }
        100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
      }
      @keyframes iadkMsgEnter {
        0% { opacity: 0; transform: translate3d(0, 8px, 0) scale(0.98); }
        100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
      }
      #ia-dunkora-fab {
        will-change: transform, opacity;
        contain: layout style;
        position: fixed; bottom: 20px; right: 20px; left: auto; z-index: 9998;
        width: 56px; height: 56px; padding: 0; border-radius: 50%;
        display: inline-flex; align-items: center; justify-content: center;
        border: 2px solid rgba(196, 181, 253, 0.85);
        background: linear-gradient(135deg, #581c87 0%, #6d28d9 48%, #2563eb 100%);
        box-shadow: 0 12px 28px rgba(15, 23, 42, 0.55), 0 0 20px rgba(139, 92, 246, 0.35);
        cursor: pointer; overflow: hidden;
        animation: iadkFloatPulse 3.4s cubic-bezier(0.37, 0, 0.63, 1) infinite;
        transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.25s ease, opacity 0.22s ease;
      }
      #ia-dunkora-fab:hover {
        transform: translateY(-4px) scale(1.07);
        border-color: rgba(167, 139, 250, 0.98);
      }
      #ia-dunkora-fab:active { transform: scale(0.95); }
      #ia-dunkora-fab::before {
        content: "";
        position: absolute; inset: -10%;
        border-radius: 50%;
        pointer-events: none; z-index: 2;
        background:
          radial-gradient(circle at 30% 26%, rgba(224, 242, 254, 0.22) 0%, rgba(125, 211, 252, 0.1) 42%, transparent 68%),
          conic-gradient(from 45deg, rgba(125, 211, 252, 0.08), rgba(255, 255, 255, 0.16), rgba(167, 139, 250, 0.08), rgba(186, 230, 253, 0.14), rgba(125, 211, 252, 0.08));
        mix-blend-mode: soft-light;
        filter: blur(1.2px);
        animation: iadkWaterDrift 5.4s ease-in-out infinite;
        transition: opacity 0.2s ease;
      }
      #ia-dunkora-fab::after {
        content: "";
        position: absolute; inset: -12%;
        border-radius: 50%;
        pointer-events: none; z-index: 3;
        background:
          radial-gradient(circle at 34% 30%, rgba(186, 230, 253, 0.11) 0%, transparent 44%),
          radial-gradient(circle at 66% 70%, rgba(96, 165, 250, 0.1) 0%, transparent 52%);
        mix-blend-mode: normal;
        filter: blur(1.6px);
        animation: iadkWaterCaustic 6.8s ease-in-out infinite;
        transition: opacity 0.2s ease;
      }
      #ia-dunkora-fab.is-popping {
        animation: none;
        overflow: visible;
        border-color: rgba(186, 230, 253, 0.95);
        box-shadow: 0 0 28px rgba(125, 211, 252, 0.55), 0 0 42px rgba(167, 139, 250, 0.35);
      }
      #ia-dunkora-fab.is-popping::before {
        mix-blend-mode: normal;
        filter: blur(0.5px);
        background: radial-gradient(circle, rgba(224, 242, 254, 0.72) 0%, rgba(125, 211, 252, 0.42) 52%, rgba(167, 139, 250, 0.18) 72%, transparent 82%);
        animation: iadkShellPop 0.42s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      #ia-dunkora-fab.is-popping::after {
        mix-blend-mode: normal;
        filter: blur(0.4px);
        border: 2px solid rgba(224, 242, 254, 0.85);
        background: radial-gradient(circle, transparent 58%, rgba(186, 230, 253, 0.38) 78%, transparent 92%);
        animation: iadkBurstRing 0.42s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      #ia-dunkora-fab.is-popping #ia-dunkora-avatar {
        animation: iadkPearlPure 0.42s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
      #ia-dunkora-fab.is-hidden {
        opacity: 0;
        transform: scale(0.75);
        pointer-events: none;
      }
      #ia-dunkora-avatar {
        position: relative; z-index: 1;
        width: 72%; height: 72%;
        margin: auto;
        border-radius: 50%;
        object-fit: contain; display: block;
        transform-origin: center center;
        filter: brightness(0) invert(1) drop-shadow(0 0 6px rgba(255, 255, 255, 0.35));
        animation: iadkLogoSpin 14s linear infinite;
        transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), filter 0.3s ease;
      }
      #ia-dunkora-fab:hover #ia-dunkora-avatar {
        filter: brightness(0) invert(1) drop-shadow(0 0 10px rgba(255, 255, 255, 0.6));
      }
      #ia-dunkora-drawer {
        will-change: transform, opacity;
        contain: layout style;
        position: fixed; bottom: 20px; right: 20px; left: auto; z-index: 9999;
        width: min(92vw, 420px);
        height: min(78vh, 560px);
        min-height: 420px;
        display: none; flex-direction: column;
        border-radius: 26px;
        border: 1px solid rgba(139, 92, 246, 0.24);
        background: rgba(255, 255, 255, 0.88);
        color: #0f172a;
        backdrop-filter: blur(22px) saturate(145%);
        -webkit-backdrop-filter: blur(22px) saturate(145%);
        box-shadow:
          0 28px 70px rgba(15, 23, 42, 0.24),
          0 10px 28px rgba(99, 102, 241, 0.16),
          inset 0 1px 0 rgba(255, 255, 255, 0.92);
        overflow: hidden;
      }
      #ia-dunkora-drawer::before {
        content: "";
        position: absolute;
        top: -28%; right: -22%;
        width: 280px; height: 280px;
        border-radius: 50%;
        pointer-events: none; z-index: 0;
        background: radial-gradient(circle, rgba(139, 92, 246, 0.26) 0%, rgba(59, 130, 246, 0.2) 48%, transparent 72%);
        filter: blur(18px);
        animation: iadkAmbientFlow 11s ease-in-out infinite;
      }
      #ia-dunkora-drawer::after {
        content: "";
        position: absolute;
        bottom: -24%; left: -18%;
        width: 260px; height: 260px;
        border-radius: 50%;
        pointer-events: none; z-index: 0;
        background: radial-gradient(circle, rgba(14, 165, 233, 0.22) 0%, rgba(168, 85, 247, 0.18) 52%, transparent 74%);
        filter: blur(20px);
        animation: iadkAmbientFlow 14s ease-in-out infinite reverse;
      }
      #ia-dunkora-drawer.is-open {
        display: flex;
        animation: iadkDrawerEnter 0.34s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      html.light-theme #ia-dunkora-drawer {
        background: rgba(255, 255, 255, 0.92);
        color: #0f172a;
        border-color: rgba(124, 58, 237, 0.22);
      }
      .iadk-head {
        position: relative; z-index: 2;
        display: flex; align-items: center; justify-content: space-between;
        padding: 15px 18px;
        border-bottom: 1px solid rgba(15, 23, 42, 0.08);
        background: linear-gradient(135deg, rgba(255, 255, 255, 0.82), rgba(238, 242, 255, 0.72));
        box-shadow: 0 4px 16px rgba(15, 23, 42, 0.05);
      }
      .iadk-brand {
        display: flex; align-items: center; gap: 11px;
      }
      .iadk-head-orb-wrap {
        width: 38px; height: 38px; border-radius: 50%; flex-shrink: 0;
        display: inline-flex; align-items: center; justify-content: center;
        background: linear-gradient(135deg, #090d16, #111827);
        border: 1.5px solid rgba(139, 92, 246, 0.45);
        box-shadow: 0 6px 16px rgba(79, 70, 229, 0.24);
        overflow: hidden;
      }
      .iadk-head-orb {
        width: 72%; height: 72%;
        object-fit: contain; display: block;
        filter: brightness(0) invert(1);
        animation: iadkLogoSpin 16s linear infinite;
      }
      .iadk-close {
        font-family: monospace; font-size: 12px; font-weight: 700;
        width: 32px; height: 32px;
        display: inline-flex; align-items: center; justify-content: center;
        border-radius: 11px;
        border: 1px solid rgba(15, 23, 42, 0.12);
        background: rgba(255, 255, 255, 0.88);
        color: #1e293b; cursor: pointer;
        box-shadow: 0 4px 10px rgba(15, 23, 42, 0.06);
        transition: background 0.18s ease, transform 0.18s ease, color 0.18s ease;
      }
      .iadk-close:hover {
        background: linear-gradient(135deg, #7c3aed, #2563eb);
        color: #ffffff;
        transform: scale(1.06);
      }
      #ia-dunkora-msgs {
        position: relative; z-index: 2;
        flex: 1; overflow-y: auto; padding: 16px;
        display: flex; flex-direction: column; gap: 12px;
        font-size: 13.5px; scrollbar-width: none; -ms-overflow-style: none;
      }
      #ia-dunkora-msgs::-webkit-scrollbar { display: none; }
      .iadk-u {
        align-self: flex-end; max-width: 82%; padding: 11px 15px;
        border-radius: 18px 18px 5px 18px;
        background: linear-gradient(135deg, #6d28d9 0%, #4f46e5 52%, #2563eb 100%);
        color: #ffffff; font-weight: 500; line-height: 1.45;
        box-shadow: 0 10px 22px rgba(79, 70, 229, 0.28);
        animation: iadkMsgEnter 0.26s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      .iadk-a {
        align-self: flex-start; max-width: 86%; padding: 12px 15px;
        border-radius: 18px 18px 18px 5px;
        background: rgba(255, 255, 255, 0.95);
        border: 1px solid rgba(148, 163, 184, 0.24);
        line-height: 1.52; white-space: pre-wrap; color: #0f172a;
        box-shadow: 0 8px 20px rgba(15, 23, 42, 0.08);
        animation: iadkMsgEnter 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      html.light-theme .iadk-a {
        background: rgba(255, 255, 255, 0.96);
        color: #0f172a;
        border-color: rgba(124, 58, 237, 0.14);
      }
      .iadk-typing {
        display: inline-flex; align-items: center; gap: 5px;
        padding: 11px 15px; border-radius: 18px 18px 18px 5px;
        background: rgba(255, 255, 255, 0.94);
        border: 1px solid rgba(139, 92, 246, 0.22);
        box-shadow: 0 6px 16px rgba(15, 23, 42, 0.07);
        align-self: flex-start;
      }
      .iadk-typing span {
        width: 7px; height: 7px; border-radius: 50%;
        background: linear-gradient(135deg, #7c3aed, #2563eb);
        animation: iadkPulseDot 1.1s infinite ease-in-out;
      }
      .iadk-typing span:nth-child(2) { animation-delay: 0.16s; }
      .iadk-typing span:nth-child(3) { animation-delay: 0.32s; }
      .iadk-form {
        position: relative; z-index: 2;
        display: flex; gap: 9px; padding: 13px 15px;
        border-top: 1px solid rgba(15, 23, 42, 0.08);
        background: linear-gradient(180deg, rgba(255, 255, 255, 0.76), rgba(248, 250, 252, 0.94));
      }
      #ia-dunkora-drawer .iadk-input,
      #ia-dunkora-drawer .iadk-input:hover,
      #ia-dunkora-drawer .iadk-input:focus,
      #ia-dunkora-drawer .iadk-input:active {
        flex: 1; border-radius: 14px; padding: 11px 14px; font-size: 13.5px;
        border: 1px solid rgba(124, 58, 237, 0.28);
        background: #ffffff !important;
        background-color: #ffffff !important;
        color: #0f172a !important;
        -webkit-text-fill-color: #0f172a !important;
        outline: none;
        box-shadow: 0 4px 14px rgba(15, 23, 42, 0.06), inset 0 1px 2px rgba(15, 23, 42, 0.04);
        transition: border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;
      }
      #ia-dunkora-drawer .iadk-input::placeholder {
        color: #64748b !important;
        -webkit-text-fill-color: #64748b !important;
      }
      #ia-dunkora-drawer .iadk-input:focus {
        border-color: #7c3aed;
        background: #ffffff !important;
        background-color: #ffffff !important;
        box-shadow: 0 0 0 3px rgba(124, 58, 237, 0.16), 0 8px 18px rgba(79, 70, 229, 0.12);
      }
      #ia-dunkora-drawer .iadk-input:-webkit-autofill,
      #ia-dunkora-drawer .iadk-input:-webkit-autofill:hover,
      #ia-dunkora-drawer .iadk-input:-webkit-autofill:focus {
        -webkit-box-shadow: 0 0 0 1000px #ffffff inset !important;
        -webkit-text-fill-color: #0f172a !important;
      }
      .iadk-send {
        border-radius: 14px; padding: 0 18px; font-size: 13px; font-weight: 700;
        border: none;
        background: linear-gradient(135deg, #7c3aed 0%, #4f46e5 52%, #2563eb 100%);
        color: #ffffff; cursor: pointer;
        box-shadow: 0 8px 20px rgba(79, 70, 229, 0.3);
        transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease, filter 0.2s ease;
      }
      .iadk-send:hover {
        transform: translateY(-1px) scale(1.02);
        filter: brightness(1.06);
        box-shadow: 0 12px 24px rgba(79, 70, 229, 0.38);
      }
      .iadk-send:active { transform: scale(0.96); }
      @keyframes iadkMicPulse {
        0%, 100% {
          transform: scale(1);
          box-shadow: 0 0 0 0 rgba(124, 58, 237, 0.45), 0 8px 18px rgba(79, 70, 229, 0.28);
        }
        50% {
          transform: scale(1.06);
          box-shadow: 0 0 0 8px rgba(124, 58, 237, 0), 0 10px 22px rgba(37, 99, 235, 0.36);
        }
      }
      .iadk-mic {
        width: 42px; height: 42px; flex-shrink: 0;
        border-radius: 14px;
        display: inline-flex; align-items: center; justify-content: center;
        border: 1px solid rgba(124, 58, 237, 0.28);
        background: rgba(255, 255, 255, 0.96);
        color: #4f46e5;
        cursor: pointer;
        box-shadow: 0 6px 16px rgba(15, 23, 42, 0.08);
        transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1), background 0.2s ease, color 0.2s ease, border-color 0.2s ease;
      }
      .iadk-mic:hover {
        transform: translateY(-1px) scale(1.03);
        border-color: #7c3aed;
        color: #7c3aed;
        box-shadow: 0 8px 20px rgba(79, 70, 229, 0.16);
      }
      .iadk-mic:active { transform: scale(0.95); }
      .iadk-mic.is-listening {
        background: linear-gradient(135deg, #7c3aed 0%, #4f46e5 52%, #2563eb 100%);
        color: #ffffff;
        border-color: transparent;
        animation: iadkMicPulse 1.35s infinite ease-in-out;
      }
      .iadk-mic:disabled {
        opacity: 0.45;
        cursor: not-allowed;
        animation: none;
      }
    `;
    document.head.appendChild(style);

    const btn = document.createElement("button");
    btn.id = "ia-dunkora-fab";
    btn.type = "button";
    btn.innerHTML = '<img id="ia-dunkora-avatar" src="./Logo-IA.png" alt="IA Dunkora">';

    const drawer = document.createElement("aside");
    drawer.id = "ia-dunkora-drawer";
    drawer.className = "no-print";
    drawer.innerHTML = `
      <div class="iadk-head">
        <div class="iadk-brand">
          <span class="iadk-head-orb-wrap"><img class="iadk-head-orb" src="./Logo-IA.png" alt="IA Dunkora"></span>
          <div>
            <div style="font-weight:700;font-size:13px;">IA Dunkora</div>
            <div id="ia-dunkora-meta" style="font-size:11px;opacity:0.72;">Asistente de Dunkora Solutions</div>
          </div>
        </div>
        <button id="ia-dunkora-close" class="iadk-close" type="button">✕</button>
      </div>
      <div id="ia-dunkora-msgs"></div>
      <form id="ia-dunkora-form" class="iadk-form">
        <input id="ia-dunkora-input" class="iadk-input" type="text" placeholder="Escribe un mensaje..." autocomplete="off">
        <button id="ia-dunkora-mic" class="iadk-mic" type="button" title="Hablar por micrófono" aria-label="Hablar por micrófono">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="9" y="2" width="6" height="12" rx="3"></rect>
            <path d="M5 10v2a7 7 0 0 0 14 0v-2"></path>
            <line x1="12" y1="19" x2="12" y2="22"></line>
          </svg>
        </button>
        <button id="ia-dunkora-send" class="iadk-send" type="submit">Enviar</button>
      </form>
    `;

    document.body.appendChild(btn);
    document.body.appendChild(drawer);

    const msgsEl = document.getElementById("ia-dunkora-msgs");
    const metaEl = document.getElementById("ia-dunkora-meta");
    let isOpening = false;
    let openTimer = null;

    function updateMeta() {
      const cfg = readPanelCfg();
      if (metaEl) {
        metaEl.textContent = "Asistente de Dunkora Solutions";
      }
    }

    function addBubble(role, text) {
      if (!msgsEl) return;
      const d = document.createElement("div");
      d.className = role === "user" ? "iadk-u" : "iadk-a";
      d.textContent = text;
      msgsEl.appendChild(d);
      msgsEl.scrollTop = msgsEl.scrollHeight;
    }

    function renderInitial() {
      if (!msgsEl) return;
      msgsEl.innerHTML = "";
      addBubble("assistant", "¡Hola! Soy IA Dunkora. ¿En qué le puedo asistir hoy?");
    }

    function openChatWithPop() {
      if (isOpening || drawer.classList.contains("is-open")) return;
      isOpening = true;
      updateMeta();
      btn.classList.add("is-popping");

      clearTimeout(openTimer);
      openTimer = setTimeout(() => {
        btn.classList.remove("is-popping");
        btn.classList.add("is-hidden");
        drawer.classList.add("is-open");
        isOpening = false;
        const inp = document.getElementById("ia-dunkora-input");
        if (inp instanceof HTMLInputElement) {
          setTimeout(() => inp.focus(), 60);
        }
      }, 420);
    }

    function closeChatToOrb() {
      clearTimeout(openTimer);
      isOpening = false;
      drawer.classList.remove("is-open");
      btn.classList.remove("is-popping");
      btn.classList.remove("is-hidden");
    }

    updateMeta();
    renderInitial();

    btn.addEventListener("click", openChatWithPop);
    document.getElementById("ia-dunkora-close")?.addEventListener("click", () => { finishRecording(false); closeChatToOrb(); });

    window.addEventListener("storage", (ev) => {
      if (ev.key === PANEL_KEY) updateMeta();
    });
    if ("BroadcastChannel" in window) {
      try {
        const ch = new BroadcastChannel(CHANNEL_NAME);
        ch.onmessage = (ev) => {
          if (ev?.data?.type === "STATE_UPDATED") updateMeta();
        };
      } catch (_e) {}
    }

    const form = document.getElementById("ia-dunkora-form");
    const inp = document.getElementById("ia-dunkora-input");
    const sendBtn = document.getElementById("ia-dunkora-send");

const micBtn = document.getElementById("ia-dunkora-mic");
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let isRecording = false;
let autoSendTimer = null;
let basePrefix = "";
let finalizedSegment = "";

function clearAutoSend() {
  if (autoSendTimer) {
    clearTimeout(autoSendTimer);
    autoSendTimer = null;
  }
}

function finishRecording(shouldSend) {
  clearAutoSend();
  isRecording = false;
  if (micBtn instanceof HTMLButtonElement) {
    micBtn.classList.remove("is-listening");
    micBtn.title = "Hablar por micrófono";
  }
  const currentRec = recognition;
  recognition = null;
  if (currentRec) {
    currentRec.onstart = null;
    currentRec.onresult = null;
    currentRec.onerror = null;
    currentRec.onend = null;
    try { currentRec.stop(); } catch (_e) {}
  }
  if (shouldSend && inp instanceof HTMLInputElement && form instanceof HTMLFormElement) {
    const finalMsg = inp.value.trim();
    if (finalMsg) {
      setTimeout(() => {
        if (form instanceof HTMLFormElement && inp instanceof HTMLInputElement && inp.value.trim()) {
          form.requestSubmit();
        }
      }, 80);
    }
  }
}

function resetSilenceAutoSend() {
  clearAutoSend();
  autoSendTimer = setTimeout(() => {
    if (!isRecording) return;
    const textNow = inp instanceof HTMLInputElement ? inp.value.trim() : "";
    if (textNow) {
      finishRecording(true);
    }
  }, 1250);
}

if (micBtn instanceof HTMLButtonElement) {
  if (!SpeechRec) {
    micBtn.title = "Micrófono no compatible en este navegador";
    micBtn.addEventListener("click", () => {
      addBubble("assistant", "Tu navegador no soporta dictado por voz en este momento. Puedes escribir tu mensaje aquí.");
    });
  } else {
    micBtn.addEventListener("click", () => {
      if (isRecording) {
        const hasText = inp instanceof HTMLInputElement && Boolean(inp.value.trim());
        finishRecording(hasText);
        return;
      }

      finishRecording(false);
      isRecording = true;
      basePrefix = inp instanceof HTMLInputElement && inp.value.trim() ? inp.value.trim() + " " : "";
      finalizedSegment = "";
      micBtn.classList.add("is-listening");
      micBtn.title = "Escuchando... habla con normalidad";

      if (inp instanceof HTMLInputElement) {
        inp.focus();
      }

      try {
        const rec = new SpeechRec();
        recognition = rec;
        rec.lang = "es-MX";
        rec.interimResults = true;
        rec.continuous = true;
        rec.maxAlternatives = 1;

        rec.onresult = (event) => {
          if (!isRecording) return;
          let interimText = "";
          let newFinal = "";

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const resultItem = event.results[i];
            const transcript = resultItem && resultItem[0] && resultItem[0].transcript
              ? resultItem[0].transcript
              : "";
            if (resultItem.isFinal) {
              newFinal += transcript;
            } else {
              interimText += transcript;
            }
          }

          if (newFinal) {
            finalizedSegment += newFinal;
          }

          const fullText = (basePrefix + finalizedSegment + interimText)
            .replace(/\s+/g, " ")
            .trim();

          if (fullText && inp instanceof HTMLInputElement) {
            inp.value = fullText;
            inp.dispatchEvent(new Event("input", { bubbles: true }));
            resetSilenceAutoSend();
          }
        };

        rec.onerror = (event) => {
          const err = event && event.error ? String(event.error) : "";
          if (err === "no-speech") {
            return;
          }
          if (err === "not-allowed" || err === "service-not-allowed" || err === "audio-capture") {
            finishRecording(false);
            addBubble("assistant", "No se pudo usar el micrófono. Verifica los permisos del sitio en tu navegador.");
            return;
          }
          const hasText = inp instanceof HTMLInputElement && Boolean(inp.value.trim());
          finishRecording(hasText);
        };

        rec.onend = () => {
          if (!isRecording) return;
          const hasText = inp instanceof HTMLInputElement && Boolean(inp.value.trim());
          finishRecording(hasText);
        };

        rec.start();
      } catch (_err) {
        finishRecording(false);
      }
    });
  }
}
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!(inp instanceof HTMLInputElement)) return;
      const text = inp.value.trim();
      if (!text) return;

      const cfg = readPanelCfg();
      updateMeta();
      if (false && !cfg.apiKey) {
        addBubble("assistant", "Por el momento no tengo habilitada la consulta en línea.");
        return;
      }

      inp.value = "";
      addBubble("user", text);
      history.push({ role: "user", content: text });

      if (sendBtn instanceof HTMLButtonElement) sendBtn.disabled = true;
      const typingEl = document.createElement("div");
      typingEl.className = "iadk-typing";
      typingEl.innerHTML = "<span></span><span></span><span></span>";
      if (msgsEl) {
        msgsEl.appendChild(typingEl);
        msgsEl.scrollTop = msgsEl.scrollHeight;
      }
      try {
        const messages = [
          { role: "system", content: buildSystemPrompt((await fetchRemoteGlobalAiConfig(), readPanelCfg())) },
          ...history.slice(-8)
        ];
        const result = await requestWithModelFallback(cfg.apiKey, cfg.modelsChain, messages);
        typingEl.remove();
        const reply = cleanNaturalText(result.text) || "Por el momento no cuento con esa información.";
        history.push({ role: "assistant", content: reply });
        addBubble("assistant", reply);
      } catch (_err) {
        typingEl.remove();
        addBubble("assistant", "No fue posible responder en este momento. Intente de nuevo más tarde.");
      } finally {
        if (sendBtn instanceof HTMLButtonElement) sendBtn.disabled = false;
      }
    });
  }

  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", mountWidget);
  } else {
    mountWidget();
  }
})();















