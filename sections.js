/* Calculadoras das seções de preço da home. Contas locais, sem envio de dados.
   Dados fixos com fonte e data no HTML: cesta Dieese e Conab nov/2026,
   Big Mac The Economist jul/2026, salário mínimo Decreto 12.797/2025. */
(function () {
  "use strict";

  var CITIES = [
    { city: "Aracaju", state: "SE", total: 682.73, change12m: 26.88 },
    { city: "Natal", state: "RN", total: 718.11, change12m: 21.43 },
    { city: "Maceió", state: "AL", total: 720.12, change12m: 26.01 },
    { city: "João Pessoa", state: "PB", total: 736.85, change12m: 23.29 },
    { city: "Salvador", state: "BA", total: 745.62, change12m: 24.65 },
    { city: "Recife", state: "PE", total: 758.02, change12m: 26.60 },
    { city: "Teresina", state: "PI", total: 780.76, change12m: 22.71 },
    { city: "São Luís", state: "MA", total: 783.98, change12m: 25.07 },
    { city: "Rio Branco", state: "AC", total: 784.98, change12m: 23.44 },
    { city: "Boa Vista", state: "RR", total: 789.59, change12m: 17.99 },
    { city: "Porto Velho", state: "RO", total: 793.95, change12m: 29.28 },
    { city: "Macapá", state: "AP", total: 808.46, change12m: 25.68 },
    { city: "Manaus", state: "AM", total: 811.57, change12m: 28.95 },
    { city: "Belém", state: "PA", total: 832.18, change12m: 24.92 },
    { city: "Brasília", state: "DF", total: 875.75, change12m: 24.50 },
    { city: "Fortaleza", state: "CE", total: 879.55, change12m: 31.15 },
    { city: "Palmas", state: "TO", total: 879.62, change12m: 30.78 },
    { city: "Belo Horizonte", state: "MG", total: 898.12, change12m: 26.14 },
    { city: "Goiânia", state: "GO", total: 898.45, change12m: 25.24 },
    { city: "Vitória", state: "ES", total: 917.27, change12m: 25.39 },
    { city: "Curitiba", state: "PR", total: 921.49, change12m: 23.59 },
    { city: "Campo Grande", state: "MS", total: 928.68, change12m: 19.13 },
    { city: "Porto Alegre", state: "RS", total: 970.48, change12m: 22.88 },
    { city: "Cuiabá", state: "MT", total: 997.55, change12m: 26.28 },
    { city: "Florianópolis", state: "SC", total: 998.47, change12m: 24.70 },
    { city: "Rio de Janeiro", state: "RJ", total: 1003.66, change12m: 28.02 },
    { city: "São Paulo", state: "SP", total: 1018.49, change12m: 21.07 }
  ];
  var BIG_MAC_BRL = 23.90;
  var HORA_2026 = 7.37;

  function parseBRL(v) {
    if (v == null) return null;
    var s = String(v).trim().replace(/R\$\s*/g, "").replace(/\s/g, "");
    if (!s) return null;
    if (s.indexOf(",") !== -1) s = s.replace(/\./g, "").replace(",", ".");
    var n = Number(s);
    return isFinite(n) ? n : null;
  }
  function brl(v) {
    return "R$ " + Number(v).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }
  function num(v, casas) {
    return Number(v).toFixed(casas == null ? 1 : casas).replace(".", ",");
  }
  function pct(v, casas) { return num(v, casas == null ? 1 : casas) + "%"; }

  function bigMac(valor) {
    if (!(valor > 0)) return null;
    return { quantidade: valor / BIG_MAC_BRL, preco: BIG_MAC_BRL };
  }

  function viagem(origem, destino, precoAqui, precoLa) {
    if (!origem || !destino || !(precoAqui > 0) || !(precoLa > 0)) return null;
    var diferenca = precoAqui - precoLa;
    var diferencaPct = diferenca / precoAqui * 100;
    var cestaDiferenca = destino.total - origem.total;
    var cestaPct = cestaDiferenca / origem.total * 100;
    var veredito;
    if (diferenca > 0.005) veredito = "Vale comprar na viagem";
    else if (diferenca < -0.005) veredito = "Não vale comprar na viagem";
    else veredito = "Mesmo preço aqui e lá";
    return {
      veredito: veredito, diferenca: diferenca, diferencaPct: diferencaPct,
      cestaDiferenca: cestaDiferenca, cestaPct: cestaPct
    };
  }

  function horasTrabalho(totalCesta, hora) {
    var h = hora || HORA_2026;
    if (!(totalCesta > 0) || !(h > 0)) return null;
    return totalCesta / h;
  }

  function precoPorUnidade(preco, quantidade, unidade) {
    if (!(preco > 0) || !(quantidade > 0)) return null;
    var base, rotulo;
    if (unidade === "g") { base = quantidade / 1000; rotulo = "kg"; }
    else if (unidade === "kg") { base = quantidade; rotulo = "kg"; }
    else if (unidade === "ml") { base = quantidade / 1000; rotulo = "L"; }
    else if (unidade === "l") { base = quantidade; rotulo = "L"; }
    else return null;
    return { porUnidade: preco / base, rotulo: rotulo, base: base };
  }

  function compararEmbalagens(a, b) {
    var pa = precoPorUnidade(a.preco, a.quantidade, a.unidade);
    var pb = precoPorUnidade(b.preco, b.quantidade, b.unidade);
    if (!pa || !pb) return null;
    if (pa.rotulo !== pb.rotulo) return { erro: "unidades diferentes" };
    var vencedor = 0;
    if (pa.porUnidade < pb.porUnidade - 0.0005) vencedor = 1;
    else if (pb.porUnidade < pa.porUnidade - 0.0005) vencedor = 2;
    var maior = Math.max(pa.porUnidade, pb.porUnidade);
    var menor = Math.min(pa.porUnidade, pb.porUnidade);
    return {
      um: pa, dois: pb, vencedor: vencedor,
      economiaPct: maior ? (maior - menor) / maior * 100 : 0
    };
  }

  function descontoReal(antigo, novo, frete, pixPct) {
    if (!(antigo > 0) || !(novo > 0)) return null;
    frete = frete > 0 ? frete : 0;
    pixPct = pixPct > 0 ? Math.min(pixPct, 100) : 0;
    var precoFinal = novo * (1 - pixPct / 100) + frete;
    return {
      precoFinal: precoFinal,
      descontoAnunciadoPct: (antigo - novo) / antigo * 100,
      descontoRealPct: (antigo - precoFinal) / antigo * 100,
      economia: antigo - precoFinal
    };
  }

  function linksBusca(produto) {
    var q = String(produto || "").trim();
    if (!q) return [];
    var enc = encodeURIComponent(q);
    var slug = encodeURIComponent(q.toLowerCase().replace(/\s+/g, "-"));
    return [
      { loja: "Mercado Livre", url: "https://lista.mercadolivre.com.br/" + slug },
      { loja: "Amazon Brasil", url: "https://www.amazon.com.br/s?k=" + enc },
      { loja: "Shopee", url: "https://shopee.com.br/search?keyword=" + enc },
      { loja: "Magalu", url: "https://www.magazineluiza.com.br/busca/" + enc + "/" },
      { loja: "Google Shopping", url: "https://www.google.com/search?tbm=shop&q=" + enc },
      { loja: "Buscapé", url: "https://www.buscape.com.br/search?q=" + enc }
    ];
  }

  function inflacaoBolso(antes, agora, meses) {
    if (!(antes > 0) || !(agora > 0) || !(meses > 0)) return null;
    var altaPct = (agora - antes) / antes * 100;
    var anualizadaPct = (Math.pow(agora / antes, 12 / meses) - 1) * 100;
    return { altaPct: altaPct, anualizadaPct: anualizadaPct, diferenca: agora - antes };
  }

  var api = {
    CITIES: CITIES, BIG_MAC_BRL: BIG_MAC_BRL, HORA_2026: HORA_2026,
    parseBRL: parseBRL, brl: brl, bigMac: bigMac, viagem: viagem,
    horasTrabalho: horasTrabalho, precoPorUnidade: precoPorUnidade,
    compararEmbalagens: compararEmbalagens, descontoReal: descontoReal,
    linksBusca: linksBusca, inflacaoBolso: inflacaoBolso
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.DP_CALC = api;
  if (typeof document === "undefined") return;

  function el(id) { return document.getElementById(id); }
  function show(id, html) {
    var box = el(id);
    if (!box) return;
    box.innerHTML = html;
    box.hidden = false;
  }
  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* Big Mac */
  var bigBtn = el("bigmac-btn");
  if (bigBtn) bigBtn.addEventListener("click", function () {
    var valor = parseBRL(el("bigmac-valor").value);
    var r = bigMac(valor);
    if (!r) return show("bigmac-result", "Informa um valor maior que zero, por exemplo 1621 ou 2500,00.");
    show("bigmac-result", "Com <strong>" + brl(valor) + "</strong> dá para comprar <strong>" +
      num(r.quantidade, 1) + " Big Macs</strong> de " + brl(r.preco) +
      ". Conta: " + brl(valor) + " dividido por " + brl(r.preco) +
      ". Preço do Brasil em julho de 2026, The Economist.");
  });

  /* Viagem */
  var origemSel = el("viagem-origem"), destinoSel = el("viagem-destino");
  if (origemSel && destinoSel) {
    var options = CITIES.map(function (c, i) {
      return '<option value="' + i + '">' + esc(c.city) + "/" + c.state + " (" + brl(c.total) + ")</option>";
    }).join("");
    origemSel.innerHTML = options;
    destinoSel.innerHTML = options;
    CITIES.forEach(function (c, i) {
      if (c.city === "Porto Alegre") origemSel.value = String(i);
      if (c.city === "São Paulo") destinoSel.value = String(i);
    });
    el("viagem-btn").addEventListener("click", function () {
      var origem = CITIES[Number(origemSel.value)];
      var destino = CITIES[Number(destinoSel.value)];
      var aqui = parseBRL(el("viagem-preco-aqui").value);
      var la = parseBRL(el("viagem-preco-la").value);
      var r = viagem(origem, destino, aqui, la);
      if (!r) return show("viagem-result", "Informa o preço do produto aqui e lá, os dois maiores que zero.");
      var produto = r.diferenca > 0.005
        ? "Lá sai <strong>" + brl(r.diferenca) + " mais barato</strong> (" + pct(r.diferencaPct) + " a menos que aqui)."
        : r.diferenca < -0.005
          ? "Lá sai <strong>" + brl(Math.abs(r.diferenca)) + " mais caro</strong> (" + pct(Math.abs(r.diferencaPct)) + " a mais que aqui)."
          : "O preço informado é o mesmo aqui e lá.";
      var cesta = "Contexto da cesta de novembro de 2026: " + esc(origem.city) + "/" + origem.state +
        " tem cesta de " + brl(origem.total) + " e " + esc(destino.city) + "/" + destino.state +
        ", de " + brl(destino.total) + ", diferença de " + brl(Math.abs(r.cestaDiferenca)) +
        " (" + pct(Math.abs(r.cestaPct)) + (r.cestaDiferenca >= 0 ? " a mais" : " a menos") +
        " no destino). As quantidades da cesta variam por região. Fonte: Dieese e Conab, novembro de 2026.";
      show("viagem-result", "<strong>" + r.veredito + ".</strong> " + produto + "<br>" + cesta);
    });
  }

  /* Preço por quilo ou litro */
  var quiloBtn = el("quilo-btn");
  if (quiloBtn) quiloBtn.addEventListener("click", function () {
    var r = compararEmbalagens(
      { preco: parseBRL(el("quilo-preco-1").value), quantidade: parseBRL(el("quilo-qtd-1").value), unidade: el("quilo-un-1").value },
      { preco: parseBRL(el("quilo-preco-2").value), quantidade: parseBRL(el("quilo-qtd-2").value), unidade: el("quilo-un-2").value }
    );
    if (!r) return show("quilo-result", "Confere preço e quantidade das duas embalagens, todos maiores que zero.");
    if (r.erro) return show("quilo-result", "Compara peso com peso ou volume com volume: gramas e quilos de um lado, mililitros e litros do outro.");
    var veredito = r.vencedor === 0
      ? "Empate no preço por " + r.um.rotulo + "."
      : "A embalagem " + r.vencedor + " sai mais barata por " + r.um.rotulo +
        ", com economia de " + pct(r.economiaPct) + " por " + r.um.rotulo + ".";
    show("quilo-result", "<strong>" + veredito + "</strong><br>Embalagem 1: " +
      brl(r.um.porUnidade) + " por " + r.um.rotulo + ". Embalagem 2: " +
      brl(r.dois.porUnidade) + " por " + r.dois.rotulo + ".");
  });

  /* Desconto de verdade */
  var descBtn = el("desc-btn");
  if (descBtn) descBtn.addEventListener("click", function () {
    var antigo = parseBRL(el("desc-antigo").value);
    var novo = parseBRL(el("desc-novo").value);
    var frete = parseBRL(el("desc-frete").value) || 0;
    var pix = parseBRL(el("desc-pix").value) || 0;
    var r = descontoReal(antigo, novo, frete, pix);
    if (!r) return show("desc-result", "Informa preço antigo e preço novo, os dois maiores que zero.");
    var texto = r.descontoRealPct > 0.05
      ? "Desconto de verdade de <strong>" + pct(r.descontoRealPct) + "</strong>, economia de " + brl(r.economia) + "."
      : r.descontoRealPct < -0.05
        ? "Não é desconto: com frete e Pix, o preço final fica <strong>" + pct(Math.abs(r.descontoRealPct)) + " acima</strong> do preço antigo."
        : "O preço final fica igual ao preço antigo. Desconto real de zero.";
    show("desc-result", texto + "<br>Preço final: <strong>" + brl(r.precoFinal) + "</strong>. " +
      "O anúncio mostra " + pct(r.descontoAnunciadoPct) + " de desconto, sem contar frete e Pix.");
  });

  /* Comparar online */
  var onlineBtn = el("online-btn");
  if (onlineBtn) onlineBtn.addEventListener("click", function () {
    var produto = el("online-produto").value.trim();
    var links = linksBusca(produto);
    var box = el("online-links");
    if (!links.length) {
      box.hidden = true;
      return show("online-result", "Digita o nome do produto para montar os links de busca.");
    }
    box.innerHTML = links.map(function (l) {
      return '<a href="' + esc(l.url) + '" target="_blank" rel="noopener">Buscar ' +
        esc(produto) + " no " + esc(l.loja) + "</a>";
    }).join("");
    box.hidden = false;
    show("online-result", "Links de busca montados para <strong>" + esc(produto) +
      "</strong>, sem link de afiliado. Confere preço, frete e prazo em cada loja.");
  });

  /* Inflação do teu bolso */
  var inflBtn = el("infl-btn");
  if (inflBtn) inflBtn.addEventListener("click", function () {
    var antes = parseBRL(el("infl-antes").value);
    var agora = parseBRL(el("infl-agora").value);
    var meses = parseBRL(el("infl-meses").value);
    var r = inflacaoBolso(antes, agora, meses);
    if (!r) return show("infl-result", "Informa quanto pagava, quanto paga agora e em quantos meses, todos maiores que zero.");
    var direcao = r.altaPct > 0.05 ? "subiu" : r.altaPct < -0.05 ? "caiu" : "ficou igual";
    show("infl-result", "O preço <strong>" + direcao + " " + pct(Math.abs(r.altaPct)) + "</strong> em " +
      num(meses, meses % 1 ? 1 : 0) + (meses === 1 ? " mês" : " meses") +
      ", de " + brl(antes) + " para " + brl(agora) + ".<br>Alta anualizada: <strong>" +
      pct(r.anualizadaPct) + " ao ano</strong>, se esse ritmo se mantivesse por 12 meses.");
  });
})();
