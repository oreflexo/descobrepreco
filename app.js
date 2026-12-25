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
  var originTag = document.getElementById("origin-tag");
  var originNames = { scan: "Origem: código escaneado", photo: "Origem: foto do produto", manual: "Origem: digitado" };
  function setOrigin(o) {
    origin = o;
    if (originTag) originTag.textContent = originNames[o];
  }
  setOrigin("manual");

  var codeInput = document.getElementById("f-code");
  var nameInput = document.getElementById("f-name");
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
      goForm(codeInput);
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
            codeInput.value = result.getText();
            stopScan();
            goForm(document.getElementById("f-price"));
          }
        }
      ).catch(function () {
        scanError("Não foi possível abrir a câmera. Verifique a permissão ou digite o código ou o nome do produto no formulário abaixo.");
        setOrigin("manual");
        goForm(codeInput);
      });
    } catch (e) {
      scanError("Não foi possível iniciar o leitor. Digite o código ou o nome do produto no formulário abaixo.");
      setOrigin("manual");
      goForm(codeInput);
    }
  });
  document.getElementById("scan-stop").addEventListener("click", function () {
    stopScan();
    goForm(codeInput);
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
      photoMsg.textContent = "Foto pronta. Confira o nome do produto no formulário e envie o pedido.";
      photoMsg.hidden = false;
      goForm(nameInput);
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
    goForm(codeInput);
  });

  /* Envio. */
  var submitBtn = document.getElementById("submit-btn");
  var formMsg = document.getElementById("form-msg");
  function formError(text) {
    formMsg.className = "msg err";
    formMsg.textContent = text;
    formMsg.hidden = false;
    formMsg.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var code = codeInput.value.trim();
    var name = nameInput.value.trim();
    var priceRaw = document.getElementById("f-price").value.trim().replace(/\./g, "").replace(",", ".");
    var price = priceRaw ? Number(priceRaw) : null;
    var store = document.getElementById("f-store").value.trim();
    var urgencyEl = form.querySelector('input[name="urgency"]:checked');
    var contact = document.getElementById("f-contact").value.trim();
    var accepted = document.getElementById("f-privacy").checked;

    if (!code && !name && !photoData) return formError("Informe o código, o nome ou uma foto do produto para a análise começar.");
    if (priceRaw && (isNaN(price) || price <= 0)) return formError("Confira o preço visto, usando só números, por exemplo 199,90.");
    if (!contact) return formError("Informe um e-mail ou WhatsApp para receber a devolutiva.");
    if (!accepted) return formError("Para enviar, aceite a política de privacidade.");

    var payload = {
      origin: origin,
      code: code || null,
      product_name: name || null,
      price_seen: price,
      store_seen: store || null,
      urgency: urgencyEl ? urgencyEl.value : "sem_pressa",
      contact: contact,
      photo_data: photoData
    };
    submitBtn.disabled = true;
    submitBtn.textContent = "Enviando...";
    fetch(cfg.supabaseUrl + "/rest/v1/descobre_requests", {
      method: "POST",
      headers: {
        "apikey": cfg.supabaseAnonKey,
        "Authorization": "Bearer " + cfg.supabaseAnonKey,
        "Content-Type": "application/json",
        "Prefer": "return=minimal"
      },
      body: JSON.stringify(payload)
    }).then(function (resp) {
      if (!resp.ok) throw new Error("http " + resp.status);
      formMsg.className = "msg ok";
      formMsg.innerHTML = "<strong>Pedido recebido.</strong> A análise é assistida e revisada antes do envio: você recebe no contato informado o veredito, bom, normal ou caro, o menor preço encontrado, a loja, a fonte e a data da conferência. Não prometemos prazo fixo, o tempo varia com a fila e com a dificuldade de identificar o produto.";
      formMsg.hidden = false;
      form.reset();
      photoData = null;
      preview.hidden = true;
      setOrigin("manual");
      formMsg.scrollIntoView({ behavior: "smooth", block: "center" });
    }).catch(function () {
      formError("Não foi possível enviar agora. Seus dados continuam preenchidos, confira a conexão e tente de novo.");
    }).finally(function () {
      submitBtn.disabled = false;
      submitBtn.textContent = "Pedir análise do preço";
    });
  });
})();
