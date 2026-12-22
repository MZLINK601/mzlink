/* ============================================================
   MZLINK · Vender sem Stock / Painel do Afiliado
   ============================================================ */

(async function () {
  'use strict';

  var telaCarregando = document.getElementById("telaCarregando");
  var telaRegisto = document.getElementById("telaRegistoAfiliado");
  var telaPendente = document.getElementById("telaPendente");
  var telaPainel = document.getElementById("telaPainelAfiliado");

  var formRegisto = document.getElementById("formRegistoAfiliado");
  var msgRegisto = document.getElementById("msgRegistoAfiliado");
  var btnCriarAfiliado = document.getElementById("btnCriarAfiliado");
  var btnAtualizarEstado = document.getElementById("btnAtualizarEstadoAfi");
  var btnSair = document.getElementById("btnSairAfiliado");
  var btnWhatsPendente = document.getElementById("btnWhatsPendenteAfi");

  var listaProdutos = document.getElementById("listaProdutosAfiliado");
  var msgProdutos = document.getElementById("msgProdutosAfiliado");

  var usuario = null;
  var afiliado = null;

  var produtosCache = [];
  var filtrosAtivos = { busca: "", categoria: "", zona: "" };

  function mostrarTela(qual) {
    [telaCarregando, telaRegisto, telaPendente, telaPainel].forEach(function (el) {
      if (el) el.classList.add("bloco-oculto");
    });
    if (qual) qual.classList.remove("bloco-oculto");
  }

  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function normalizar(t) {
    return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function formatarMT(v) {
    return Math.round(Number(v) || 0).toLocaleString("pt-MZ") + " MT";
  }

  function cabecalhos(extra) {
    var h = { apikey: MZ.key, Authorization: "Bearer " + usuario._token };
    if (extra) { for (var k in extra) h[k] = extra[k]; }
    return h;
  }

  function avisoProdutos(texto, erro) {
    if (!msgProdutos) return;
    msgProdutos.textContent = texto || "";
    msgProdutos.className = "mz-msg " + (erro ? "erro" : "ok");
  }

  async function iniciar() {
    var sessao = await MZ.sessaoValida();
    if (!sessao || !sessao.access_token) {
      window.location.href = "login.html";
      return;
    }

    var rUser = await fetch(MZ.url + "/auth/v1/user", {
      headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token }
    });
    if (!rUser.ok) {
      window.location.href = "login.html";
      return;
    }

    usuario = await rUser.json();
    usuario._token = sessao.access_token;

    await carregarAfiliado();
  }

  async function carregarAfiliado() {
    var r = await fetch(
      MZ.url + "/rest/v1/afiliados?id=eq." + encodeURIComponent(usuario.id) + "&limit=1",
      { headers: cabecalhos() }
    );

    if (!r.ok) {
      mostrarTela(telaRegisto);
      return;
    }

    var lista = await r.json();
    afiliado = (lista && lista[0]) || null;

    if (!afiliado) {
      mostrarTela(telaRegisto);
      return;
    }

    if (afiliado.ativo !== true) {
      mostrarPendente();
      return;
    }

    await mostrarPainelAtivo();
  }

  function mostrarPendente() {
    document.getElementById("pendenteNomeAfiliado").textContent = afiliado.nome || "—";

    if (btnWhatsPendente) {
      var msg = "Olá Equipa MZLINK, criei a minha conta de afiliado (" +
        (afiliado.nome || "") + ") e gostaria de ativar.";
      btnWhatsPendente.href = "https://wa.me/258852337913?text=" + encodeURIComponent(msg);
    }

    mostrarTela(telaPendente);
  }

  formRegisto.addEventListener("submit", async function (e) {
    e.preventDefault();

    var nome = document.getElementById("regNomeAfiliado").value.trim();
    var telefone = document.getElementById("regTelefoneAfiliado").value.replace(/\s/g, "");

    if (!nome || !telefone) {
      msgRegisto.textContent = "Preenche o teu nome e o número de pagamento.";
      msgRegisto.className = "mz-msg erro";
      return;
    }

    btnCriarAfiliado.disabled = true;
    msgRegisto.textContent = "A criar a conta de afiliado...";
    msgRegisto.className = "mz-msg";

    try {
      var r = await fetch(MZ.url + "/rest/v1/afiliados", {
        method: "POST",
        headers: cabecalhos({ "Content-Type": "application/json", Prefer: "return=representation" }),
        body: JSON.stringify({
          id: usuario.id,
          nome: nome,
          email: usuario.email || null,
          telefone_pagamento: telefone,
          ativo: false
        })
      });

      if (!r.ok) {
        var erro = await r.json().catch(function () { return null; });
        throw new Error(erro && erro.message ? erro.message : "Não foi possível criar a conta.");
      }

      var criado = await r.json();
      afiliado = criado[0];
      mostrarPendente();
    } catch (err) {
      msgRegisto.textContent = err.message || "Erro ao criar conta.";
      msgRegisto.className = "mz-msg erro";
      btnCriarAfiliado.disabled = false;
    }
  });

  btnAtualizarEstado.addEventListener("click", async function () {
    btnAtualizarEstado.disabled = true;
    btnAtualizarEstado.textContent = "A verificar...";
    await carregarAfiliado();
    btnAtualizarEstado.disabled = false;
    btnAtualizarEstado.textContent = "Já fui ativado? Atualizar";
  });

  if (btnSair) {
    btnSair.addEventListener("click", function () {
      MZ.sair();
    });
  }

  async function mostrarPainelAtivo() {
    document.getElementById("painelNomeAfiliado").textContent = afiliado.nome || "—";
    document.getElementById("painelEmailAfiliado").textContent = usuario.email || "";
    document.getElementById("painelCodigoAfiliado").textContent = afiliado.codigo_afiliado || "AF-XXXXXX";

    injetarEstiloCatalogo();
    await carregarResumoFinanceiroAfiliado();
    await carregarProdutosAfiliado();
    ligarFiltrosCatalogo();
    mostrarTela(telaPainel);

    if ("Notification" in window && Notification.permission === "default") {
      try { Notification.requestPermission(); } catch (e) {}
    }
  }

  // ===== RESUMO FINANCEIRO + PARABENS + HISTORICO =====
  async function carregarResumoFinanceiroAfiliado() {
    var aguardar = 0;
    var disponivel = 0;
    var paga = 0;
    var lista = [];

    try {
      var r = await fetch(
        MZ.url + "/rest/v1/pedidos_revenda?afiliado_id=eq." + encodeURIComponent(usuario.id) +
        "&select=id,codigo_pedido,status,parte_afiliado,pago_afiliado_feito,confirmado_em,atualizado_em&order=atualizado_em.desc",
        { headers: cabecalhos() }
      );
      if (r.ok) lista = await r.json();
    } catch (e) {}

    lista.forEach(function (p) {
      var valor = Number(p.parte_afiliado || 0);
      if (p.pago_afiliado_feito === true) {
        paga += valor;
      } else if (p.status === "confirmado" || p.status === "pago") {
        disponivel += valor;
      } else if (["pago_retido", "em_preparacao", "em_entrega", "entregue"].indexOf(p.status) !== -1) {
        aguardar += valor;
      }
    });

    document.getElementById("afiAguardar").textContent = formatarMT(aguardar);
    document.getElementById("afiDisponivel").textContent = formatarMT(disponivel);
    document.getElementById("afiPaga").textContent = formatarMT(paga);

    renderizarNotificacoesEHistorico(lista);
    verificarNotificacoesBrowser(lista);
  }

  function injetarEstiloNotificacoesAfiliado() {
    if (document.getElementById("mz-afi-notif-style")) return;
    var st = document.createElement("style");
    st.id = "mz-afi-notif-style";
    st.innerHTML = `
      .afi-parabens { background: linear-gradient(160deg, #1b2028 0%, #111419 100%); border: 1px solid rgba(212, 175, 55, 0.55); border-radius: 16px; padding: 16px 18px; margin-bottom: 16px; color: #f1f5f9; box-shadow: 0 12px 28px rgba(0,0,0,0.35); }
      .afi-parabens h3 { margin: 0 0 4px; font-family: 'Playfair Display', serif; font-size: 1.15rem; color: #f3dc8a; }
      .afi-parabens p { margin: 0 0 10px; font-size: 0.86rem; line-height: 1.45; color: #e2e8f0; }
      .afi-parabens-acoes { display: flex; gap: 8px; flex-wrap: wrap; }
      .afi-parabens button { padding: 9px 12px; border-radius: 9px; border: none; font-family: inherit; font-size: 0.78rem; font-weight: 800; cursor: pointer; }
      .btn-fechar-notif { background: transparent; border: 1px solid rgba(255,255,255,0.18); color: #cbd5e1; }
      .btn-ver-comissoes { background: linear-gradient(135deg, #f3dc8a, #d4af37); color: #0b0d10; }
      .afi-historico-item { background: var(--surface-card); border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 0.82rem; }
      .afi-historico-item .cod { font-weight: 800; }
      .afi-historico-item .meta { font-size: 0.72rem; color: var(--text-muted); }
      .afi-historico-item .val { font-weight: 900; color: var(--green); white-space: nowrap; }
      .afi-hist-badge { font-size: 0.62rem; font-weight: 900; padding: 2px 8px; border-radius: 999px; text-transform: uppercase; display: inline-block; margin-top: 2px; }
      .afi-hist-aguardar { background: rgba(217,119,6,0.18); color: #b45309; }
      .afi-hist-disponivel { background: rgba(22,163,74,0.18); color: var(--green); }
      .afi-hist-paga { background: rgba(30,64,175,0.16); color: var(--blue); }
    `;
    document.head.appendChild(st);
  }

  function renderizarNotificacoesEHistorico(lista) {
    injetarEstiloNotificacoesAfiliado();
    var painel = document.getElementById("telaPainelAfiliado");
    if (!painel) return;

    var antigoNotif = document.getElementById("afiNotificacoesBox");
    if (antigoNotif) antigoNotif.remove();
    var antigoHist = document.getElementById("afiHistoricoComissoes");
    if (antigoHist) antigoHist.remove();

    var vistos = [];
    try { vistos = JSON.parse(localStorage.getItem("mzlink_afi_notif_vistos") || "[]"); } catch (e) {}

    var paraParabens = lista.filter(function (p) {
      var concluido = (p.status === "confirmado" || p.status === "pago" || p.pago_afiliado_feito === true);
      return concluido && Number(p.parte_afiliado || 0) > 0 && vistos.indexOf(String(p.id)) === -1;
    });

    if (paraParabens.length > 0) {
      var box = document.createElement("div");
      box.id = "afiNotificacoesBox";
      box.className = "afi-parabens";
      var p0 = paraParabens[0];
      var extra = paraParabens.length > 1 ? " Tens mais " + (paraParabens.length - 1) + " pedido(s) concluido(s) na lista abaixo." : "";

      box.innerHTML =
        '<h3>Pedido concluido</h3>' +
        '<p>Parabens! A sua comissao de <strong>' + formatarMT(p0.parte_afiliado) +
        '</strong> (pedido <strong>' + esc(p0.codigo_pedido || ("#" + p0.id)) +
        '</strong>) ja esta disponivel na sua conta. Continue vendendo!' + extra + '</p>' +
        '<div class="afi-parabens-acoes">' +
          '<button type="button" class="btn-ver-comissoes" id="btnOkParabens">Ver comissoes</button>' +
          '<button type="button" class="btn-fechar-notif" id="btnFecharParabens">Fechar</button>' +
        '</div>';

      painel.insertBefore(box, painel.firstChild);

      function marcarVistos() {
        paraParabens.forEach(function (x) { vistos.push(String(x.id)); });
        try { localStorage.setItem("mzlink_afi_notif_vistos", JSON.stringify(vistos.slice(-50))); } catch (e) {}
      }
      document.getElementById("btnFecharParabens").onclick = function () { marcarVistos(); box.remove(); };
      document.getElementById("btnOkParabens").onclick = function () {
        marcarVistos(); box.remove();
        var hist = document.getElementById("afiHistoricoComissoes");
        if (hist) hist.scrollIntoView({ behavior: "smooth" });
      };
    }

    if (lista.length > 0) {
      var card = document.createElement("div");
      card.id = "afiHistoricoComissoes";
      card.className = "mz-card";
      card.innerHTML = '<h2>Historico de comissoes</h2><p class="sub">Cada pedido com a tua comissao e o estado atual.</p>';

      lista.forEach(function (p) {
        var valor = Number(p.parte_afiliado || 0);
        if (valor <= 0) return;
        var estadoTxt = "A aguardar entrega";
        var estadoCls = "afi-hist-aguardar";
        if (p.pago_afiliado_feito === true) { estadoTxt = "Paga"; estadoCls = "afi-hist-paga"; }
        else if (p.status === "confirmado" || p.status === "pago") { estadoTxt = "Disponivel"; estadoCls = "afi-hist-disponivel"; }

        var item = document.createElement("div");
        item.className = "afi-historico-item";
        item.innerHTML =
          '<div>' +
            '<div class="cod">' + esc(p.codigo_pedido || ("#" + p.id)) + '</div>' +
            '<div class="meta">Estado: ' + esc(p.status) + '</div>' +
            '<span class="afi-hist-badge ' + estadoCls + '">' + estadoTxt + '</span>' +
          '</div>' +
          '<div class="val">' + formatarMT(valor) + '</div>';
        card.appendChild(item);
      });

      var resumo = document.getElementById("afiAguardar");
      var alvo = resumo && resumo.closest(".mz-card");
      if (alvo && alvo.parentNode) {
        alvo.parentNode.insertBefore(card, alvo.nextSibling);
      } else {
        painel.appendChild(card);
      }
    }
  }

  function verificarNotificacoesBrowser(lista) {
    if (!("Notification" in window)) return;
    if (Notification.permission !== "granted") return;
    var vistos = [];
    try { vistos = JSON.parse(localStorage.getItem("mzlink_afi_notif_browser") || "[]"); } catch (e) {}
    lista.forEach(function (p) {
      var concluido = (p.status === "confirmado" || p.pago_afiliado_feito === true);
      if (!concluido || Number(p.parte_afiliado || 0) <= 0) return;
      if (vistos.indexOf(String(p.id)) !== -1) return;
      try {
        new Notification("Pedido concluido — MZLINK", {
          body: "Parabens! A sua comissao de " + formatarMT(p.parte_afiliado) + " ja esta disponivel na sua conta."
        });
      } catch (e) {}
      vistos.push(String(p.id));
    });
    try { localStorage.setItem("mzlink_afi_notif_browser", JSON.stringify(vistos.slice(-50))); } catch (e) {}
  }

  function injetarEstiloCatalogo() {
    if (document.getElementById("mz-cat-style")) return;
    var st = document.createElement("style");
    st.id = "mz-cat-style";
    st.innerHTML = `
      .cat-filtros { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 14px; }
      .cat-busca { grid-column: 1 / -1; width: 100%; padding: 11px 12px; border: 1.5px solid var(--border); border-radius: 10px; background: var(--bg); color: var(--text); font-family: inherit; font-size: 0.9rem; outline: none; }
      .cat-busca:focus { border-color: var(--gold); }
      .cat-select { width: 100%; padding: 10px 10px; border: 1.5px solid var(--border); border-radius: 10px; background: var(--bg); color: var(--text); font-family: inherit; font-size: 0.82rem; outline: none; }
      .cat-select:focus { border-color: var(--gold); }
      .cat-card { background: var(--surface-card); border: 1px solid var(--border); border-radius: 16px; overflow: hidden; margin-bottom: 14px; }
      .cat-foto-wrap { position: relative; width: 100%; aspect-ratio: 4 / 3; background: var(--surface); overflow: hidden; }
      .cat-foto-wrap img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .cat-foto-wrap .cat-sem-foto { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; color: var(--text-muted); font-size: 0.8rem; }
      .cat-selo { position: absolute; top: 10px; left: 10px; background: linear-gradient(135deg, #f3dc8a, #d4af37); color: #0b0d10; font-size: 0.66rem; font-weight: 900; padding: 4px 10px; border-radius: 999px; letter-spacing: 0.04em; text-transform: uppercase; }
      .cat-stock-selo { position: absolute; bottom: 10px; right: 10px; background: rgba(0,0,0,0.75); color: #fff; font-size: 0.68rem; font-weight: 700; padding: 4px 10px; border-radius: 999px; }
      .cat-corpo { padding: 14px 14px 16px; }
      .cat-topo { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 6px; }
      .cat-nome { margin: 0; font-family: 'Inter', sans-serif; font-size: 1.02rem; font-weight: 800; color: var(--text); line-height: 1.25; }
      .cat-categoria-pill { font-size: 0.66rem; font-weight: 800; padding: 3px 9px; border-radius: 999px; background: var(--surface); border: 1px solid var(--border); color: var(--text-muted); white-space: nowrap; flex-shrink: 0; }
      .cat-zona-linha { display: flex; align-items: center; gap: 6px; font-size: 0.76rem; color: var(--text-muted); margin: 0 0 10px; }
      .cat-zona-linha svg { width: 14px; height: 14px; stroke: currentColor; flex-shrink: 0; }
      .cat-precos { background: var(--surface); border: 1px dashed var(--border); border-radius: 12px; padding: 10px 12px; margin-bottom: 12px; }
      .cat-preco-linha { display: flex; justify-content: space-between; align-items: center; font-size: 0.82rem; margin-bottom: 4px; }
      .cat-preco-linha:last-child { margin-bottom: 0; }
      .cat-preco-linha .lbl { color: var(--text-muted); }
      .cat-preco-linha .val-cliente { font-weight: 800; color: var(--text); font-size: 0.95rem; }
      .cat-preco-linha .val-ganho { font-weight: 900; color: var(--green); font-size: 0.95rem; }
      .cat-btn-partilhar { width: 100%; padding: 12px; border: none; border-radius: 10px; background: linear-gradient(135deg, #f3dc8a, #d4af37); color: #0b0d10; font-family: inherit; font-size: 0.86rem; font-weight: 800; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 7px; }
      .cat-btn-partilhar:disabled { opacity: 0.5; cursor: not-allowed; }
      .cat-btn-partilhar svg { width: 16px; height: 16px; stroke: currentColor; }
    `;
    document.head.appendChild(st);
  }

  function preencherCategorias() {
    var sel = document.getElementById("catCategoria");
    if (!sel) return;
    var cats = [];
    produtosCache.forEach(function (item) {
      if (item.categoria && cats.indexOf(item.categoria) === -1) cats.push(item.categoria);
    });
    cats.sort();
    sel.innerHTML = '<option value="">Todas as categorias</option>';
    cats.forEach(function (c) {
      var opt = document.createElement("option");
      opt.value = c;
      opt.textContent = c;
      sel.appendChild(opt);
    });
  }

  function aplicarFiltros() {
    var t = normalizar(filtrosAtivos.busca);
    var cat = filtrosAtivos.categoria;
    var zona = filtrosAtivos.zona;

    return produtosCache.filter(function (item) {
      if (cat && item.categoria !== cat) return false;
      if (zona && item.zona !== zona) return false;
      if (t) {
        var nomeNorm = normalizar(item.nome);
        var fornNorm = normalizar(item.fornecedor_nome);
        if (nomeNorm.indexOf(t) === -1 && fornNorm.indexOf(t) === -1) return false;
      }
      return true;
    });
  }

  function renderizarProdutosAfiliado() {
    var itens = aplicarFiltros();

    if (!itens.length) {
      if (produtosCache.length === 0) {
        listaProdutos.innerHTML = '<p class="sub">Ainda não há produtos aprovados com stock disponível para revenda.</p>';
      } else {
        listaProdutos.innerHTML = '<p class="sub">Nenhum produto encontrado com esses filtros.</p>';
      }
      return;
    }

    listaProdutos.innerHTML = "";

    itens.forEach(function (item) {
      var div = document.createElement("div");
      div.className = "cat-card";

      var temFoto = item.fotos && item.fotos.length > 0;
      var fotoHtml = temFoto
        ? '<img src="' + esc(item.fotos[0]) + '" alt="">'
        : '<div class="cat-sem-foto">Sem foto</div>';

      var seloHtml = Number(item.quantidade) === 1
        ? '<span class="cat-selo">Ultima unidade</span>'
        : "";

            var stockHtml = '<span class="cat-stock-selo">' + Number(item.quantidade) + ' em stock</span>';

      div.innerHTML =
        '<div class="cat-foto-wrap">' + fotoHtml + seloHtml + stockHtml + '</div>' +
        '<div class="cat-corpo">' +
          '<div class="cat-topo">' +
            '<h4 class="cat-nome">' + esc(item.nome) + '</h4>' +
            '<span class="cat-categoria-pill">' + esc(item.categoria) + '</span>' +
          '</div>' +
          '<p class="cat-zona-linha">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>' +
            esc(item.fornecedor_nome) + ' · ' + esc(item.zona) +
          '</p>' +
          '<div class="cat-precos">' +
            '<div class="cat-preco-linha">' +
              '<span class="lbl">Preco ao cliente</span>' +
              '<span class="val-cliente">' + formatarMT(item.preco_publico_final) + '</span>' +
            '</div>' +
            '<div class="cat-preco-linha">' +
              '<span class="lbl">Ganhas por venda confirmada</span>' +
              '<span class="val-ganho">' + formatarMT(item.comissao_afiliado) + '</span>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="cat-btn-partilhar" data-partilhar="' + item.id + '">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>' +
            'Partilhar link (7 dias)' +
          '</button>' +
        '</div>';

      listaProdutos.appendChild(div);
    });

    listaProdutos.querySelectorAll("[data-partilhar]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        gerarLinkEPartilhar(btn.getAttribute("data-partilhar"), btn);
      });
    });
  }

  function ligarFiltrosCatalogo() {
    var busca = document.getElementById("catBusca");
    var cat = document.getElementById("catCategoria");
    var zona = document.getElementById("catZona");

    if (busca && !busca.dataset.ligado) {
      busca.dataset.ligado = "1";
      busca.addEventListener("input", function () {
        filtrosAtivos.busca = this.value || "";
        renderizarProdutosAfiliado();
      });
    }
    if (cat && !cat.dataset.ligado) {
      cat.dataset.ligado = "1";
      cat.addEventListener("change", function () {
        filtrosAtivos.categoria = this.value || "";
        renderizarProdutosAfiliado();
      });
    }
    if (zona && !zona.dataset.ligado) {
      zona.dataset.ligado = "1";
      zona.addEventListener("change", function () {
        filtrosAtivos.zona = this.value || "";
        renderizarProdutosAfiliado();
      });
    }
  }

  async function carregarProdutosAfiliado() {
    injetarEstiloCatalogo();
    listaProdutos.innerHTML = '<p class="sub">A carregar produtos...</p>';
    avisoProdutos("", false);

    try {
      var r = await fetch(MZ.url + "/rest/v1/rpc/listar_produtos_para_afiliado", {
        method: "POST",
        headers: cabecalhos({ "Content-Type": "application/json" }),
        body: "{}"
      });

      if (!r.ok) {
        var erro = await r.json().catch(function () { return null; });
        throw new Error(erro && erro.message ? erro.message : "Erro ao carregar os produtos.");
      }

      produtosCache = (await r.json()) || [];
      preencherCategorias();
      renderizarProdutosAfiliado();
    } catch (err) {
      console.error(err);
      listaProdutos.innerHTML = '<p class="sub" style="color:var(--red);">Não foi possível carregar os produtos agora.</p>';
      avisoProdutos(err.message || "Erro ao carregar produtos.", true);
    }
  }

  async function gerarLinkEPartilhar(produtoId, btn) {
    var item = produtosCache.find(function (x) { return String(x.id) === String(produtoId); }) || null;

    btn.disabled = true;
    var textoOriginal = btn.innerHTML;
    btn.innerHTML = "A gerar link...";
    avisoProdutos("", false);

    try {
      var rLink = await fetch(MZ.url + "/rest/v1/links_afiliado", {
        method: "POST",
        headers: cabecalhos({ "Content-Type": "application/json", "Prefer": "return=representation" }),
        body: JSON.stringify({ afiliado_id: usuario.id, produto_id: Number(produtoId), ativo: true })
      });

      if (!rLink.ok) {
        var erroLink = await rLink.json().catch(function () { return null; });
        throw new Error(erroLink && erroLink.message ? erroLink.message : "Não foi possível gerar o link.");
      }

      var criado = await rLink.json();
      var codigo = criado[0] && criado[0].codigo_link ? criado[0].codigo_link : null;
      if (!codigo) throw new Error("Código de link não devolvido.");

      var urlFinal = "https://mzlink.co.mz/?ref=" + encodeURIComponent(codigo) + "&produto=" + encodeURIComponent(produtoId);

      try {
        if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(urlFinal);
      } catch (e) {}

      var nomeProduto = item ? item.nome : "produto MZLINK";
      var precoTxt = item ? (" - " + formatarMT(item.preco_publico_final)) : "";
      var mensagem = "Olha este produto no MZLINK: " + nomeProduto + precoTxt +
        ". Compra segura com Pagamento Protegido aqui: " + urlFinal + " (link válido por 7 dias).";

      btn.innerHTML = "Link gerado";
      avisoProdutos("Link de 7 dias gerado e copiado. A abrir o WhatsApp...", false);

      setTimeout(function () {
        window.open("https://wa.me/?text=" + encodeURIComponent(mensagem), "_blank", "noopener");
        btn.disabled = false;
        btn.innerHTML = textoOriginal;
      }, 800);

    } catch (err) {
      console.error(err);
      avisoProdutos(err.message || "Erro ao gerar link.", true);
      btn.disabled = false;
      btn.innerHTML = textoOriginal;
    }
  }

  try {
    await iniciar();
  } catch (e) {
    console.error(e);
    window.location.href = "login.html";
  }

})();
