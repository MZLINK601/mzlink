/* ============================================================
   MZLINK · Painel do Afiliado (margem escolhida + link 7 dias)
   ============================================================ */

(async function () {
  'use strict';

  var telaCarregando = document.getElementById("telaCarregando");
  var telaRegisto = document.getElementById("telaRegistoAfiliado");
  var telaPendente = document.getElementById("telaPendente");
  var telaPainel = document.getElementById("telaPainelAfiliado");
  var formRegisto = document.getElementById("formRegistoAfiliado");
  var msgRegisto = document.getElementById("msgRegistoAfiliado");
  var btnCriar = document.getElementById("btnCriarAfiliado");
  var btnAtualizar = document.getElementById("btnAtualizarEstadoAfi");
  var btnSair = document.getElementById("btnSairAfiliado");
  var btnWhatsPendente = document.getElementById("btnWhatsPendenteAfi");
  var listaProdutos = document.getElementById("listaProdutosAfiliado");
  var msgProdutos = document.getElementById("msgProdutosAfiliado");

  var usuario = null;
  var afiliado = null;
  var produtosCache = [];
  var filtros = { busca: "", categoria: "", zona: "" };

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

  function norm(t) {
    return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function mt(v) {
    return Math.round(Number(v) || 0).toLocaleString("pt-MZ") + " MT";
  }

  function cab(extra) {
    var h = { apikey: MZ.key, Authorization: "Bearer " + usuario._token };
    if (extra) for (var k in extra) h[k] = extra[k];
    return h;
  }

  function avisoProd(texto, erro) {
    if (!msgProdutos) return;
    msgProdutos.textContent = texto || "";
    msgProdutos.className = "mz-msg " + (erro ? "erro" : "ok");
  }

  function injetarEstilos() {
    if (document.getElementById("mz-afi-style")) return;
    var st = document.createElement("style");
    st.id = "mz-afi-style";
    st.innerHTML = `
      .afi-parabens{background:linear-gradient(160deg,#1b2028,#111419);border:1px solid rgba(212,175,55,.55);border-radius:16px;padding:16px 18px;margin-bottom:16px;color:#f1f5f9}
      .afi-parabens h3{margin:0 0 4px;font-family:'Playfair Display',serif;font-size:1.15rem;color:#f3dc8a}
      .afi-parabens p{margin:0 0 10px;font-size:.86rem;line-height:1.45;color:#e2e8f0}
      .afi-parabens-acoes{display:flex;gap:8px;flex-wrap:wrap}
      .afi-parabens button{padding:9px 12px;border-radius:9px;border:none;font-family:inherit;font-size:.78rem;font-weight:800;cursor:pointer}
      .btn-fechar-notif{background:transparent;border:1px solid rgba(255,255,255,.18);color:#cbd5e1}
      .btn-ver-comissoes{background:linear-gradient(135deg,#f3dc8a,#d4af37);color:#0b0d10}
      .afi-historico-item{background:var(--surface-card);border:1px solid var(--border);border-radius:12px;padding:10px 12px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:.82rem}
      .afi-historico-item .cod{font-weight:800}
      .afi-historico-item .meta{font-size:.72rem;color:var(--text-muted)}
      .afi-historico-item .val{font-weight:900;color:var(--green);white-space:nowrap}
      .afi-hist-badge{font-size:.62rem;font-weight:900;padding:2px 8px;border-radius:999px;text-transform:uppercase;display:inline-block;margin-top:2px}
      .afi-hist-aguardar{background:rgba(217,119,6,.18);color:#b45309}
      .afi-hist-disponivel{background:rgba(22,163,74,.18);color:var(--green)}
      .afi-hist-paga{background:rgba(30,64,175,.16);color:var(--blue)}
      .cat-card{background:var(--surface-card);border:1px solid var(--border);border-radius:16px;overflow:hidden;margin-bottom:14px}
      .cat-foto-wrap{position:relative;width:100%;aspect-ratio:4/3;background:var(--surface);overflow:hidden}
      .cat-foto-wrap img{width:100%;height:100%;object-fit:cover;display:block}
      .cat-sem-foto{width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:var(--text-muted);font-size:.8rem}
      .cat-selo{position:absolute;top:10px;left:10px;background:linear-gradient(135deg,#f3dc8a,#d4af37);color:#0b0d10;font-size:.66rem;font-weight:900;padding:4px 10px;border-radius:999px;text-transform:uppercase}
      .cat-stock-selo{position:absolute;bottom:10px;right:10px;background:rgba(0,0,0,.75);color:#fff;font-size:.68rem;font-weight:700;padding:4px 10px;border-radius:999px}
      .cat-corpo{padding:14px}
      .cat-topo{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px}
      .cat-nome{margin:0;font-family:'Inter',sans-serif;font-size:1.02rem;font-weight:800;color:var(--text);line-height:1.25}
      .cat-categoria-pill{font-size:.66rem;font-weight:800;padding:3px 9px;border-radius:999px;background:var(--surface);border:1px solid var(--border);color:var(--text-muted);white-space:nowrap}
      .cat-zona-linha{display:flex;align-items:center;gap:6px;font-size:.76rem;color:var(--text-muted);margin:0 0 10px}
      .cat-zona-linha svg{width:14px;height:14px;stroke:currentColor;flex-shrink:0}
      .cat-precos{background:var(--surface);border:1px dashed var(--border);border-radius:12px;padding:10px 12px;margin-bottom:12px}
      .cat-preco-linha{display:flex;justify-content:space-between;align-items:center;font-size:.82rem;margin-bottom:4px}
      .cat-preco-linha:last-child{margin-bottom:0}
      .cat-preco-linha .lbl{color:var(--text-muted)}
      .cat-preco-linha .val-cliente{font-weight:800;color:var(--text);font-size:.95rem}
      .cat-preco-linha .val-ganho{font-weight:900;color:var(--green);font-size:.95rem}
      .cat-margem-wrap{display:flex;align-items:center;gap:8px;margin-bottom:12px}
      .cat-margem-wrap label{font-size:.76rem;font-weight:800;color:var(--text-muted);white-space:nowrap}
      .cat-margem-wrap input{flex:1;padding:10px 12px;border:1.5px solid var(--border);border-radius:10px;background:var(--bg);color:var(--text);font-family:inherit;font-size:.9rem;text-align:center}
      .cat-btn-partilhar{width:100%;padding:12px;border:none;border-radius:10px;background:linear-gradient(135deg,#f3dc8a,#d4af37);color:#0b0d10;font-family:inherit;font-size:.86rem;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:7px}
      .cat-btn-partilhar:disabled{opacity:.5}
      .cat-btn-partilhar svg{width:16px;height:16px;stroke:currentColor}
    `;
    document.head.appendChild(st);
  }

  async function iniciar() {
    injetarEstilos();
    var sessao = await MZ.sessaoValida();
    if (!sessao || !sessao.access_token) { window.location.href = "login.html"; return; }
    var rUser = await fetch(MZ.url + "/auth/v1/user", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
    if (!rUser.ok) { window.location.href = "login.html"; return; }
    usuario = await rUser.json();
    usuario._token = sessao.access_token;
    await carregarAfiliado();
  }

  async function carregarAfiliado() {
    var r = await fetch(MZ.url + "/rest/v1/afiliados?id=eq." + encodeURIComponent(usuario.id) + "&limit=1", { headers: cab() });
    if (!r.ok) { mostrarTela(telaRegisto); return; }
    var lista = await r.json();
    afiliado = (lista && lista[0]) || null;
    if (!afiliado) { mostrarTela(telaRegisto); return; }
    if (afiliado.ativo !== true) { mostrarPendente(); return; }
    await mostrarPainel();
  }

  function mostrarPendente() {
    document.getElementById("pendenteNomeAfiliado").textContent = afiliado.nome || "—";
    if (btnWhatsPendente) {
      var msg = "Olá Equipa MZLINK, criei a minha conta de afiliado (" + (afiliado.nome || "") + ") e gostaria de ativar.";
      btnWhatsPendente.href = "https://wa.me/258852337913?text=" + encodeURIComponent(msg);
    }
    mostrarTela(telaPendente);
  }

  if (formRegisto) {
    formRegisto.addEventListener("submit", async function (e) {
      e.preventDefault();
      var nome = document.getElementById("regNomeAfiliado").value.trim();
      var tel = document.getElementById("regTelefoneAfiliado").value.replace(/\s/g, "");
      if (!nome || !tel) { msgRegisto.textContent = "Preenche o nome e o número de pagamento."; msgRegisto.className = "mz-msg erro"; return; }
      btnCriar.disabled = true; msgRegisto.textContent = "A criar conta..."; msgRegisto.className = "mz-msg";
      try {
        var r = await fetch(MZ.url + "/rest/v1/afiliados", {
          method: "POST", headers: cab({ "Content-Type": "application/json", Prefer: "return=representation" }),
          body: JSON.stringify({ id: usuario.id, nome: nome, email: usuario.email || null, telefone_pagamento: tel, ativo: false })
        });
        if (!r.ok) { var erro = await r.json().catch(function () { return null; }); throw new Error(erro && erro.message ? erro.message : "Erro ao criar conta."); }
        var criado = await r.json(); afiliado = criado[0]; mostrarPendente();
      } catch (err) { msgRegisto.textContent = err.message || "Erro ao criar conta."; msgRegisto.className = "mz-msg erro"; btnCriar.disabled = false; }
    });
  }

  if (btnAtualizar) {
    btnAtualizar.addEventListener("click", async function () {
      btnAtualizar.disabled = true; btnAtualizar.textContent = "A verificar...";
      await carregarAfiliado();
      btnAtualizar.disabled = false; btnAtualizar.textContent = "Já fui ativado? Atualizar";
    });
  }
  if (btnSair) btnSair.addEventListener("click", function () { MZ.sair(); });

  async function mostrarPainel() {
    document.getElementById("painelNomeAfiliado").textContent = afiliado.nome || "—";
    document.getElementById("painelEmailAfiliado").textContent = usuario.email || "";
    document.getElementById("painelCodigoAfiliado").textContent = afiliado.codigo_afiliado || "AF-XXXXXX";
    await carregarResumo();
    await carregarProdutos();
    ligarFiltros();
    mostrarTela(telaPainel);
  }

     async function carregarResumo() {
    var aguardar = 0, disponivel = 0, paga = 0, lista = [];
    try {
      var r = await fetch(MZ.url + "/rest/v1/pedidos_revenda?afiliado_id=eq." + encodeURIComponent(usuario.id) + "&select=id,codigo_pedido,status,parte_afiliado,pago_afiliado_feito,atualizado_em&order=atualizado_em.desc", { headers: cab() });
      if (r.ok) lista = await r.json();
    } catch (e) {}
    lista.forEach(function (p) {
      var v = Number(p.parte_afiliado || 0);
      if (p.pago_afiliado_feito === true) paga += v;
      else if (p.status === "confirmado" || p.status === "pago") disponivel += v;
      else if (["pago_retido","em_preparacao","em_entrega","entregue"].indexOf(p.status) !== -1) aguardar += v;
    });
    document.getElementById("afiAguardar").textContent = mt(aguardar);
    document.getElementById("afiDisponivel").textContent = mt(disponivel);
    document.getElementById("afiPaga").textContent = mt(paga);
    renderizarNotifEHist(lista);
  }

  function renderizarNotifEHist(lista) {
    var painel = document.getElementById("telaPainelAfiliado");
    if (!painel) return;
    var oldN = document.getElementById("afiNotificacoesBox"); if (oldN) oldN.remove();
    var oldH = document.getElementById("afiHistoricoComissoes"); if (oldH) oldH.remove();

    var vistos = [];
    try { vistos = JSON.parse(localStorage.getItem("mzlink_afi_notif_vistos") || "[]"); } catch (e) {}

    var para = lista.filter(function (p) {
      var ok = (p.status === "confirmado" || p.status === "pago" || p.pago_afiliado_feito === true);
      return ok && Number(p.parte_afiliado || 0) > 0 && vistos.indexOf(String(p.id)) === -1;
    });

    if (para.length > 0) {
      var box = document.createElement("div");
      box.id = "afiNotificacoesBox"; box.className = "afi-parabens";
      var p0 = para[0];
      var extra = para.length > 1 ? " Tens mais " + (para.length - 1) + " pedido(s) concluido(s) abaixo." : "";
      box.innerHTML =
        '<h3>Pedido concluido</h3>' +
        '<p>Parabens! A sua comissao de <strong>' + mt(p0.parte_afiliado) + '</strong> (pedido <strong>' + esc(p0.codigo_pedido || ("#" + p0.id)) + '</strong>) ja esta disponivel na sua conta. Continue vendendo!' + extra + '</p>' +
        '<div class="afi-parabens-acoes">' +
          '<button type="button" class="btn-ver-comissoes" id="btnOkParabens">Ver comissoes</button>' +
          '<button type="button" class="btn-fechar-notif" id="btnFecharParabens">Fechar</button>' +
        '</div>';
      painel.insertBefore(box, painel.firstChild);
      function marcar() {
        para.forEach(function (x) { vistos.push(String(x.id)); });
        try { localStorage.setItem("mzlink_afi_notif_vistos", JSON.stringify(vistos.slice(-50))); } catch (e) {}
      }
      document.getElementById("btnFecharParabens").onclick = function () { marcar(); box.remove(); };
      document.getElementById("btnOkParabens").onclick = function () {
        marcar(); box.remove();
        var h = document.getElementById("afiHistoricoComissoes");
        if (h) h.scrollIntoView({ behavior: "smooth" });
      };
    }

    if (lista.length > 0) {
      var card = document.createElement("div");
      card.id = "afiHistoricoComissoes"; card.className = "mz-card";
      card.innerHTML = '<h2>Historico de comissoes</h2><p class="sub">Cada pedido com a tua comissao e o estado atual.</p>';
      lista.forEach(function (p) {
        var v = Number(p.parte_afiliado || 0);
        if (v <= 0) return;
        var txt = "A aguardar entrega", cls = "afi-hist-aguardar";
        if (p.pago_afiliado_feito === true) { txt = "Paga"; cls = "afi-hist-paga"; }
        else if (p.status === "confirmado" || p.status === "pago") { txt = "Disponivel"; cls = "afi-hist-disponivel"; }
        var item = document.createElement("div");
        item.className = "afi-historico-item";
        item.innerHTML =
          '<div><div class="cod">' + esc(p.codigo_pedido || ("#" + p.id)) + '</div>' +
          '<div class="meta">Estado: ' + esc(p.status) + '</div>' +
          '<span class="afi-hist-badge ' + cls + '">' + txt + '</span></div>' +
          '<div class="val">' + mt(v) + '</div>';
        card.appendChild(item);
      });
      var alvo = document.getElementById("afiAguardar");
      var cardPai = alvo && alvo.closest(".mz-card");
      if (cardPai && cardPai.parentNode) cardPai.parentNode.insertBefore(card, cardPai.nextSibling);
      else painel.appendChild(card);
    }
  }

  async function carregarProdutos() {
    listaProdutos.innerHTML = '<p class="sub">A carregar produtos...</p>';
    avisoProd("", false);
    try {
      var r = await fetch(MZ.url + "/rest/v1/rpc/listar_produtos_para_afiliado", {
        method: "POST", headers: cab({ "Content-Type": "application/json" }), body: "{}"
      });
      if (!r.ok) {
        var erro = await r.json().catch(function () { return null; });
        throw new Error(erro && erro.message ? erro.message : "Erro ao carregar produtos.");
      }
      produtosCache = (await r.json()) || [];
      preencherCategorias();
      renderizarProdutos();
    } catch (err) {
      listaProdutos.innerHTML = '<p class="sub" style="color:var(--red);">Não foi possível carregar os produtos.</p>';
      avisoProd(err.message || "Erro ao carregar produtos.", true);
    }
  }

  function preencherCategorias() {
    var sel = document.getElementById("catCategoria");
    if (!sel) return;
    var cats = [];
    produtosCache.forEach(function (i) { if (i.categoria && cats.indexOf(i.categoria) === -1) cats.push(i.categoria); });
    cats.sort();
    sel.innerHTML = '<option value="">Todas as categorias</option>';
    cats.forEach(function (c) {
      var o = document.createElement("option"); o.value = c; o.textContent = c; sel.appendChild(o);
    });
  }

  function ligarFiltros() {
    var busca = document.getElementById("catBusca");
    var cat = document.getElementById("catCategoria");
    var zona = document.getElementById("catZona");
    if (busca && !busca.dataset.ok) { busca.dataset.ok = "1"; busca.addEventListener("input", function () { filtros.busca = this.value || ""; renderizarProdutos(); }); }
    if (cat && !cat.dataset.ok) { cat.dataset.ok = "1"; cat.addEventListener("change", function () { filtros.categoria = this.value || ""; renderizarProdutos(); }); }
    if (zona && !zona.dataset.ok) { zona.dataset.ok = "1"; zona.addEventListener("change", function () { filtros.zona = this.value || ""; renderizarProdutos(); }); }
  }

  function aplicarFiltros() {
    var t = norm(filtros.busca);
    return produtosCache.filter(function (i) {
      if (filtros.categoria && i.categoria !== filtros.categoria) return false;
      if (filtros.zona && i.zona !== filtros.zona) return false;
      if (t) {
        if (norm(i.nome).indexOf(t) === -1 && norm(i.fornecedor_nome).indexOf(t) === -1) return false;
      }
      return true;
    });
  }

  function atualizarPrevisao(id) {
    var prod = produtosCache.find(function (x) { return String(x.id) === String(id); });
    if (!prod) return;
    var inMargem = document.getElementById("margem_" + id);
    var margem = Math.max(0, Math.round(Number(inMargem.value) || 0));
    if (margem > prod.margem_max_afiliado) {
      margem = prod.margem_max_afiliado;
      inMargem.value = margem;
    }
    var final = Number(prod.preco_base) + margem;
    var elFinal = document.getElementById("precoFinal_" + id);
    var elGanho = document.getElementById("ganho_" + id);
    if (elFinal) elFinal.textContent = mt(final);
    if (elGanho) elGanho.textContent = mt(margem);
  }

  function renderizarProdutos() {
    var itens = aplicarFiltros();
    if (!itens.length) {
      listaProdutos.innerHTML = produtosCache.length
        ? '<p class="sub">Nenhum produto encontrado com esses filtros.</p>'
        : '<p class="sub">Ainda não há produtos aprovados com stock disponível.</p>';
      return;
    }
    listaProdutos.innerHTML = "";
    itens.forEach(function (item) {
      var div = document.createElement("div");
      div.className = "cat-card";
      var foto = (item.fotos && item.fotos.length > 0)
        ? '<img src="' + esc(item.fotos[0]) + '" alt="">'
        : '<div class="cat-sem-foto">Sem foto</div>';
      var selo = Number(item.quantidade) === 1 ? '<span class="cat-selo">Ultima unidade</span>' : "";
      var maxMargem = Number(item.margem_max_afiliado || 0);
      div.innerHTML =
        '<div class="cat-foto-wrap">' + foto + selo + '<span class="cat-stock-selo">' + Number(item.quantidade) + ' em stock</span></div>' +
        '<div class="cat-corpo">' +
          '<div class="cat-topo"><h4 class="cat-nome">' + esc(item.nome) + '</h4>' +
          '<span class="cat-categoria-pill">' + esc(item.categoria) + '</span></div>' +
          '<p class="cat-zona-linha">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>' +
            esc(item.fornecedor_nome) + ' · ' + esc(item.zona) +
          '</p>' +
          '<div class="cat-precos">' +
            '<div class="cat-preco-linha"><span class="lbl">Preco base</span><span class="val-cliente">' + mt(item.preco_base) + '</span></div>' +
            '<div class="cat-preco-linha"><span class="lbl">Preco final ao cliente</span><span class="val-cliente" id="precoFinal_' + item.id + '">' + mt(item.preco_base) + '</span></div>' +
            '<div class="cat-preco-linha"><span class="lbl">Ganhas por venda confirmada</span><span class="val-ganho" id="ganho_' + item.id + '">0 MT</span></div>' +
          '</div>' +
          '<div class="cat-margem-wrap">' +
            '<label for="margem_' + item.id + '">Tua margem (0 a ' + mt(maxMargem) + ')</label>' +
            '<input type="number" min="0" max="' + maxMargem + '" step="1" value="0" id="margem_' + item.id + '" data-margem="' + item.id + '">' +
          '</div>' +
          '<button type="button" class="cat-btn-partilhar" data-partilhar="' + item.id + '">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>' +
            'Partilhar link (7 dias)' +
          '</button>' +
        '</div>';
      listaProdutos.appendChild(div);
    });

    listaProdutos.querySelectorAll("[data-margem]").forEach(function (inp) {
      inp.addEventListener("input", function () { atualizarPrevisao(inp.getAttribute("data-margem")); });
    });
    listaProdutos.querySelectorAll("[data-partilhar]").forEach(function (btn) {
      btn.addEventListener("click", function () { partilhar(btn.getAttribute("data-partilhar"), btn); });
    });
  }

  // ===== PARTILHAR (corrigido para Safari iOS) =====
  async function partilhar(id, btn) {
    var item = produtosCache.find(function (x) { return String(x.id) === String(id); });
    if (!item) return;

    var inMargem = document.getElementById("margem_" + id);
    var margem = Math.max(0, Math.round(Number(inMargem.value) || 0));
    if (margem > item.margem_max_afiliado) {
      avisoProd("Margem acima do maximo permitido.", true);
      return;
    }

    // 1) Abrir janela em branco SINCRONAMENTE (o Safari iOS so permite aqui)
    var janela = window.open("about:blank", "_blank");

    btn.disabled = true;
    var orig = btn.innerHTML;
    btn.innerHTML = "A gerar link...";
    avisoProd("", false);

    try {
      var r = await fetch(MZ.url + "/rest/v1/links_afiliado", {
        method: "POST", headers: cab({ "Content-Type": "application/json", Prefer: "return=representation" }),
        body: JSON.stringify({ afiliado_id: usuario.id, produto_id: Number(id), margem_afiliado: margem, ativo: true })
      });

      if (!r.ok) {
        var e = await r.json().catch(function () { return null; });
        throw new Error(e && e.message ? e.message : "Erro ao gerar link.");
      }

      var criado = await r.json();
      var cod = criado[0] && criado[0].codigo_link;
      if (!cod) throw new Error("Link nao devolvido.");

      var url = "https://mzlink.co.mz/?ref=" + encodeURIComponent(cod) + "&produto=" + encodeURIComponent(id);
      var precoFinal = criado[0] && criado[0].preco_final_snapshot ? criado[0].preco_final_snapshot : Number(item.preco_base) + margem;
      var msg = "Olha este produto no MZLINK: " + item.nome + " - " + mt(precoFinal) +
        ". Compra segura com Pagamento Protegido aqui: " + url + " (link valido 7 dias).";

      // 2) Tentar copiar (com fallback para Safari antigo)
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(url);
        } else {
          throw new Error("sem clipboard");
        }
      } catch (errClip) {
        try {
          var ta = document.createElement("textarea");
          ta.value = url;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          document.body.removeChild(ta);
        } catch (errExec) {}
      }

      // 3) Navegar a janela ja aberta para o WhatsApp
      var zap = "https://wa.me/?text=" + encodeURIComponent(msg);
      if (janela && !janela.closed) {
        janela.location.href = zap;
      } else {
        window.location.href = zap;
      }

      btn.innerHTML = "Link gerado";
      avisoProd("Link de 7 dias copiado. A abrir o WhatsApp...", false);

      setTimeout(function () {
        btn.disabled = false;
        btn.innerHTML = orig;
      }, 900);

    } catch (err) {
      if (janela && !janela.closed) {
        try { janela.close(); } catch (e) {}
      }
      avisoProd(err.message || "Erro ao gerar link.", true);
      btn.disabled = false;
      btn.innerHTML = orig;
    }
  }

  try { await iniciar(); }
  catch (e) { console.error(e); window.location.href = "login.html"; }

})();
