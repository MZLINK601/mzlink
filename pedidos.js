/* ============================================================
   MZLINK · Checkout de Produto de Fornecedor (com foto clicavel)
   ============================================================ */

(async function () {
  'use strict';

  var telaCarregando = document.getElementById("telaCarregando");
  var telaErro = document.getElementById("telaErro");
  var telaCheckout = document.getElementById("telaCheckout");
  var telaSucesso = document.getElementById("telaSucesso");
  var erroTexto = document.getElementById("erroTexto");
  var formPedido = document.getElementById("formPedido");
  var btnEnviar = document.getElementById("btnEnviarPedido");
  var msgPedido = document.getElementById("msgPedido");

  var produtoId = null, refCodigo = null, produto = null, usuario = null;
  var produtoFotos = [];
  var fotoAtual = 0;

  function mostrarTela(qual) {
    [telaCarregando, telaErro, telaCheckout, telaSucesso].forEach(function (el) { if (el) el.classList.add("bloco-oculto"); });
    if (qual) qual.classList.remove("bloco-oculto");
  }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function formatarMT(v) { return Math.round(Number(v) || 0).toLocaleString("pt-MZ") + " MT"; }
  function avisoPedido(texto, erro) { if (!msgPedido) return; msgPedido.textContent = texto || ""; msgPedido.className = "mz-msg " + (erro ? "erro" : "ok"); }
  function mostrarErro(texto) { erroTexto.textContent = texto || "Não foi possível carregar este produto."; mostrarTela(telaErro); }
  function cabecalhos(extra) { var h = { apikey: MZ.key, Authorization: "Bearer " + usuario._token }; if (extra) for (var k in extra) h[k] = extra[k]; return h; }

  function lerParametros() {
    var params = new URLSearchParams(window.location.search);
    var p = params.get("produto") || params.get("produto_id") || params.get("id");
    var r = params.get("ref") || params.get("ref_codigo");
    produtoId = p ? Number(p) : null;
    refCodigo = r ? String(r).trim() : null;
  }

  async function verificarSessao() {
    var sessao = await MZ.sessaoValida();
    if (!sessao || !sessao.access_token) {
      try { localStorage.setItem("mzlink_voltar", window.location.href); } catch (e) {}
      window.location.href = "login.html";
      return false;
    }
    var r = await fetch(MZ.url + "/auth/v1/user", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
    if (!r.ok) { window.location.href = "login.html"; return false; }
    usuario = await r.json();
    usuario._token = sessao.access_token;
    return true;
  }

  async function carregarInstrucoes() {
    try {
      var r = await fetch(MZ.url + "/rest/v1/rpc/obter_instrucoes_pagamento", {
        method: "POST", headers: { apikey: MZ.key, "Content-Type": "application/json" }, body: "{}"
      });
      if (r.ok) {
        var txt = await r.json();
        if (txt) document.getElementById("instrucoesPagamento").textContent = txt;
      }
    } catch (e) {}
  }

  async function carregarProduto() {
    if (!produtoId || isNaN(produtoId)) { mostrarErro("Link inválido ou produto não indicado."); return false; }
    try {
      var r = await fetch(MZ.url + "/rest/v1/rpc/obter_produto_revenda_publico", {
        method: "POST",
        headers: cabecalhos({ "Content-Type": "application/json" }),
        body: JSON.stringify({ p_produto_id: produtoId, p_ref_codigo: refCodigo || null })
      });
      if (!r.ok) { mostrarErro("Este produto não está disponível neste momento."); return false; }
      var lista = await r.json();
      if (!lista || !lista.length) { mostrarErro("Produto esgotado, em revisão ou indisponível."); return false; }
      produto = lista[0];
      renderizarProduto();
      return true;
    } catch (e) { mostrarErro("Erro de ligação ao carregar o produto."); return false; }
  }

  function renderizarProduto() {
    var fotoWrap = document.getElementById("prodFotoWrap");
    produtoFotos = Array.isArray(produto.fotos) ? produto.fotos : [];
    fotoAtual = 0;

    if (produtoFotos.length > 0) {
      fotoWrap.innerHTML =
        '<div class="prod-foto-click" onclick="abrirFotoProduto(0)">' +
          '<img src="' + esc(produtoFotos[0]) + '" alt="Foto do produto">' +
          '<span class="prod-foto-ampliar">' +
            '<svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>' +
            (produtoFotos.length > 1 ? 'Ver ' + produtoFotos.length + ' fotos' : 'Ver foto') +
          '</span>' +
        '</div>';
    } else {
      fotoWrap.innerHTML = '<div class="sem-foto">Sem foto</div>';
    }

    document.getElementById("prodNome").textContent = produto.nome || "Produto";
    document.getElementById("prodCategoria").textContent = produto.categoria || "";
    document.getElementById("prodFornecedor").textContent = (produto.fornecedor_nome || "Fornecedor") + " · " + (produto.zona || "");
    document.getElementById("linhaTotal").textContent = formatarMT(produto.preco_publico_final);

    var dica = document.getElementById("dicaFotoProduto");
    if (dica) dica.style.display = produtoFotos.length > 0 ? "block" : "none";
  }

  window.abrirFotoProduto = function (idx) {
    if (!produtoFotos.length) return;
    fotoAtual = typeof idx === "number" ? idx : 0;
    if (fotoAtual < 0) fotoAtual = 0;
    if (fotoAtual >= produtoFotos.length) fotoAtual = produtoFotos.length - 1;

    document.getElementById("imgFotoProduto").src = produtoFotos[fotoAtual];
    document.getElementById("contadorFotoProduto").textContent = (fotoAtual + 1) + " / " + produtoFotos.length;

    var varias = produtoFotos.length > 1;
    document.getElementById("btnFotoAnterior").style.display = varias ? "flex" : "none";
    document.getElementById("btnFotoProxima").style.display = varias ? "flex" : "none";

    document.getElementById("modalFotoProduto").classList.add("visivel");
  };

  window.fecharFotoProduto = function (ev) {
    if (ev) ev.stopPropagation();
    document.getElementById("modalFotoProduto").classList.remove("visivel");
  };

  window.proxFotoProduto = function () {
    if (!produtoFotos.length) return;
    fotoAtual = (fotoAtual + 1) % produtoFotos.length;
    abrirFotoProduto(fotoAtual);
  };

  window.antFotoProduto = function () {
    if (!produtoFotos.length) return;
    fotoAtual = (fotoAtual - 1 + produtoFotos.length) % produtoFotos.length;
    abrirFotoProduto(fotoAtual);
  };

  document.addEventListener("keydown", function (e) {
    var modal = document.getElementById("modalFotoProduto");
    if (!modal || !modal.classList.contains("visivel")) return;
    if (e.key === "Escape") fecharFotoProduto();
    else if (e.key === "ArrowRight") proxFotoProduto();
    else if (e.key === "ArrowLeft") antFotoProduto();
  });

  mostrarTela(telaCarregando);
  lerParametros();
  carregarInstrucoes();
  var okSessao = await verificarSessao();
  if (okSessao) {
    var okProd = await carregarProduto();
    if (okProd) mostrarTela(telaCheckout);
  }

    formPedido.addEventListener("submit", async function (e) {
    e.preventDefault();
    var nome = document.getElementById("clienteNome").value.trim();
    var whatsapp = document.getElementById("clienteWhatsapp").value.trim();
    var bairro = document.getElementById("clienteBairro").value.trim();
    var comprovativo = document.getElementById("inputComprovativo").value.trim();

    if (!nome || !whatsapp || !bairro || !comprovativo) { avisoPedido("Preenche todos os campos para confirmar o pedido.", true); return; }
    if (comprovativo.length < 6) { avisoPedido("O comprovativo parece curto. Cola o código completo do SMS.", true); return; }

    btnEnviar.disabled = true;
    btnEnviar.textContent = "A registar pedido...";
    avisoPedido("", false);

    try {
      var r = await fetch(MZ.url + "/rest/v1/pedidos_revenda", {
        method: "POST",
        headers: cabecalhos({ "Content-Type": "application/json", "Prefer": "return=representation" }),
        body: JSON.stringify({
          produto_id: Number(produtoId),
          comprador_id: usuario.id,
          comprador_nome: nome,
          comprador_whatsapp: whatsapp,
          comprador_bairro: bairro,
          comprovativo: comprovativo,
          ref_codigo: refCodigo || null
        })
      });
      if (!r.ok) {
        var erro = await r.json().catch(function () { return null; });
        throw new Error((erro && (erro.message || erro.details)) || "Não foi possível registar o pedido.");
      }
      var criado = await r.json();
      var pedido = criado[0];

      var codPed = pedido.codigo_pedido || "—";
      document.getElementById("sucessoCodigo").textContent = codPed;
      document.getElementById("sucessoTotal").textContent = formatarMT(pedido.preco_publico_total);
      document.getElementById("sucessoTexto").textContent = "O teu pedido foi registado. A equipa MZLINK vai confirmar o comprovativo. Acompanha o estado em Meus Pedidos.";
      try { localStorage.setItem("mzlink_ultimo_pedido", codPed); } catch (e) {}
      mostrarTela(telaSucesso);
    } catch (err) {
      console.error(err);
      var msgErro = err.message || "Erro ao registar pedido.";
      if (msgErro.indexOf("Esgotado") !== -1) msgErro = "Produto esgotado neste momento.";
      else if (msgErro.indexOf("aprovado") !== -1) msgErro = "Este produto não está disponível para compra.";
      avisoPedido(msgErro, true);
      btnEnviar.disabled = false;
      btnEnviar.textContent = "Confirmar Pedido";
    }
  });

  window.abrirWhatsPedido = function (ev) {
    if (ev) ev.preventDefault();
    var cod = (document.getElementById("sucessoCodigo") || {}).textContent || "";
    var total = (document.getElementById("sucessoTotal") || {}).textContent || "";
    var msg = "Olá equipa MZLINK, acabei de registar o pedido " + cod.trim() + " no valor de " + total.trim() + ". Vou enviar o comprovativo agora.";
    window.location.href = "https://wa.me/258852337913?text=" + encodeURIComponent(msg);
    return false;
  };

})();
