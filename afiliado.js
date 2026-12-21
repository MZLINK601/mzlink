/* ============================================================
   MZLINK · Vender sem Stock / Painel do Afiliado (Fase 3.3B)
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

  // ===== 1. INICIAR / VERIFICAR SESSAO =====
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

  // ===== 2. REGISTO INICIAL DO AFILIADO (fica inativo) =====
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

  // ===== 3. PAINEL ATIVO =====
  async function mostrarPainelAtivo() {
    document.getElementById("painelNomeAfiliado").textContent = afiliado.nome || "—";
    document.getElementById("painelEmailAfiliado").textContent = usuario.email || "";
    document.getElementById("painelCodigoAfiliado").textContent = afiliado.codigo_afiliado || "AF-XXXXXX";

    await carregarResumoFinanceiroAfiliado();
    await carregarProdutosAfiliado();
    mostrarTela(telaPainel);
  }

  // ===== 4. RESUMO FINANCEIRO REAL =====
  async function carregarResumoFinanceiroAfiliado() {
    var aguardar = 0;
    var disponivel = 0;
    var paga = 0;

    try {
      var r = await fetch(
        MZ.url + "/rest/v1/pedidos_revenda?afiliado_id=eq." + encodeURIComponent(usuario.id) +
        "&select=status,parte_afiliado,pago_afiliado_feito",
        { headers: cabecalhos() }
      );

      if (r.ok) {
        var lista = await r.json();
        lista.forEach(function (p) {
          var valor = Number(p.parte_afiliado || 0);
          if (p.pago_afiliado_feito === true) {
            paga += valor;
          } else if (p.status === "confirmado") {
            disponivel += valor;
          } else if (["pago_retido", "em_preparacao", "em_entrega", "entregue"].indexOf(p.status) !== -1) {
            aguardar += valor;
          }
        });
      }
    } catch (e) {}

    document.getElementById("afiAguardar").textContent = formatarMT(aguardar);
    document.getElementById("afiDisponivel").textContent = formatarMT(disponivel);
    document.getElementById("afiPaga").textContent = formatarMT(paga);
  }

     // ===== 5. LISTA DE PRODUTOS PARA REVENDER =====
  async function carregarProdutosAfiliado() {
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

      var itens = await r.json();

      if (!itens || !itens.length) {
        listaProdutos.innerHTML = '<p class="sub">Ainda não há produtos aprovados com stock disponível para revenda.</p>';
        return;
      }

      listaProdutos.innerHTML = "";

      itens.forEach(function (item) {
        var div = document.createElement("div");
        div.className = "prod-revenda";

        var fotoHtml = (item.fotos && item.fotos.length > 0)
          ? '<img src="' + esc(item.fotos[0]) + '" alt="">'
          : '<div class="sem-foto">Sem foto</div>';

        div.innerHTML =
          fotoHtml +
          '<div class="prod-revenda-info">' +
            '<h4>' + esc(item.nome) + '</h4>' +
            '<p class="meta">' + esc(item.categoria) + ' · ' + esc(item.fornecedor_nome) + ' (' + esc(item.zona) + ')</p>' +
            '<p class="meta">Preço ao cliente: <strong>' + formatarMT(item.preco_publico_final) + '</strong></p>' +
            '<div class="ganho-badge">Ganhas ' + formatarMT(item.comissao_afiliado) + ' por venda confirmada</div>' +
            '<div class="prod-revenda-acoes">' +
              '<button type="button" class="mz-btn mz-btn-gold" data-partilhar="' + item.id + '">Partilhar link (7 dias)</button>' +
            '</div>' +
          '</div>';

        listaProdutos.appendChild(div);
      });

      listaProdutos.querySelectorAll("[data-partilhar]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          gerarLinkEPartilhar(btn.getAttribute("data-partilhar"), btn);
        });
      });

    } catch (err) {
      console.error(err);
      listaProdutos.innerHTML = '<p class="sub" style="color:var(--red);">Não foi possível carregar os produtos agora.</p>';
      avisoProdutos(err.message || "Erro ao carregar produtos.", true);
    }
  }

  // ===== 6. GERAR LINK DE 7 DIAS E PARTILHAR NO WHATSAPP =====
  async function gerarLinkEPartilhar(produtoId, btn) {
    var item = null;

    try {
      var rLista = await fetch(MZ.url + "/rest/v1/rpc/listar_produtos_para_afiliado", {
        method: "POST",
        headers: cabecalhos({ "Content-Type": "application/json" }),
        body: "{}"
      });
      if (rLista.ok) {
        var todos = await rLista.json();
        item = todos.find(function (x) { return String(x.id) === String(produtoId); }) || null;
      }
    } catch (e) {}

    btn.disabled = true;
    var textoOriginal = btn.textContent;
    btn.textContent = "A gerar link...";
    avisoProdutos("", false);

    try {
      var rLink = await fetch(MZ.url + "/rest/v1/links_afiliado", {
        method: "POST",
        headers: cabecalhos({
          "Content-Type": "application/json",
          "Prefer": "return=representation"
        }),
        body: JSON.stringify({
          afiliado_id: usuario.id,
          produto_id: Number(produtoId),
          ativo: true
        })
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
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(urlFinal);
        }
      } catch (e) {}

      var nomeProduto = item ? item.nome : "produto MZLINK";
      var precoTxt = item ? (" - " + formatarMT(item.preco_publico_final)) : "";
      var mensagem = "Olha este produto no MZLINK: " + nomeProduto + precoTxt +
        ". Compra segura com Pagamento Protegido aqui: " + urlFinal +
        " (link válido por 7 dias).";

      btn.textContent = "Link gerado";
      avisoProdutos("Link de 7 dias gerado e copiado. A abrir o WhatsApp...", false);

      setTimeout(function () {
        window.open("https://wa.me/?text=" + encodeURIComponent(mensagem), "_blank", "noopener");
        btn.disabled = false;
        btn.textContent = textoOriginal;
      }, 800);

    } catch (err) {
      console.error(err);
      avisoProdutos(err.message || "Erro ao gerar link.", true);
      btn.disabled = false;
      btn.textContent = textoOriginal;
    }
  }

  // Arranca
  try {
    await iniciar();
  } catch (e) {
    console.error(e);
    window.location.href = "login.html";
  }

})();
