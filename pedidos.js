/* ============================================================
   MZLINK · Checkout de Produto de Fornecedor (1,5x + 20%)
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

  var produtoId = null;
  var refCodigo = null;
  var produto = null;
  var usuario = null;

  function mostrarTela(qual) {
    [telaCarregando, telaErro, telaCheckout, telaSucesso].forEach(function (el) {
      if (el) el.classList.add("bloco-oculto");
    });
    if (qual) qual.classList.remove("bloco-oculto");
  }

  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function formatarMT(v) {
    return Math.round(Number(v) || 0).toLocaleString("pt-MZ") + " MT";
  }

  function avisoPedido(texto, erro) {
    if (!msgPedido) return;
    msgPedido.textContent = texto || "";
    msgPedido.className = "mz-msg " + (erro ? "erro" : "ok");
  }

  function mostrarErro(texto) {
    erroTexto.textContent = texto || "Não foi possível carregar este produto.";
    mostrarTela(telaErro);
  }

  function cabecalhos(extra) {
    var h = { apikey: MZ.key, Authorization: "Bearer " + usuario._token };
    if (extra) { for (var k in extra) h[k] = extra[k]; }
    return h;
  }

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

    var r = await fetch(MZ.url + "/auth/v1/user", {
      headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token }
    });
    if (!r.ok) {
      window.location.href = "login.html";
      return false;
    }

    usuario = await r.json();
    usuario._token = sessao.access_token;
    return true;
  }

  async function carregarProduto() {
    if (!produtoId || isNaN(produtoId)) {
      mostrarErro("Link inválido ou produto não indicado.");
      return false;
    }

    try {
      var r = await fetch(MZ.url + "/rest/v1/rpc/obter_produto_revenda_publico", {
        method: "POST",
        headers: cabecalhos({ "Content-Type": "application/json" }),
        body: JSON.stringify({ p_produto_id: produtoId })
      });

      if (!r.ok) {
        mostrarErro("Este produto não está disponível neste momento.");
        return false;
      }

      var lista = await r.json();
      if (!lista || !lista.length) {
        mostrarErro("Produto esgotado, em revisão ou indisponível.");
        return false;
      }

      produto = lista[0];
      renderizarProduto();
      return true;
    } catch (e) {
      console.error(e);
      mostrarErro("Erro de ligação ao carregar o produto.");
      return false;
    }
  }

  function renderizarProduto() {
    var fotoWrap = document.getElementById("prodFotoWrap");
    if (produto.fotos && produto.fotos.length > 0) {
      fotoWrap.innerHTML = '<img src="' + esc(produto.fotos[0]) + '" alt="">';
    } else {
      fotoWrap.innerHTML = '<div class="sem-foto">Sem foto</div>';
    }

    document.getElementById("prodNome").textContent = produto.nome || "Produto";
    document.getElementById("prodCategoria").textContent = produto.categoria || "";
    document.getElementById("prodFornecedor").textContent =
      (produto.fornecedor_nome || "Fornecedor") + " · " + (produto.zona || "");

    document.getElementById("linhaBase").textContent = formatarMT(produto.preco_base_2x);
    document.getElementById("linhaEntrega").textContent = formatarMT(produto.valor_entrega);
    document.getElementById("linhaTotal").textContent = formatarMT(produto.preco_publico_final);
  }

  mostrarTela(telaCarregando);
  lerParametros();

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

    if (!nome || !whatsapp || !bairro || !comprovativo) {
      avisoPedido("Preenche todos os campos para confirmar o pedido.", true);
      return;
    }

    if (comprovativo.length < 6) {
      avisoPedido("O comprovativo parece curto. Cola o código completo do SMS.", true);
      return;
    }

    btnEnviar.disabled = true;
    btnEnviar.textContent = "A registar pedido...";
    avisoPedido("", false);

    try {
      var r = await fetch(MZ.url + "/rest/v1/pedidos_revenda", {
        method: "POST",
        headers: cabecalhos({
          "Content-Type": "application/json",
          "Prefer": "return=representation"
        }),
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
        var msg = (erro && (erro.message || erro.details)) || "Não foi possível registar o pedido.";
        throw new Error(msg);
      }

      var criado = await r.json();
      var pedido = criado[0];

      var codPed = pedido.codigo_pedido || "—";
      document.getElementById("sucessoCodigo").textContent = codPed;
      document.getElementById("sucessoTotal").textContent = formatarMT(pedido.preco_publico_total);

      document.getElementById("sucessoTexto").textContent =
        "O teu pedido foi registado. A equipa MZLINK vai confirmar o comprovativo. Acompanha o estado em Meus Pedidos.";

      try { localStorage.setItem("mzlink_ultimo_pedido", codPed); } catch (e) {}

      var btnWhats = document.getElementById("btnAvisarWhatsPedido");
      if (btnWhats) {
        var msgW = "Olá equipa MZLINK, acabei de registar o pedido " + codPed +
          " no valor de " + formatarMT(pedido.preco_publico_total) +
          ". Vou enviar o comprovativo agora.";
        btnWhats.href = "https://wa.me/258852337913?text=" + encodeURIComponent(msgW);
      }

      mostrarTela(telaSucesso);

    } catch (err) {
      console.error(err);
      var msgErro = err.message || "Erro ao registar pedido.";
      if (msgErro.indexOf("Esgotado") !== -1) msgErro = "Produto esgotado neste momento.";
      else if (msgErro.indexOf("Taxa de entrega") !== -1) msgErro = "Entrega ainda não configurada para esta zona.";
      else if (msgErro.indexOf("aprovado") !== -1) msgErro = "Este produto não está disponível para compra.";

      avisoPedido(msgErro, true);
      btnEnviar.disabled = false;
      btnEnviar.textContent = "Confirmar Pedido";
    }
  });

})();
