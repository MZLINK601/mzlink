/* ============================================================
   MZLINK · Admin de Fornecedores (Produtos + Taxas)
   ============================================================ */

(async function () {
  'use strict';

  var telaCarregando = document.getElementById("telaCarregando");
  var telaSemPermissao = document.getElementById("telaSemPermissao");
  var painelAdmin = document.getElementById("painelAdmin");
  var btnRecarregar = document.getElementById("btnRecarregarAdmin");

  var listaProdutosEl = document.getElementById("listaProdutosAdmin");
  var listaFornecedoresEl = document.getElementById("listaFornecedores");
  var msgProdutos = document.getElementById("msgProdutosAdmin");
  var msgFornecedores = document.getElementById("msgFornecedoresAdmin");
  var botoesFiltro = document.querySelectorAll("#filtrosProdutos .filtro-btn");

  var token = null;
  var fornecedoresCache = [];
  var taxasCache = [];
  var produtosCache = [];
  var filtroAtual = "pendente";

  function mostrarTela(qual) {
    [telaCarregando, telaSemPermissao, painelAdmin].forEach(function (el) {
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
    var h = { apikey: MZ.key, Authorization: "Bearer " + token };
    if (extra) { for (var k in extra) h[k] = extra[k]; }
    return h;
  }

  function avisoProduto(texto, erro) {
    msgProdutos.textContent = texto || "";
    msgProdutos.className = "mz-msg " + (erro ? "erro" : "ok");
  }

  function avisoFornecedor(texto, erro) {
    msgFornecedores.textContent = texto || "";
    msgFornecedores.className = "mz-msg " + (erro ? "erro" : "ok");
  }

  // ===== 1. VERIFICAR SESSAO E ADMIN =====
  async function iniciar() {
    var sessao = await MZ.sessaoValida();
    if (!sessao || !sessao.access_token) {
      window.location.href = "login.html";
      return;
    }

    token = sessao.access_token;

    // Verificar se e admin no servidor (RPC is_admin)
    var ehAdmin = false;
    try {
      var rAdm = await fetch(MZ.url + "/rest/v1/rpc/is_admin", {
        method: "POST",
        headers: cabecalhos({ "Content-Type": "application/json" }),
        body: "{}"
      });
      if (rAdm.ok) {
        var val = await rAdm.json();
        ehAdmin = (val === true);
      }
    } catch (e) {}

    // Fallback: tentar ler a tabela admins (RLS so deixa admins)
    if (!ehAdmin) {
      try {
        var rUser = await fetch(MZ.url + "/auth/v1/user", { headers: cabecalhos() });
        if (rUser.ok) {
          var user = await rUser.json();
          var rCheck = await fetch(
            MZ.url + "/rest/v1/admins?select=user_id&user_id=eq." + encodeURIComponent(user.id),
            { headers: cabecalhos() }
          );
          if (rCheck.ok) {
            var rows = await rCheck.json();
            ehAdmin = rows && rows.length > 0;
          }
        }
      } catch (e) {}
    }

    if (!ehAdmin) {
      mostrarTela(telaSemPermissao);
      return;
    }

    mostrarTela(painelAdmin);
    await carregarTudo();
  }

  // ===== 2. CARREGAR DADOS =====
  async function carregarTudo() {
    try {
      var [rForn, rTaxas, rProd] = await Promise.all([
        fetch(MZ.url + "/rest/v1/fornecedores?order=criado_em.desc", { headers: cabecalhos() }),
        fetch(MZ.url + "/rest/v1/taxas_entrega?select=*", { headers: cabecalhos() }),
        fetch(MZ.url + "/rest/v1/produtos_revenda?order=criado_em.desc", { headers: cabecalhos() })
      ]);

      fornecedoresCache = rForn.ok ? await rForn.json() : [];
      taxasCache = rTaxas.ok ? await rTaxas.json() : [];
      produtosCache = rProd.ok ? await rProd.json() : [];

      renderizarFornecedores();
      renderizarProdutos();
    } catch (e) {
      console.error(e);
      avisoProduto("Erro ao carregar dados.", true);
      avisoFornecedor("Erro ao carregar dados.", true);
    }
  }

  // ===== 3. HELPERS DE RELACAO =====
  function obterFornecedor(id) {
    return fornecedoresCache.find(function (f) { return String(f.id) === String(id); }) || null;
  }

  function obterTaxaZona(fornecedorId, zona) {
    var t = taxasCache.find(function (x) {
      return String(x.fornecedor_id) === String(fornecedorId) && x.zona === zona;
    });
    if (!t || t.valor_entrega === null || t.valor_entrega === undefined) return null;
    return Number(t.valor_entrega);
  }

  function ouvirFiltros() {
    botoesFiltro.forEach(function (btn) {
      btn.addEventListener("click", function () {
        botoesFiltro.forEach(function (b) { b.classList.remove("ativo"); });
        btn.classList.add("ativo");
        filtroAtual = btn.getAttribute("data-filtro") || "pendente";
        renderizarProdutos();
      });
    });
  }

  if (btnRecarregar) {
    btnRecarregar.addEventListener("click", async function () {
      btnRecarregar.disabled = true;
      btnRecarregar.textContent = "A atualizar...";
      await carregarTudo();
      btnRecarregar.disabled = false;
      btnRecarregar.textContent = "Atualizar dados";
    });
  }

  ouvirFiltros();

  // Arranca
  await iniciar();

  // A Parte 2 (renderizarProdutos, renderizarFornecedores, acoes) vem logo abaixo

    // ===== 4. RENDERIZAR PRODUTOS =====
  function renderizarProdutos() {
    var lista = produtosCache.slice();

    if (filtroAtual === "revisao") {
      lista = lista.filter(function (p) { return p.requer_revisao === true; });
    } else if (filtroAtual !== "todos") {
      lista = lista.filter(function (p) { return p.status === filtroAtual; });
    }

    if (!lista.length) {
      listaProdutosEl.innerHTML = '<p class="sub">Nenhum produto neste filtro.</p>';
      return;
    }

    listaProdutosEl.innerHTML = "";

    lista.forEach(function (item) {
      var forn = obterFornecedor(item.fornecedor_id);
      var fornNome = forn ? forn.nome_loja : "Fornecedor desconhecido";
      var fornZona = forn ? forn.zona : "—";
      var taxa = forn ? obterTaxaZona(forn.id, forn.zona) : null;

      var precoBase = Number(item.preco_fornecedor || 0) * 2;
      var precoPublico = (taxa === null) ? precoBase : (precoBase + taxa);
      var taxaTxt = (taxa === null) ? "Entrega por definir" : ("Entrega: " + formatarMT(taxa));

      var fotoHtml = (item.fotos && item.fotos.length > 0)
        ? '<a href="' + esc(item.fotos[0]) + '" target="_blank" rel="noopener"><img src="' + esc(item.fotos[0]) + '" alt=""></a>'
        : '<div class="prod-sem-foto">Sem foto</div>';

      var revisaoBadge = item.requer_revisao
        ? '<span class="badge b-revisao">Requer revisão</span>'
        : "";

      var motivoHtml = (item.status === "rejeitado" && item.motivo_rejeicao)
        ? '<p class="prod-meta" style="color:#f87171;">Motivo: ' + esc(item.motivo_rejeicao) + '</p>'
        : "";

      var botoes = "";
      if (item.status !== "aprovado") {
        botoes += '<button type="button" class="mz-btn mz-btn-green" data-aprovar="' + item.id + '">Aprovar</button>';
        botoes += '<button type="button" class="mz-btn mz-btn-red" data-rejeitar="' + item.id + '">Rejeitar</button>';
      } else {
        botoes += '<button type="button" class="mz-btn mz-btn-red" data-rejeitar="' + item.id + '">Suspender / Rejeitar</button>';
      }

      var div = document.createElement("div");
      div.className = "prod-item";
      div.innerHTML =
        fotoHtml +
        '<div class="prod-info">' +
          '<h4>' + esc(item.nome) + '</h4>' +
          '<p class="prod-meta">' +
            esc(item.categoria) + ' · Stock: ' + Number(item.quantidade || 0) + '<br>' +
            'Fornecedor: <strong>' + esc(fornNome) + '</strong> (' + esc(fornZona) + ')<br>' +
            'Teu custo: ' + formatarMT(item.preco_fornecedor) + ' · Base 2x: ' + formatarMT(precoBase) + ' · ' + taxaTxt + '<br>' +
            'Preço público: <strong>' + formatarMT(precoPublico) + '</strong>' +
          '</p>' +
          '<div>' +
            '<span class="badge b-' + esc(item.status) + '">' + esc(item.status) + '</span>' +
            revisaoBadge +
          '</div>' +
          motivoHtml +
          '<div class="prod-acoes">' +
            '<div class="prod-botoes">' + botoes + '</div>' +
          '</div>' +
        '</div>';

      listaProdutosEl.appendChild(div);
    });

    // Eventos Aprovar
    listaProdutosEl.querySelectorAll("[data-aprovar]").forEach(function (btn) {
      btn.addEventListener("click", function () { aprovarProduto(btn.getAttribute("data-aprovar"), btn); });
    });

    // Eventos Rejeitar
    listaProdutosEl.querySelectorAll("[data-rejeitar]").forEach(function (btn) {
      btn.addEventListener("click", function () { rejeitarProduto(btn.getAttribute("data-rejeitar"), btn); });
    });
  }

  async function aprovarProduto(id, btn) {
    var prod = produtosCache.find(function (p) { return String(p.id) === String(id); });
    if (!prod) return;

    var forn = obterFornecedor(prod.fornecedor_id);
    if (!forn) { avisoProduto("Fornecedor não encontrado.", true); return; }
    if (!forn.ativo) { avisoProduto("Ativa primeiro o fornecedor antes de aprovar o produto.", true); return; }

    var taxa = obterTaxaZona(forn.id, forn.zona);
    if (taxa === null) {
      avisoProduto("Define primeiro a taxa de entrega para a zona " + forn.zona + " deste fornecedor.", true);
      return;
    }

    btn.disabled = true;
    btn.textContent = "A aprovar...";
    avisoProduto("", false);

    try {
      var r = await fetch(MZ.url + "/rest/v1/produtos_revenda?id=eq." + encodeURIComponent(id), {
        method: "PATCH",
        headers: cabecalhos({ "Content-Type": "application/json" }),
        body: JSON.stringify({ status: "aprovado", motivo_rejeicao: null })
      });

      if (!r.ok) {
        var erro = await r.json().catch(function () { return null; });
        throw new Error(erro && erro.message ? erro.message : "Não foi possível aprovar.");
      }

      avisoProduto("Produto aprovado.", false);
      await carregarTudo();
    } catch (err) {
      avisoProduto(err.message || "Erro ao aprovar.", true);
      btn.disabled = false;
      btn.textContent = "Aprovar";
    }
  }

  async function rejeitarProduto(id, btn) {
    var motivo = window.prompt("Motivo da rejeição (obrigatório):", "");
    if (motivo === null) return; // cancelou
    motivo = motivo.trim();
    if (!motivo) {
      avisoProduto("Escreve o motivo da rejeição.", true);
      return;
    }

    btn.disabled = true;
    btn.textContent = "A rejeitar...";
    avisoProduto("", false);

    try {
      var r = await fetch(MZ.url + "/rest/v1/produtos_revenda?id=eq." + encodeURIComponent(id), {
        method: "PATCH",
        headers: cabecalhos({ "Content-Type": "application/json" }),
        body: JSON.stringify({ status: "rejeitado", motivo_rejeicao: motivo })
      });

      if (!r.ok) throw new Error("Não foi possível rejeitar.");

      avisoProduto("Produto rejeitado.", false);
      await carregarTudo();
    } catch (err) {
      avisoProduto(err.message || "Erro ao rejeitar.", true);
      btn.disabled = false;
      btn.textContent = "Rejeitar";
    }
  }

  // ===== 5. RENDERIZAR FORNECEDORES + TAXAS =====
  function renderizarFornecedores() {
    if (!fornecedoresCache.length) {
      listaFornecedoresEl.innerHTML = '<p class="sub">Ainda não há fornecedores registados.</p>';
      return;
    }

    listaFornecedoresEl.innerHTML = "";

    fornecedoresCache.forEach(function (f) {
      var ativo = f.ativo === true;
      var pill = ativo
        ? '<span class="pill pill-ativo">Ativo</span>'
        : '<span class="pill pill-inativo">Inativo</span>';

      var taxaMaputo = obterTaxaZona(f.id, "Maputo");
      var taxaMatola = obterTaxaZona(f.id, "Matola");

      var div = document.createElement("div");
      div.className = "forn-item";
      div.innerHTML =
        '<div class="forn-cabeca">' +
          '<div>' +
            '<div class="forn-nome">' + esc(f.nome_loja) + '</div>' +
            '<div class="forn-meta">' + esc(f.zona) + ' · ' + esc(f.email || "sem email") + '</div>' +
          '</div>' +
          pill +
        '</div>' +
        '<div class="taxas-acoes">' +
          '<button type="button" class="mz-btn ' + (ativo ? 'mz-btn-red' : 'mz-btn-green') + '" data-toggle-forn="' + f.id + '">' +
            (ativo ? 'Desativar fornecedor' : 'Ativar fornecedor') +
          '</button>' +
        '</div>' +
        '<div class="taxas-grid">' +
          '<div>' +
            '<label class="mz-label" for="taxa_maputo_' + f.id + '">Entrega Maputo (MT)</label>' +
            '<input type="number" min="0" step="1" class="mz-input" id="taxa_maputo_' + f.id + '" ' +
              'placeholder="Por definir" value="' + (taxaMaputo === null ? '' : taxaMaputo) + '">' +
          '</div>' +
          '<div>' +
            '<label class="mz-label" for="taxa_matola_' + f.id + '">Entrega Matola (MT)</label>' +
            '<input type="number" min="0" step="1" class="mz-input" id="taxa_matola_' + f.id + '" ' +
              'placeholder="Por definir" value="' + (taxaMatola === null ? '' : taxaMatola) + '">' +
          '</div>' +
          '<div class="taxa-guardar-wrap">' +
            '<button type="button" class="mz-btn mz-btn-gold mz-btn-full" data-guardar-taxas="' + f.id + '">Guardar taxas</button>' +
          '</div>' +
        '</div>';

      listaFornecedoresEl.appendChild(div);
    });

    listaFornecedoresEl.querySelectorAll("[data-toggle-forn]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        var id = btn.getAttribute("data-toggle-forn");
        var f = obterFornecedor(id);
        if (!f) return;

        btn.disabled = true;
        btn.textContent = "A atualizar...";

        try {
          var r = await fetch(MZ.url + "/rest/v1/fornecedores?id=eq." + encodeURIComponent(id), {
            method: "PATCH",
            headers: cabecalhos({ "Content-Type": "application/json" }),
            body: JSON.stringify({ ativo: !f.ativo })
          });

          if (!r.ok) throw new Error();
          avisoFornecedor("Estado do fornecedor atualizado.", false);
          await carregarTudo();
        } catch (e) {
          avisoFornecedor("Erro ao atualizar fornecedor.", true);
          btn.disabled = false;
        }
      });
    });

    listaFornecedoresEl.querySelectorAll("[data-guardar-taxas]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        var id = btn.getAttribute("data-guardar-taxas");
        var inMaputo = document.getElementById("taxa_maputo_" + id);
        var inMatola = document.getElementById("taxa_matola_" + id);

        function lerValor(inp) {
          if (!inp) return null;
          var v = inp.value.trim();
          if (v === "") return null;
          var n = Math.round(Number(v));
          if (isNaN(n) || n < 0) return null;
          return n;
        }

        var valMaputo = lerValor(inMaputo);
        var valMatola = lerValor(inMatola);

        btn.disabled = true;
        btn.textContent = "A guardar...";

        try {
          var payload = [
            { fornecedor_id: id, zona: "Maputo", valor_entrega: valMaputo },
            { fornecedor_id: id, zona: "Matola", valor_entrega: valMatola }
          ];

          var r = await fetch(MZ.url + "/rest/v1/taxas_entrega?on_conflict=fornecedor_id,zona", {
            method: "POST",
            headers: cabecalhos({
              "Content-Type": "application/json",
              "Prefer": "resolution=merge-duplicates,return=minimal"
            }),
            body: JSON.stringify(payload)
          });

          if (!r.ok) {
            var err = await r.json().catch(function () { return null; });
            throw new Error(err && err.message ? err.message : "Erro ao guardar taxas.");
          }

          avisoFornecedor("Taxas guardadas com sucesso.", false);
          await carregarTudo();
        } catch (e) {
          avisoFornecedor(e.message || "Erro ao guardar taxas.", true);
          btn.disabled = false;
          btn.textContent = "Guardar taxas";
        }
      });
    });
  }

})();
