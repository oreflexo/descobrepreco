(function () {
  "use strict";
  var cfg = window.DP_CONFIG || {};

  /* Consentimento e Analytics: GA só após aceite e só com gaId configurado. */
  function loadGA() {
    if (!cfg.gaId || window.__dpGaLoaded) return;
    window.__dpGaLoaded = true;
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(cfg.gaId);
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", cfg.gaId, { anonymize_ip: true });
  }
  var consentBox = document.getElementById("consent");
  var choice = null;
  try { choice = localStorage.getItem("dp-consent"); } catch (e) {}
  if (choice === "accepted") loadGA();
  else if (choice !== "rejected" && consentBox) { consentBox.hidden = false; document.body.classList.add("consent-open"); }
  function setChoice(v) {
    try { localStorage.setItem("dp-consent", v); } catch (e) {}
    if (consentBox) consentBox.hidden = true;
    document.body.classList.remove("consent-open");
    if (v === "accepted") loadGA();
  }
  var btnA = document.getElementById("consent-accept");
  var btnR = document.getElementById("consent-reject");
  if (btnA) btnA.addEventListener("click", function () { setChoice("accepted"); });
  if (btnR) btnR.addEventListener("click", function () { setChoice("rejected"); });



  /* Eventos de Analytics: só com consentimento aceito e GA carregado.
     Só o parâmetro ferramenta é aceito, nunca código, nome de produto ou contato. */
  function dpEvent(name, params) {
    var accepted = false;
    try { accepted = localStorage.getItem("dp-consent") === "accepted"; } catch (e) {}
    if (!accepted || !window.__dpGaLoaded || typeof window.gtag !== "function") return;
    var clean = {};
    if (params && typeof params.ferramenta === "string" && /^[a-z0-9_]+$/.test(params.ferramenta)) {
      clean.ferramenta = params.ferramenta;
    }
    window.gtag("event", name, clean);
  }
  window.dpEvent = dpEvent;

  /* Compartilhar no WhatsApp: link da página sempre com UTM de compartilhamento. */
  function dpSharedPageUrl() {
    var canonical = document.querySelector('link[rel="canonical"]');
    var base = canonical && canonical.href ? canonical.href.split(/[?#]/)[0]
      : "https://descobrepreco.com.br/" + (location.pathname.split("/").pop() || "index.html");
    return base + "?utm_source=whatsapp&utm_medium=share";
  }
  function dpShareHref(text) {
    var t = String(text || "").replace(/\s+/g, " ").trim();
    return "https://wa.me/?text=" + encodeURIComponent((t ? t + " " : "") + dpSharedPageUrl());
  }
  function dpUpdateShare(ferramenta, resultText) {
    var link = document.querySelector('a.dp-share-wa[data-ferramenta="' + ferramenta + '"]');
    if (!link) return;
    link.href = dpShareHref(resultText);
    link.hidden = false;
  }
  window.dpUpdateShare = dpUpdateShare;
  window.dpShareHref = dpShareHref;
  document.addEventListener("click", function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="https://wa.me/"]') : null;
    if (!a) return;
    var ferramenta = a.getAttribute("data-ferramenta") ||
      (location.pathname.split("/").pop() || "index").replace(/\.html$/, "").replace(/-/g, "_");
    dpEvent("whatsapp_clicado", { ferramenta: ferramenta });
  });

  /* Histórico local de consultas: só neste aparelho, sem contato e sem foto. */
  var DP_HISTORY_KEY = "dp-history-v1";
  function dpHistoryRead() {
    try {
      var list = JSON.parse(localStorage.getItem(DP_HISTORY_KEY) || "[]");
      return Array.isArray(list) ? list.filter(function (i) { return i && i.label && i.page; }) : [];
    } catch (e) { return []; }
  }
  function dpHistoryRender() {
    var box = document.getElementById("dp-history");
    var listEl = document.getElementById("dp-history-list");
    if (!box || !listEl) return;
    var list = dpHistoryRead();
    box.hidden = !list.length;
    listEl.innerHTML = list.map(function (i) {
      var d = new Date(i.date);
      var when = isNaN(d) ? "" : d.toLocaleDateString("pt-BR");
      var esc = function (t) {
        return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
          return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
      };
      return '<li><a href="' + esc(i.page) + '">' + esc(i.label) + "</a>" +
        (i.result ? ' <span class="dp-history-result">' + esc(i.result) + "</span>" : "") +
        (when ? ' <time datetime="' + esc(i.date) + '">' + esc(when) + "</time>" : "") + "</li>";
    }).join("");
  }
  function dpHistoryAdd(label, result, page) {
    var clean = function (t, max) {
      return String(t == null ? "" : t).replace(/\s+/g, " ").trim().slice(0, max);
    };
    var safePage = /^[a-z0-9-]+\.html$/.test(page || "")
      ? page : (location.pathname.split("/").pop() || "index.html");
    var entry = {
      label: clean(label, 90), result: clean(result, 160),
      date: new Date().toISOString(), page: safePage
    };
    if (!entry.label) return;
    var list = dpHistoryRead().filter(function (i) {
      return !(i.label === entry.label && i.result === entry.result && i.page === entry.page);
    });
    list.unshift(entry);
    try { localStorage.setItem(DP_HISTORY_KEY, JSON.stringify(list.slice(0, 10))); } catch (e) {}
    dpHistoryRender();
  }
  window.dpHistoryAdd = dpHistoryAdd;
  dpHistoryRender();
  var historyClear = document.getElementById("dp-history-clear");
  if (historyClear) historyClear.addEventListener("click", function () {
    try { localStorage.removeItem(DP_HISTORY_KEY); } catch (e) {}
    dpHistoryRender();
  });

  /* Contato próprio: mesma fila descobre_requests, sem evento com dado pessoal. */
  var contactForm = document.getElementById("contact-form");
  if (contactForm) contactForm.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var msg = document.getElementById("contact-msg");
    var btn = document.getElementById("contact-submit");
    var nome = document.getElementById("c-nome").value.trim();
    var contato = document.getElementById("c-contato").value.trim();
    var assunto = document.getElementById("c-assunto").value.trim();
    var mensagem = document.getElementById("c-mensagem").value.trim().replace(/\s+/g, " ");
    var aceito = document.getElementById("c-privacy").checked;
    function contactShow(ok, text) {
      msg.className = "msg " + (ok ? "ok" : "err");
      msg.textContent = text;
      msg.hidden = false;
      msg.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (!contato) return contactShow(false, "Informe um e-mail ou WhatsApp para receber a resposta.");
    if (!mensagem) return contactShow(false, "Escreve a mensagem antes de enviar.");
    if (!aceito) return contactShow(false, "Aceite a política de privacidade para enviar.");
    var resumo = mensagem.length > 500 ? mensagem.slice(0, 500) + "..." : mensagem;
    var productName = "Contato: " + (nome ? "(" + nome + ") " : "") +
      (assunto ? assunto + " | " : "") + resumo;
    btn.disabled = true;
    btn.textContent = "Enviando...";
    fetch(cfg.supabaseUrl + "/functions/v1/descobre-queue", {
      method: "POST",
      headers: {
        "apikey": cfg.supabaseAnonKey,
        "Authorization": "Bearer " + cfg.supabaseAnonKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        type: "contact",
        origin: "manual",
        code: null,
        product_name: productName,
        price_seen: null,
        store_seen: null,
        urgency: "sem_pressa",
        contact: contato,
        photo_data: null
      })
    }).then(function (resp) {
      if (!resp.ok) throw new Error("http " + resp.status);
      dpEvent("contato_enviado");
      contactForm.reset();
      contactShow(true, "Mensagem enviada. A resposta chega no contato que você informou. Obrigado por falar com o Descobre Preço.");
    }).catch(function () {
      contactShow(false, "Não foi possível enviar agora. Sua mensagem continua preenchida, confira a conexão e tente de novo.");
    }).finally(function () {
      btn.disabled = false;
      btn.textContent = "Enviar mensagem";
    });
  });

  /* Ranking da cesta: reserva estatica Dieese/Conab exibida na hora;
     a funcao descobre-ranking substitui quando responde com cidades. */
  (function ranking() {
    var msg = document.getElementById("ranking-msg");
    var body = document.getElementById("ranking-body");
    if (!msg || !body) return;
    var STATIC_CITIES = [
      { city: "Aracaju", state: "SE", total: 682.73, change_12m_pct: 26.88 },
      { city: "Natal", state: "RN", total: 718.11, change_12m_pct: 21.43 },
      { city: "Maceió", state: "AL", total: 720.12, change_12m_pct: 26.01 },
      { city: "João Pessoa", state: "PB", total: 736.85, change_12m_pct: 23.29 },
      { city: "Salvador", state: "BA", total: 745.62, change_12m_pct: 24.65 },
      { city: "Recife", state: "PE", total: 758.02, change_12m_pct: 26.60 },
      { city: "Teresina", state: "PI", total: 780.76, change_12m_pct: 22.71 },
      { city: "São Luís", state: "MA", total: 783.98, change_12m_pct: 25.07 },
      { city: "Rio Branco", state: "AC", total: 784.98, change_12m_pct: 23.44 },
      { city: "Boa Vista", state: "RR", total: 789.59, change_12m_pct: 17.99 },
      { city: "Porto Velho", state: "RO", total: 793.95, change_12m_pct: 29.28 },
      { city: "Macapá", state: "AP", total: 808.46, change_12m_pct: 25.68 },
      { city: "Manaus", state: "AM", total: 811.57, change_12m_pct: 28.95 },
      { city: "Belém", state: "PA", total: 832.18, change_12m_pct: 24.92 },
      { city: "Brasília", state: "DF", total: 875.75, change_12m_pct: 24.50 },
      { city: "Fortaleza", state: "CE", total: 879.55, change_12m_pct: 31.15 },
      { city: "Palmas", state: "TO", total: 879.62, change_12m_pct: 30.78 },
      { city: "Belo Horizonte", state: "MG", total: 898.12, change_12m_pct: 26.14 },
      { city: "Goiânia", state: "GO", total: 898.45, change_12m_pct: 25.24 },
      { city: "Vitória", state: "ES", total: 917.27, change_12m_pct: 25.39 },
      { city: "Curitiba", state: "PR", total: 921.49, change_12m_pct: 23.59 },
      { city: "Campo Grande", state: "MS", total: 928.68, change_12m_pct: 19.13 },
      { city: "Porto Alegre", state: "RS", total: 970.48, change_12m_pct: 22.88 },
      { city: "Cuiabá", state: "MT", total: 997.55, change_12m_pct: 26.28 },
      { city: "Florianópolis", state: "SC", total: 998.47, change_12m_pct: 24.70 },
      { city: "Rio de Janeiro", state: "RJ", total: 1003.66, change_12m_pct: 28.02 },
      { city: "São Paulo", state: "SP", total: 1018.49, change_12m_pct: 21.07 }
    ];
    var shareText = "";
    function brl(v) {
      return "R$ " + Number(v).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    }
    function pct1(v) { return Number(v).toFixed(1).replace(".", ",") + "%"; }
    function pct2(v) { return Number(v).toFixed(2).replace(".", ",") + "%"; }
    function dataBR(iso) {
      if (!iso) return "";
      var d = new Date(iso);
      if (isNaN(d)) return "";
      return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + "/" + d.getFullYear();
    }
    function escR(t) {
      return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    }
    function norm(t) {
      return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }
    function render(cities, opts) {
      cities = cities.slice().sort(function (a, b) { return a.total - b.total; });
      var first = cities[0], last = cities[cities.length - 1];
      var difference = Math.round((last.total - first.total) * 100) / 100;
      var differencePct = first.total ? difference / first.total * 100 : 0;
      document.getElementById("ranking-lead").textContent = opts.lead;
      document.getElementById("ranking-diff").innerHTML =
        "Cesta mais barata: <strong>" + escR(first.city) + "/" + escR(first.state) + " " + brl(first.total) + "</strong><br>" +
        "Mais cara: <span class=\"expensive\">" + escR(last.city) + "/" + escR(last.state) + " " + brl(last.total) + "</span><br>" +
        "Diferença de " + brl(difference) + " (" + pct1(differencePct) + ")";
      document.getElementById("ranking-list").innerHTML = cities.map(function (c, i) {
        var cls = [];
        if (i === 0) cls.push("first");
        if (i === cities.length - 1) cls.push("last");
        if (opts.highlightCity && norm(c.city) === norm(opts.highlightCity)) cls.push("highlight");
        var tags = [];
        if (i === 0) tags.push("cesta mais barata");
        if (i === cities.length - 1) tags.push("cesta mais cara");
        if (opts.highlightCity && norm(c.city) === norm(opts.highlightCity)) tags.push("em destaque");
        tags.push(opts.tag(c));
        return "<li class=\"" + cls.join(" ") + "\" data-city=\"" + escR(norm(c.city)) + "\">" +
          "<span class=\"pos\">" + (i + 1) + "º</span>" +
          "<span class=\"city\">" + escR(c.city) + "/" + escR(c.state) + "<small>" + escR(tags.join(" · ")) + "</small></span>" +
          "<span class=\"total\">" + brl(c.total) + "</span></li>";
      }).join("");
      document.getElementById("ranking-meta").textContent = opts.meta;
      var wrap = document.getElementById("ranking-items-wrap");
      var items = opts.items || [];
      wrap.hidden = !items.length;
      document.getElementById("ranking-items").innerHTML = items.map(function (i) {
        return "<li>" + escR(i.quantity) + "x " + escR(i.name) + "</li>";
      }).join("");
      shareText = opts.share(first, last, difference, differencePct, cities);
      document.getElementById("share-whatsapp").href = "https://wa.me/?text=" + encodeURIComponent(shareText);
      msg.hidden = true;
      body.hidden = false;
    }
    function renderStatic() {
      render(STATIC_CITIES, {
        lead: "Cesta básica do mês de referência, novembro de 2026, nas 27 capitais. Fonte: Dieese e Conab. Não é preço de supermercado de hoje.",
        highlightCity: "Porto Alegre",
        tag: function (c) { return "alta de " + pct2(c.change_12m_pct) + " em 12 meses"; },
        meta: "Cesta básica do mês de referência, novembro de 2026, nas 27 capitais. Fonte: Dieese e Conab. Não é preço de supermercado de hoje. " +
          "As quantidades dos itens variam por região, conforme a metodologia da cesta, por isso a comparação entre capitais pede essa ressalva. " +
          "Alta em 12 meses indicada em cada capital.",
        items: [],
        share: function (first, last, difference, differencePct, cities) {
          var poa = null, pos = 0;
          cities.forEach(function (c, i) { if (norm(c.city) === "porto alegre") { poa = c; pos = i + 1; } });
          return "Quanto custa a cesta básica na tua capital? Ranking de novembro de 2026: mais barata, " +
            first.city + "/" + first.state + " " + brl(first.total) + "; mais cara, " + last.city + "/" + last.state +
            " " + brl(last.total) + ". Diferença de " + brl(difference) + " (" + pct1(differencePct) + "). " +
            (poa ? "Porto Alegre/RS está em " + pos + "º, com " + brl(poa.total) + ". " : "") +
            "Fonte: Dieese e Conab, novembro de 2026. Vê o ranking das 27 capitais: https://descobrepreco.com.br/ranking-cesta-basica.html?utm_source=whatsapp&utm_medium=share";
        }
      });
    }
    renderStatic();
    document.getElementById("share-copy").addEventListener("click", function () {
      var sm = document.getElementById("share-msg");
      function done() { sm.textContent = "Texto copiado. Cola onde quiseres compartilhar."; sm.hidden = false; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareText).then(done, function () { sm.textContent = shareText; sm.hidden = false; });
      } else { sm.textContent = shareText; sm.hidden = false; }
    });
    document.getElementById("ranking-search").addEventListener("input", function (ev) {
      var q = norm(ev.target.value.trim());
      var found = null;
      document.getElementById("ranking-list").querySelectorAll("li").forEach(function (li) {
        var hit = q && li.getAttribute("data-city").indexOf(q) !== -1;
        li.classList.toggle("found", !!hit);
        if (hit && !found) found = li;
      });
      if (found) found.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    if (!cfg.supabaseUrl) return;
    fetch(cfg.supabaseUrl + "/functions/v1/descobre-ranking", {
      headers: { "apikey": cfg.supabaseAnonKey, "Authorization": "Bearer " + cfg.supabaseAnonKey }
    }).then(function (r) {
      if (!r.ok) throw new Error("ranking");
      return r.json();
    }).then(function (d) {
      var cities = d.cities || [];
      if (cities.length < 2) throw new Error("ranking");
      render(cities, {
        lead: "Preços registrados em supermercados brasileiros, consulta em " + dataBR(d.checked_at) + ". Não é a cesta do Dieese e da Conab.",
        highlightCity: "Porto Alegre",
        tag: function (c) { return (c.store_count || 0) + " lojas monitoradas"; },
        meta: "Preço registrado em supermercados brasileiros, consulta em " + dataBR(d.checked_at) + ". " +
          "Cesta com " + ((d.basket && d.basket.items_count) || "") + " itens. " + (d.note || ""),
        items: (d.basket && d.basket.items) || [],
        share: function (first, last, difference, differencePct) {
          return "Quanto custa a cesta na tua cidade? Mais barata: " + first.city + "/" + first.state +
            " " + brl(first.total) + ". Mais cara: " + last.city + "/" + last.state + " " + brl(last.total) +
            ". Diferença de " + brl(difference) + " (" + pct1(differencePct) + "). " +
            "Fonte: preço registrado em supermercados brasileiros, consulta em " + dataBR(d.checked_at) +
            ". Vê o ranking completo: https://descobrepreco.com.br/ranking-cesta-basica.html?utm_source=whatsapp&utm_medium=share";
        }
      });
    }).catch(function () {
      /* Reserva estatica ja exibida; falha da funcao nao esconde o ranking. */
      renderStatic();
    });
  })();

  /* Formulário do pedido. */
  var form = document.getElementById("request-form");
  if (!form) return;

  var origin = "manual";
  function setOrigin(o) { origin = o; }
  setOrigin("manual");

  var productInput = document.getElementById("f-product");
  var formPanel = document.getElementById("form-panel");
  var scanPanel = document.getElementById("scan-panel");
  var photoPanel = document.getElementById("photo-panel");
  var scanMsg = document.getElementById("scan-msg");
  var photoData = null;

  function show(el, on) { if (el) el.hidden = !on; }
  function goForm(focusEl) {
    show(formPanel, true);
    formPanel.scrollIntoView({ behavior: "smooth", block: "start" });
    if (focusEl) setTimeout(function () { focusEl.focus({ preventScroll: true }); }, 450);
  }

  /* Scanner ZXing. */
  var reader = null;
  function stopScan() {
    if (reader) { try { reader.reset(); } catch (e) {} reader = null; }
    show(scanPanel, false);
  }
  var scanVideo = document.getElementById("scanner-video");
  var scanActions = document.getElementById("scan-actions");
  var scanStopBtn = document.getElementById("scan-stop");
  function scanError(text) {
    if (reader) { try { reader.reset(); } catch (e) {} reader = null; }
    if (scanVideo) scanVideo.hidden = true;
    if (scanMsg) { scanMsg.textContent = text; scanMsg.hidden = false; }
    if (scanActions) scanActions.hidden = false;
    if (scanStopBtn) scanStopBtn.hidden = true;
    scanPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function startScan() {
    dpEvent("scan_iniciado", { ferramenta: "escanear" });
    setOrigin("scan");
    show(photoPanel, false);
    show(scanPanel, true);
    if (scanMsg) scanMsg.hidden = true;
    if (scanActions) scanActions.hidden = true;
    if (scanStopBtn) scanStopBtn.hidden = false;
    if (scanVideo) scanVideo.hidden = false;
    scanPanel.scrollIntoView({ behavior: "smooth", block: "start" });
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof ZXing === "undefined") {
      scanError("A câmera não está disponível neste navegador. Toque em Digitar e informe o código ou o nome do produto.");
      setOrigin("manual");
      return;
    }
    try {
      var hints = new Map();
      hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [
        ZXing.BarcodeFormat.QR_CODE, ZXing.BarcodeFormat.EAN_13, ZXing.BarcodeFormat.EAN_8,
        ZXing.BarcodeFormat.UPC_A, ZXing.BarcodeFormat.UPC_E, ZXing.BarcodeFormat.CODE_128,
        ZXing.BarcodeFormat.DATA_MATRIX, ZXing.BarcodeFormat.AZTEC
      ]);
      reader = new ZXing.BrowserMultiFormatReader(hints);
      reader.decodeFromConstraints(
        { video: { facingMode: "environment" } },
        "scanner-video",
        function (result) {
          if (result) {
            productInput.value = result.getText();
            stopScan();
            goForm(document.getElementById("f-price"));
          }
        }
      ).catch(function () {
        scanError("Não foi possível abrir a câmera. Verifique a permissão e toque em Tentar de novo, ou toque em Digitar.");
        setOrigin("manual");
      });
    } catch (e) {
      scanError("Não foi possível iniciar o leitor. Toque em Tentar de novo ou em Digitar.");
      setOrigin("manual");
    }
  }
  document.getElementById("entry-scan").addEventListener("click", startScan);
  document.getElementById("scan-retry").addEventListener("click", startScan);
  document.getElementById("scan-type").addEventListener("click", function () {
    stopScan();
    goForm(productInput);
  });
  document.getElementById("scan-stop").addEventListener("click", function () {
    stopScan();
    goForm(productInput);
  });

  /* Foto do produto. */
  var photoInput = document.getElementById("photo-input");
  var galleryInput = document.getElementById("gallery-input");
  var preview = document.getElementById("photo-preview");
  var photoMsg = document.getElementById("photo-msg");
  document.getElementById("entry-photo").addEventListener("click", function () {
    setOrigin("photo");
    stopScan();
    show(photoPanel, true);
    photoPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.getElementById("photo-take").addEventListener("click", function () { photoInput.click(); });
  document.getElementById("photo-gallery").addEventListener("click", function () { galleryInput.click(); });

  function handlePhoto(file) {
    if (!file) return;
    var img = new Image();
    var url = URL.createObjectURL(file);
    img.onload = function () {
      URL.revokeObjectURL(url);
      var maxSide = 1280;
      var scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      var canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      var quality = 0.82;
      var data = canvas.toDataURL("image/jpeg", quality);
      while (data.length > 450000 && quality > 0.35) {
        quality -= 0.12;
        data = canvas.toDataURL("image/jpeg", quality);
      }
      if (data.length > 500000) {
        photoMsg.textContent = "A foto ficou grande demais. Tente outra, mais perto do produto.";
        photoMsg.hidden = false;
        return;
      }
      photoData = data;
      preview.src = data;
      preview.hidden = false;
      photoMsg.textContent = "Foto pronta. Informe o preço que você viu, se quiser, e toque em Descobrir se está bom.";
      photoMsg.hidden = false;
      goForm(productInput);
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      photoMsg.textContent = "Não foi possível ler essa imagem. Tente outra foto.";
      photoMsg.hidden = false;
    };
    img.src = url;
  }
  photoInput.addEventListener("change", function () { handlePhoto(photoInput.files[0]); });
  galleryInput.addEventListener("change", function () { handlePhoto(galleryInput.files[0]); });

  /* Valor na hora e análise revisada. */
  var submitBtn = document.getElementById("submit-btn");
  var reviewBtn = document.getElementById("review-btn");
  var formMsg = document.getElementById("form-msg");
  var resultPanel = document.getElementById("result-panel");
  function formError(text) {
    formMsg.className = "msg err";
    formMsg.textContent = text;
    formMsg.hidden = false;
    formMsg.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function readForm() {
    var priceRaw = document.getElementById("f-price").value.trim().replace(/\./g, "").replace(",", ".");
    var product = productInput.value.trim();
    var isCode = /^[0-9]{8,14}$/.test(product.replace(/[\s-]/g, ""));
    return {
      code: isCode ? product.replace(/[\s-]/g, "") : "",
      name: isCode ? "" : product,
      priceRaw: priceRaw,
      price: priceRaw ? Number(priceRaw) : null,
      store: document.getElementById("f-store").value.trim(),
      urgency: (form.querySelector('input[name="urgency"]:checked') || {}).value || "sem_pressa",
      contact: document.getElementById("f-contact").value.trim(),
      state: (document.getElementById("f-state") || {}).value || "RS",
      accepted: document.getElementById("f-privacy").checked
    };
  }
  function validate(d, needContact) {
    if (!d.code && !d.name && !photoData) return "Informe o código, o nome ou uma foto do produto.";
    if (d.priceRaw && (isNaN(d.price) || d.price <= 0)) return "Confira o preço visto, usando só números, por exemplo 199,90.";
    if (needContact && !d.contact) return "Para a análise revisada, informe um e-mail ou WhatsApp.";
    if (needContact && !d.accepted) return "Para pedir a análise, aceite a política de privacidade.";
    return null;
  }
  function money(v) {
    return v == null ? null : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }
  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var loadingTimer = null;
  function showLoading() {
    var msgs = ["Identificando o produto...", "Consultando bases abertas...", "Conferindo as fontes..."];
    var i = 0;
    resultPanel.className = "msg info";
    resultPanel.innerHTML = "<strong>" + msgs[0] + "</strong>";
    resultPanel.hidden = false;
    resultPanel.scrollIntoView({ behavior: "smooth", block: "center" });
    loadingTimer = setInterval(function () {
      i = Math.min(i + 1, msgs.length - 1);
      resultPanel.innerHTML = "<strong>" + msgs[i] + "</strong>";
    }, 3500);
  }
  function stopLoading() { if (loadingTimer) clearInterval(loadingTimer); loadingTimer = null; }
  function showReview() {
    var t = document.getElementById("review-toggle");
    if (t) t.hidden = false;
  }
  var reviewToggle = document.getElementById("review-toggle");
  if (reviewToggle) reviewToggle.addEventListener("click", function () {
    var b = document.getElementById("review-box");
    var open = b.hidden;
    b.hidden = !open;
    reviewToggle.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) b.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  function humanDate(v) {
    if (!v) return null;
    var d = new Date(v);
    if (isNaN(d.getTime())) {
      var m = String(v).match(/(\d{4})-(\d{2})-(\d{2})/);
      return m ? m[3] + "/" + m[2] + "/" + m[1] : null;
    }
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
  }
  function renderResult(r, d) {
    stopLoading();
    var when = humanDate(r.checked_at) || humanDate(new Date().toISOString());
    var sourceNames = { busca: "busca na web", mercado_livre: "Mercado Livre", open_food_facts: "Open Food Facts", open_prices: "Open Prices", supermercados: "supermercados brasileiros" };
    var fontes = (r.sources_used && r.sources_used.length)
      ? "<p>Fontes consultadas: " + esc(r.sources_used.map(function (x) { return sourceNames[x] || x; }).join(", ")) + ".</p>" : "";
    if (!r.identified || r.lowest_price == null) {
      resultPanel.className = "msg info";
      resultPanel.innerHTML = '<div class="verdict v-sem">Sem base ainda</div><div class="result-proof">' +
        (r.product_name ? "<p>Produto identificado: <strong>" + esc(r.product_name) + "</strong>.</p>" : "<p>Não deu para identificar o produto com segurança pelo código, foto ou nome informado.</p>") +
        "<p>Ainda não há preço registrado para comparar. Consulta em " + esc(when) + ".</p>" + fontes + "</div>";
      resultPanel.hidden = false;
      dpEvent("sem_base", { ferramenta: "escanear" });
      dpHistoryAdd(r.product_name || (d.code ? "Produto código " + d.code : "Consulta de produto"),
        "Sem preço registrado ainda", "escanear-produto.html");
      dpUpdateShare("escanear", (r.product_name
        ? "Consultei " + r.product_name + " no Descobre Preço e ainda não há preço registrado para comparar."
        : "Consultei um produto no Descobre Preço e ainda não há preço registrado para comparar.") +
        " Identifica na hora e vê o preço registrado quando houver:");
      showReview();
      resultPanel.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    var offers = r.offers || [];
    var verdictNames = { bom: "Está bom", normal: "Está normal", caro: "Está caro", sem_base: "Menor preço registrado" };
    var verdictClass = { bom: "v-bom", normal: "v-normal", caro: "v-caro", sem_base: "v-sem" };
    var html = '<div class="verdict ' + (verdictClass[r.verdict] || "v-sem") + '">' + esc(verdictNames[r.verdict] || "Menor preço registrado") + "</div>";
    html += '<div class="result-proof">';
    html += "<p><strong>" + esc(r.product_name || "Produto identificado") + "</strong></p>";
    if (d.price != null) {
      var diff = d.price - r.lowest_price;
      var pct = Math.abs(diff / r.lowest_price * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
      if (Math.abs(diff) < 0.005) html += '<p class="result-diff">Você viu ' + money(d.price) + ", igual ao menor preço registrado.</p>";
      else if (diff > 0) html += '<p class="result-diff">Você viu ' + money(d.price) + ": " + money(diff) + " (" + pct + "%) acima do menor preço.</p>";
      else html += '<p class="result-diff">Você viu ' + money(d.price) + ": " + money(Math.abs(diff)) + " (" + pct + "%) abaixo do menor preço registrado.</p>";
    }
    var stores = {};
    offers.forEach(function (o) { if (o.store) stores[o.store] = true; });
    var nStores = Object.keys(stores).length;
    if (offers.length === 1) {
      html += "<p>Baseado em <strong>1 oferta registrada</strong>: <strong>" + money(r.lowest_price) + "</strong>" + (r.best_store ? " em " + esc(r.best_store) : "") + ".</p>";
    } else if (offers.length > 1) {
      html += "<p>Entraram <strong>" + offers.length + " ofertas</strong> de <strong>" + nStores + (nStores === 1 ? " loja" : " lojas") + "</strong>. Menor preço: <strong>" + money(r.lowest_price) + "</strong>" + (r.best_store ? " em " + esc(r.best_store) : "") + ".</p>";
      if (r.average_price != null) html += "<p>Preço médio dessas ofertas: <strong>" + money(r.average_price) + "</strong>.</p>";
    } else {
      html += "<p>Menor preço registrado: <strong>" + money(r.lowest_price) + "</strong>" + (r.best_store ? " em " + esc(r.best_store) : "") + ".</p>";
    }
    var bestState = r.best_offer_state || (offers[0] && offers[0].state) || null;
    var askedState = r.state_requested || d.state || null;
    if (askedState && bestState && bestState !== askedState) {
      html += "<p>Não achamos oferta no " + esc(askedState) + " para comparar. A menor oferta acima é de outro estado (" + esc(bestState) + ").</p>";
    } else if (r.supermarket_scope === "nacional" && askedState) {
      html += "<p>Não achamos oferta no " + esc(askedState) + "; a comparação usou ofertas de outros estados.</p>";
    }
    if (offers.length) {
      html += "<p>Ofertas consideradas:</p><ul>";
      offers.forEach(function (o) {
        html += "<li><strong>" + money(o.price) + "</strong> em " + esc(o.store);
        var od = humanDate(o.date);
        if (od) html += ", registrado em " + esc(od);
        html += "</li>";
      });
      html += "</ul>";
    }
    html += fontes;
    html += "<p>Consulta em " + esc(when) + ". Preços registrados podem mudar, confira na loja.</p>";
    var bestUrl = r.best_url || (offers[0] && offers[0].url) || null;
    try {
      var bu = bestUrl ? new URL(bestUrl) : null;
      if (!bu || bu.protocol !== "https:" || bu.username || bu.password) bestUrl = null;
    } catch (e) { bestUrl = null; }
    if (bestUrl) html += '<a class="offer-link" href="' + esc(bestUrl) + '" target="_blank" rel="noopener">Ver oferta</a>';
    html += "</div>";
    resultPanel.className = "msg ok";
    resultPanel.innerHTML = html;
    resultPanel.hidden = false;
    dpEvent("preco_encontrado", { ferramenta: "escanear" });
    dpHistoryAdd(r.product_name || (d.code ? "Produto código " + d.code : "Consulta de produto"),
      (verdictNames[r.verdict] || "Menor preço registrado") + ": " + money(r.lowest_price) +
        (r.best_store ? " em " + r.best_store : ""), "escanear-produto.html");
    dpUpdateShare("escanear", (r.product_name || "Produto consultado") + ": " +
      (verdictNames[r.verdict] || "menor preço registrado").toLowerCase() +
      ", menor preço registrado de " + money(r.lowest_price) +
      (r.best_store ? " em " + r.best_store : "") + ", consulta em " + when +
      " no Descobre Preço. Vê a tua consulta:");
    showReview();
    resultPanel.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function renderInstantError(text) {
    stopLoading();
    resultPanel.className = "msg err";
    resultPanel.innerHTML = "<strong>Não deu para consultar agora.</strong><p>" + esc(text) + "</p><p>Toque em Descobrir se está bom para tentar de novo ou peça a análise revisada abaixo.</p>";
    resultPanel.hidden = false;
    showReview();
    resultPanel.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var d = readForm();
    var err = validate(d, false);
    if (err) return formError(err);
    formMsg.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = "Consultando...";
    showLoading();
    fetch(cfg.supabaseUrl + "/functions/v1/descobre-price", {
      method: "POST",
      headers: {
        "apikey": cfg.supabaseAnonKey,
        "Authorization": "Bearer " + cfg.supabaseAnonKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        code: d.code || null,
        product_name: d.name || null,
        photo_data: photoData,
        price_seen: d.price,
        state: d.state
      })
    }).then(function (resp) {
      return resp.json().catch(function () { return {}; }).then(function (body) {
        if (!resp.ok) throw new Error(body.error || "A consulta falhou agora.");
        return body;
      });
    }).then(function (r) {
      renderResult(r, d);
    }).catch(function (e) {
      renderInstantError(e.message || "Confira a conexão e tente de novo.");
    }).finally(function () {
      submitBtn.disabled = false;
      submitBtn.textContent = "Descobrir se está bom";
    });
  });

  if (reviewBtn) reviewBtn.addEventListener("click", function () {
    var d = readForm();
    var err = validate(d, true);
    if (err) return formError(err);
    reviewBtn.disabled = true;
    reviewBtn.textContent = "Enviando...";
    fetch(cfg.supabaseUrl + "/functions/v1/descobre-queue", {
      method: "POST",
      headers: {
        "apikey": cfg.supabaseAnonKey,
        "Authorization": "Bearer " + cfg.supabaseAnonKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        type: "review",
        origin: origin,
        code: d.code || null,
        product_name: d.name || null,
        price_seen: d.price,
        store_seen: d.store || null,
        urgency: d.urgency,
        contact: d.contact,
        photo_data: photoData
      })
    }).then(function (resp) {
      if (!resp.ok) throw new Error("http " + resp.status);
      formMsg.className = "msg ok";
      formMsg.innerHTML = "<strong>Pedido de análise revisada recebido.</strong> Você recebe no contato informado a conferência completa, com veredito, menor preço, loja, fonte e data. Não prometemos prazo fixo.";
      formMsg.hidden = false;
      dpEvent("analise_pedida", { ferramenta: "escanear" });
      formMsg.scrollIntoView({ behavior: "smooth", block: "center" });
    }).catch(function () {
      formError("Não foi possível enviar agora. Seus dados continuam preenchidos, confira a conexão e tente de novo.");
    }).finally(function () {
      reviewBtn.disabled = false;
      reviewBtn.textContent = "Pedir análise revisada";
    });
  });
})();
