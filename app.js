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
  else if (choice !== "rejected" && consentBox) consentBox.hidden = false;
  function setChoice(v) {
    try { localStorage.setItem("dp-consent", v); } catch (e) {}
    if (consentBox) consentBox.hidden = true;
    if (v === "accepted") loadGA();
  }
  var btnA = document.getElementById("consent-accept");
  var btnR = document.getElementById("consent-reject");
  if (btnA) btnA.addEventListener("click", function () { setChoice("accepted"); });
  if (btnR) btnR.addEventListener("click", function () { setChoice("rejected"); });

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
  function scanError(text) {
    if (scanMsg) { scanMsg.textContent = text; scanMsg.hidden = false; }
  }
  document.getElementById("entry-scan").addEventListener("click", function () {
    setOrigin("scan");
    show(photoPanel, false);
    show(scanPanel, true);
    if (scanMsg) scanMsg.hidden = true;
    scanPanel.scrollIntoView({ behavior: "smooth", block: "start" });
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof ZXing === "undefined") {
      scanError("A câmera não está disponível neste navegador. Digite o código ou o nome do produto no formulário abaixo.");
      setOrigin("manual");
      goForm(productInput);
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
        scanError("Não foi possível abrir a câmera. Verifique a permissão ou digite o código ou o nome do produto no formulário abaixo.");
        setOrigin("manual");
        goForm(productInput);
      });
    } catch (e) {
      scanError("Não foi possível iniciar o leitor. Digite o código ou o nome do produto no formulário abaixo.");
      setOrigin("manual");
      goForm(productInput);
    }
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
      while (data.length > 700000 && quality > 0.35) {
        quality -= 0.12;
        data = canvas.toDataURL("image/jpeg", quality);
      }
      if (data.length > 850000) {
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

  /* Digitar. */
  document.getElementById("entry-manual").addEventListener("click", function () {
    setOrigin("manual");
    stopScan();
    show(photoPanel, false);
    goForm(productInput);
  });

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
  function showReview() { var b=document.getElementById("review-box"); if(b) b.hidden=false; }
  function renderResult(r, d) {
    stopLoading();
    var when = r.checked_at ? new Date(r.checked_at).toLocaleString("pt-BR") : new Date().toLocaleString("pt-BR");
    if (!r.identified || r.lowest_price == null) {
      resultPanel.className = "msg info";
      resultPanel.innerHTML = '<div class="verdict v-sem">Sem base ainda</div>' +
        (r.product_name ? "<p>Produto identificado: " + esc(r.product_name) + ".</p>" : "<p>Não deu para identificar o produto com segurança pelo código, foto ou nome informado.</p>") +
        "<p>Ainda não há preço registrado para comparar. Peça a análise revisada abaixo, já preenchida. Consulta em " + esc(when) + ".</p>" +
        (r.sources_used && r.sources_used.length ? "<p>Fontes consultadas: " + esc(r.sources_used.map(function (x) { return ({ busca: "busca na web", mercado_livre: "Mercado Livre", open_food_facts: "Open Food Facts", open_prices: "Open Prices", supermercados: "supermercados brasileiros" })[x] || x; }).join(", ")) + ".</p>" : "");
      resultPanel.hidden = false;
      showReview();
      resultPanel.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    var verdictNames = { bom: "Está bom", normal: "Está normal", caro: "Está caro", sem_base: "Sem comparação ainda" };
    var verdictClass = { bom: "v-bom", normal: "v-normal", caro: "v-caro", sem_base: "v-sem" };
    var html = '<div class="verdict ' + (verdictClass[r.verdict] || "v-sem") + '">' + esc(verdictNames[r.verdict] || "Sem comparação ainda") + "</div>";
    html += "<strong>" + esc(r.product_name || "Produto identificado") + "</strong>";
    if (d.price != null) html += "<p>Preço que você viu: <strong>" + money(d.price) + "</strong>.</p>";
    if (r.description) html += "<p>" + esc(r.description) + "</p>";
    html += "<p>Menor preço registrado: <strong>" + money(r.lowest_price) + "</strong>";
    if (r.best_store) html += " em " + esc(r.best_store);
    html += ".</p>";
    if (r.average_price != null) html += "<p>Preço médio encontrado: <strong>" + money(r.average_price) + "</strong>.</p>";
    if (r.verdict_reason) html += "<p>" + esc(r.verdict_reason) + "</p>";
    if (r.best_url) html += '<p><a href="' + esc(r.best_url) + '" target="_blank" rel="noopener">Ver na loja</a></p>';
    if (r.offers && r.offers.length) {
      html += "<p>Ofertas encontradas, da menor para a maior:</p><ul>";
      r.offers.forEach(function (o) {
        html += "<li><strong>" + money(o.price) + "</strong> em " + esc(o.store);
        if (o.title) html += ", " + esc(o.title);
        if (o.date) html += " (preço registrado em " + esc(o.date) + ")";
        if (o.url) html += ' <a href="' + esc(o.url) + '" target="_blank" rel="noopener">ver oferta</a>';
        html += "</li>";
      });
      html += "</ul>";
    }
    if (r.sources_used && r.sources_used.length) {
      var sourceNames = { busca: "busca na web", mercado_livre: "Mercado Livre", open_food_facts: "Open Food Facts", open_prices: "Open Prices", supermercados: "supermercados brasileiros" };
      html += "<p>Fontes consultadas: " + r.sources_used.map(function (s) { return sourceNames[s] || s; }).join(", ") + ".</p>";
    }
    if (r.sources && r.sources.length) {
      html += "<p>Fontes consultadas em " + esc(when) + ":</p><ul>";
      r.sources.forEach(function (src) {
        html += '<li><a href="' + esc(src.url) + '" target="_blank" rel="noopener">' + esc(src.title || src.url) + "</a></li>";
      });
      html += "</ul>";
    } else {
      html += "<p>Consulta em " + esc(when) + ".</p>";
    }
    html += "<p>Preços registrados podem mudar. Confira na loja.</p>";
    resultPanel.className = "msg ok";
    resultPanel.innerHTML = html;
    resultPanel.hidden = false;
    showReview();
    resultPanel.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function renderInstantError(text) {
    stopLoading();
    resultPanel.className = "msg err";
    resultPanel.innerHTML = "<strong>Não deu para consultar agora.</strong><p>" + esc(text) + "</p><p>Toque em Descobrir se está bom para tentar de novo ou peça a análise revisada abaixo.</p>";
    resultPanel.hidden = false;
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
        price_seen: d.price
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
    fetch(cfg.supabaseUrl + "/rest/v1/descobre_requests", {
      method: "POST",
      headers: {
        "apikey": cfg.supabaseAnonKey,
        "Authorization": "Bearer " + cfg.supabaseAnonKey,
        "Content-Type": "application/json",
        "Prefer": "return=minimal"
      },
      body: JSON.stringify({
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
      formMsg.scrollIntoView({ behavior: "smooth", block: "center" });
    }).catch(function () {
      formError("Não foi possível enviar agora. Seus dados continuam preenchidos, confira a conexão e tente de novo.");
    }).finally(function () {
      reviewBtn.disabled = false;
      reviewBtn.textContent = "Pedir análise revisada";
    });
  });
})();
