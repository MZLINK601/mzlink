/* ============================================================
   MZLINK · Admin Configuracoes "Vender sem Stock"
   ============================================================ */

(function () {
  'use strict';

  var wrap = document.getElementById("cardConfigRevenda");
  if (!wrap) return;

  var token = null;
  var config = null;
  var produtos = [];
  var configsProd = {};

  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function mt(v) {
    return Math.round(Number(v) || 0).toLocaleString("pt-MZ") + " MT";
  }

  function cab(extra) {
    var h = { apikey: MZ.key, Authorization: "Bearer " + token };
    if (extra) for (var k in extra) h[k] = extra[k];
    return h;
  }

  function aviso(texto, erro) {
    var el = document.getElementById("msgConfigRevenda");
    if (!el) return;
    el.textContent = texto || "";
    el.className = "mz-msg " + (erro ? "erro" : "ok");
  }

  function avisoProd(texto, erro) {
    var el = document.getElementById("msgProdConfigRevenda");
    if (!el) return;
    el.textContent = texto || "";
    el.className = "mz-msg " + (erro ? "erro" : "ok");
  }

  async function iniciar() {
    var sessao = await MZ.sessaoValida();
    if (!sessao || !sessao.access_token) return;
    token = sessao.access_token;

    await carregarTudo();
  }

  async function carregarTudo() {
    try {
      var rCfg = await fetch(MZ.url + "/rest/v1/configuracoes_revenda?id=eq.1&limit=1", { headers: cab() });
      if (rCfg.ok) {
        var l = await rCfg.json();
        config = l[0] || null;
      }

      var rProd = await fetch(MZ.url + "/rest/v1/produtos_revenda?select=id,nome,preco_fornecedor,status,zona,fornecedor_id&order=criado_em.desc", { headers: cab() });
      if (rProd.ok) produtos = await rProd.json();

      var rCp = await fetch(MZ.url + "/rest/v1/produtos_config_revenda?select=*", { headers: cab() });
      if (rCp.ok) {
        var lista = await rCp.json();
        configsProd = {};
        lista.forEach(function (c) { configsProd[String(c.produto_id)] = c; });
      }

      renderizar();
    } catch (e) {
      aviso("Erro ao carregar configuracoes.", true);
    }
  }

  function renderizar() {
    var c = config || { comissao_padrao: 100, margem_max_padrao: 150, modo_pagamento: "100_retido", instrucoes_pagamento: "" };

    wrap.innerHTML =
      '<section class="mz-card">' +
        '<h2>Configuracoes Vender sem Stock</h2>' +
        '<p class="sub">Valores padrao aplicados quando o produto nao tem configuracao propria. Alteracoes aqui mudam os precos dos proximos pedidos (pedidos antigos nao mudam).</p>' +

        '<div class="taxas-grid" style="grid-template-columns:1fr 1fr; gap:10px;">' +
          '<div>' +
            '<label class="mz-label" for="cfgComissaoPadrao">Comissao padrao MZLINK (MT)</label>' +
            '<input type="number" min="0" step="1" id="cfgComissaoPadrao" class="mz-input" value="' + Number(c.comissao_padrao) + '">' +
          '</div>' +
          '<div>' +
            '<label class="mz-label" for="cfgMargemMaxPadrao">Margem maxima padrao afiliado (MT)</label>' +
            '<input type="number" min="0" step="1" id="cfgMargemMaxPadrao" class="mz-input" value="' + Number(c.margem_max_padrao) + '">' +
          '</div>' +
        '</div>' +

        '<div style="margin-top:10px;">' +
          '<label class="mz-label" for="cfgModoPagamento">Modo de pagamento</label>' +
          '<select id="cfgModoPagamento" class="mz-input">' +
            '<option value="100_retido"' + (c.modo_pagamento === "100_retido" ? " selected" : "") + '>100% retido (ativo)</option>' +
            '<option value="deposito_entrega" disabled>Deposito + resto na entrega (em breve)</option>' +
          '</select>' +
        '</div>' +

        '<div style="margin-top:10px;">' +
          '<label class="mz-label" for="cfgInstrucoesPagamento">Instrucoes de pagamento (aparecem no checkout)</label>' +
          '<textarea id="cfgInstrucoesPagamento" class="mz-input" style="min-height:70px;">' + esc(c.instrucoes_pagamento || "") + '</textarea>' +
        '</div>' +

        '<div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">' +
          '<button type="button" id="btnGuardarConfigRevenda" class="mz-btn mz-btn-green">Guardar configuracoes globais</button>' +
          '<button type="button" id="btnRecarregarConfigRevenda" class="mz-btn mz-btn-outline">Recarregar</button>' +
        '</div>' +
        '<p id="msgConfigRevenda" class="mz-msg"></p>' +
      '</section>' +

      '<section class="mz-card">' +
        '<h2>Comissao e Margem por Produto</h2>' +
        '<p class="sub">Deixa em branco para usar o padrao global. Se preencheres, aplica-se so a este produto.</p>' +
        '<p id="msgProdConfigRevenda" class="mz-msg"></p>' +
        '<div id="listaConfigProdutos" style="display:flex; flex-direction:column; gap:10px;"></div>' +
      '</section>';

    renderizarProdutos();

    var btn = document.getElementById("btnGuardarConfigRevenda");
    if (btn) btn.onclick = guardarGlobal;

    var btnR = document.getElementById("btnRecarregarConfigRevenda");
    if (btnR) btnR.onclick = async function () {
      btnR.disabled = true;
      btnR.textContent = "A recarregar...";
      await carregarTudo();
    };
  }

  async function guardarGlobal() {
    var btn = document.getElementById("btnGuardarConfigRevenda");
    var comissao = Math.max(0, Math.round(Number(document.getElementById("cfgComissaoPadrao").value) || 0));
    var margem = Math.max(0, Math.round(Number(document.getElementById("cfgMargemMaxPadrao").value) || 0));
    var modo = document.getElementById("cfgModoPagamento").value;
    var instrucoes = document.getElementById("cfgInstrucoesPagamento").value.trim();

    btn.disabled = true;
    btn.textContent = "A guardar...";
    aviso("", false);

    try {
      var r = await fetch(MZ.url + "/rest/v1/configuracoes_revenda?id=eq.1", {
        method: "PATCH",
        headers: cab({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          comissao_padrao: comissao,
          margem_max_padrao: margem,
          modo_pagamento: modo,
          instrucoes_pagamento: instrucoes,
          atualizado_em: new Date().toISOString()
        })
      });

      if (!r.ok) throw new Error();
      aviso("Configuracoes globais guardadas.", false);
      await carregarTudo();
    } catch (e) {
      aviso("Erro ao guardar configuracoes.", true);
      btn.disabled = false;
      btn.textContent = "Guardar configuracoes globais";
    }
  }

  function renderizarProdutos() {
    var el = document.getElementById("listaConfigProdutos");
    if (!el) return;

    if (!produtos.length) {
      el.innerHTML = '<p class="sub">Ainda nao ha produtos.</p>';
      return;
    }

    el.innerHTML = "";

    produtos.forEach(function (p) {
      var cfg = configsProd[String(p.id)] || {};
      var div = document.createElement("div");
      div.className = "forn-item";
      div.innerHTML =
        '<div class="forn-cabeca" style="margin-bottom:6px;">' +
          '<div>' +
            '<div class="forn-nome">' + esc(p.nome) + '</div>' +
            '<div class="forn-meta">Preco fornecedor: ' + mt(p.preco_fornecedor) + ' · Zona: ' + esc(p.zona || "—") + ' · Estado: ' + esc(p.status) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="taxas-grid" style="grid-template-columns:1fr 1fr; gap:8px;">' +
          '<div>' +
            '<label class="mz-label" for="cc_' + p.id + '">Comissao MZLINK (MT)</label>' +
            '<input type="number" min="0" step="1" class="mz-input" id="cc_' + p.id + '" placeholder="Padrao global" value="' + (cfg.comissao_mzlink != null ? cfg.comissao_mzlink : "") + '">' +
          '</div>' +
          '<div>' +
            '<label class="mz-label" for="cm_' + p.id + '">Margem max afiliado (MT)</label>' +
            '<input type="number" min="0" step="1" class="mz-input" id="cm_' + p.id + '" placeholder="Padrao global" value="' + (cfg.margem_max_afiliado != null ? cfg.margem_max_afiliado : "") + '">' +
          '</div>' +
        '</div>' +
        '<div class="taxas-acoes">' +
          '<button type="button" class="mz-btn mz-btn-gold mz-btn-full" data-guardar-prod="' + p.id + '">Guardar este produto</button>' +
        '</div>';

      el.appendChild(div);
    });

    el.querySelectorAll("[data-guardar-prod]").forEach(function (btn) {
      btn.onclick = function () {
        guardarProduto(btn.getAttribute("data-guardar-prod"), btn);
      };
    });
  }

  async function guardarProduto(produtoId, btn) {
    var inC = document.getElementById("cc_" + produtoId);
    var inM = document.getElementById("cm_" + produtoId);

    function lerOuNull(inp) {
      if (!inp) return null;
      var v = inp.value.trim();
      if (v === "") return null;
      var n = Math.round(Number(v));
      if (isNaN(n) || n < 0) return null;
      return n;
    }

    var comissao = lerOuNull(inC);
    var margem = lerOuNull(inM);

    btn.disabled = true;
    btn.textContent = "A guardar...";
    avisoProd("", false);

    try {
      var r = await fetch(MZ.url + "/rest/v1/produtos_config_revenda?on_conflict=produto_id", {
        method: "POST",
        headers: cab({
          "Content-Type": "application/json",
          "Prefer": "resolution=merge-duplicates,return=minimal"
        }),
        body: JSON.stringify({
          produto_id: Number(produtoId),
          comissao_mzlink: comissao,
          margem_max_afiliado: margem,
          atualizado_em: new Date().toISOString()
        })
      });

      if (!r.ok) throw new Error();
      avisoProd("Configuracao do produto guardada.", false);
      await carregarTudo();
    } catch (e) {
      avisoProd("Erro ao guardar configuracao do produto.", true);
      btn.disabled = false;
      btn.textContent = "Guardar este produto";
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }

})();
