/* ============================================================
   MZLINK · Painel do Fornecedor (1,5x + 20%)
   ============================================================ */

(async function () {
  'use strict';

  var telaCarregando = document.getElementById("telaCarregando");
  var telaRegisto = document.getElementById("telaRegistoFornecedor");
  var telaPendente = document.getElementById("telaPendente");
  var telaPainel = document.getElementById("telaPainelAtivo");

  var formRegisto = document.getElementById("formRegistoFornecedor");
  var msgRegisto = document.getElementById("msgRegisto");
  var btnCriarFornecedor = document.getElementById("btnCriarFornecedor");
  var btnAtualizarEstado = document.getElementById("btnAtualizarEstado");
  var btnSair = document.getElementById("btnSairFornecedor");
  var btnWhatsPendente = document.getElementById("btnWhatsPendente");

  var formProduto = document.getElementById("formProduto");
  var msgProduto = document.getElementById("msgProduto");
  var btnPublicarProduto = document.getElementById("btnPublicarProduto");
  var inputPreco = document.getElementById("prodPreco");
  var inputQuantidade = document.getElementById("prodQuantidade");
  var previewPreco = document.getElementById("previewCalculoPreco");
  var inputFotos = document.getElementById("inputFotosFornecedor");
  var btnAddFotos = document.getElementById("btnAddFotosFornecedor");
  var previewFotos = document.getElementById("previewFotosFornecedor");
  var contadorFotos = document.getElementById("contadorFotosFornecedor");
  var listaProdutos = document.getElementById("listaProdutosFornecedor");

  var usuario = null;
  var fornecedor = null;
  var taxaEntrega = null;
  var ficheiros = [];
  var LIMITE_FOTOS = 4;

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

  function avisoProduto(texto, erro) {
    msgProduto.textContent = texto || "";
    msgProduto.className = "mz-msg " + (erro ? "erro" : "ok");
  }

  // ===== 1. SESSAO E CARREGAR FORNECEDOR =====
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

    await carregarFornecedor();
  }

  async function carregarFornecedor() {
    var r = await fetch(
      MZ.url + "/rest/v1/fornecedores?id=eq." + encodeURIComponent(usuario.id) + "&limit=1",
      { headers: cabecalhos() }
    );

    if (!r.ok) {
      mostrarTela(telaRegisto);
      return;
    }

    var lista = await r.json();
    fornecedor = (lista && lista[0]) || null;

    if (!fornecedor) {
      mostrarTela(telaRegisto);
      return;
    }

    if (fornecedor.ativo !== true) {
      mostrarPendente();
      return;
    }

    await mostrarPainelAtivo();
  }

  function mostrarPendente() {
    document.getElementById("pendenteNomeLoja").textContent = fornecedor.nome_loja || "—";
    document.getElementById("pendenteZona").textContent = fornecedor.zona || "—";

    if (btnWhatsPendente) {
      var msg = "Olá Equipa MZLINK, criei a minha conta de fornecedor (" +
        (fornecedor.nome_loja || "") + " - " + (fornecedor.zona || "") +
        ") e gostaria de ativar.";
      btnWhatsPendente.href = "https://wa.me/258852337913?text=" + encodeURIComponent(msg);
    }

    mostrarTela(telaPendente);
  }

  // ===== 2. REGISTO DO FORNECEDOR =====
  if (formRegisto) {
    formRegisto.addEventListener("submit", async function (e) {
      e.preventDefault();

      var nomeLoja = document.getElementById("regNomeLoja").value.trim();
      var zona = document.getElementById("regZona").value;

      if (!nomeLoja || !zona) {
        msgRegisto.textContent = "Preenche o nome da loja e escolhe a zona.";
        msgRegisto.className = "mz-msg erro";
        return;
      }

      btnCriarFornecedor.disabled = true;
      msgRegisto.textContent = "A criar a conta de fornecedor...";
      msgRegisto.className = "mz-msg";

      try {
        var r = await fetch(MZ.url + "/rest/v1/fornecedores", {
          method: "POST",
          headers: cabecalhos({ "Content-Type": "application/json", Prefer: "return=representation" }),
          body: JSON.stringify({
            id: usuario.id,
            nome_loja: nomeLoja,
            zona: zona,
            ativo: false,
            email: usuario.email || null
          })
        });

        if (!r.ok) {
          var err = await r.json().catch(function () { return null; });
          throw new Error(err && err.message ? err.message : "Não foi possível criar a conta.");
        }

        var criado = await r.json();
        fornecedor = criado[0];
        mostrarPendente();
      } catch (err) {
        msgRegisto.textContent = err.message || "Erro ao criar conta.";
        msgRegisto.className = "mz-msg erro";
        btnCriarFornecedor.disabled = false;
      }
    });
  }

  if (btnAtualizarEstado) {
    btnAtualizarEstado.addEventListener("click", async function () {
      btnAtualizarEstado.disabled = true;
      btnAtualizarEstado.textContent = "A verificar...";
      await carregarFornecedor();
      btnAtualizarEstado.disabled = false;
      btnAtualizarEstado.textContent = "Já fui ativado? Atualizar";
    });
  }

  if (btnSair) {
    btnSair.addEventListener("click", function () {
      MZ.sair();
    });
  }

  // ===== 3. PAINEL ATIVO E TAXA DE ENTREGA =====
  async function mostrarPainelAtivo() {
    document.getElementById("painelNomeLoja").textContent = fornecedor.nome_loja || "—";
    document.getElementById("painelEmail").textContent = usuario.email || "";
    document.getElementById("painelZona").textContent = fornecedor.zona || "—";
    document.getElementById("avisoTaxaZona").textContent = fornecedor.zona || "—";

    await carregarTaxaEntrega();
    atualizarPreviewPreco();
    atualizarContadorFotos();
    await listarProdutos();

    mostrarTela(telaPainel);
  }

  async function carregarTaxaEntrega() {
    var avisoTaxa = document.getElementById("avisoTaxa");
    taxaEntrega = null;

    try {
      var r = await fetch(
        MZ.url + "/rest/v1/taxas_entrega?fornecedor_id=eq." +
        encodeURIComponent(usuario.id) +
        "&zona=eq." + encodeURIComponent(fornecedor.zona) +
        "&limit=1",
        { headers: cabecalhos() }
      );

      if (r.ok) {
        var lista = await r.json();
        if (lista && lista[0] && lista[0].valor_entrega !== null && lista[0].valor_entrega !== undefined) {
          taxaEntrega = Number(lista[0].valor_entrega);
        }
      }
    } catch (e) {}

    if (taxaEntrega === null) {
      avisoTaxa.classList.remove("bloco-oculto");
    } else {
      avisoTaxa.classList.add("bloco-oculto");
    }
  }

     // ===== 4. PRE-VISUALIZACAO DO PRECO (1,5x + 20%) =====
  function atualizarPreviewPreco() {
    var p = Number(inputPreco.value);
    if (!p || p <= 0) {
      previewPreco.innerHTML = "Escreve o teu preço para ver o cálculo automático do preço público.";
      return;
    }

    p = Math.round(p);
    var base = Math.round(p * 1.5);
    var comissao = Math.floor(base * 0.20);
    var margem = base - p - comissao;
    var entregaTxt = taxaEntrega === null
      ? "Entrega por definir pelo Admin"
      : "Entrega (" + fornecedor.zona + "): " + formatarMT(taxaEntrega);

    var totalTxt = taxaEntrega === null
      ? "Preço público: " + formatarMT(base) + " + entrega"
      : "Preço público final: " + formatarMT(base + taxaEntrega);

    previewPreco.innerHTML =
      "<div>O teu preço: <strong>" + formatarMT(p) + "</strong></div>" +
      "<div>Preço de revenda (1,5×): <strong>" + formatarMT(base) + "</strong></div>" +
      "<div>" + entregaTxt + "</div>" +
      "<div>" + totalTxt + "</div>" +
      "<div style='color:var(--text-muted); font-size:0.78rem; margin-top:4px;'>Divisão do produto (1,5×): fornecedor " +
        formatarMT(p) + " · afiliado " + formatarMT(comissao) + " · MZLINK " + formatarMT(margem) +
      "</div>";
  }

  if (inputPreco) {
    inputPreco.addEventListener("input", atualizarPreviewPreco);
  }

  // ===== 5. FOTOS: COMPRESSAO E PREVIEW =====
  function atualizarContadorFotos() {
    contadorFotos.textContent = ficheiros.length + "/" + LIMITE_FOTOS + " fotos";
    btnAddFotos.disabled = ficheiros.length >= LIMITE_FOTOS;
    btnAddFotos.textContent = ficheiros.length >= LIMITE_FOTOS
      ? "Limite de fotos atingido"
      : "Adicionar fotos";
  }

  function renderPreviewFotos() {
    previewFotos.innerHTML = "";
    ficheiros.forEach(function (item, i) {
      var div = document.createElement("div");
      div.className = "foto-mini";
      div.innerHTML =
        '<img src="' + item.url + '" alt="">' +
        '<button type="button" class="btn-x" data-index="' + i + '" aria-label="Remover">×</button>';
      previewFotos.appendChild(div);
    });

    previewFotos.querySelectorAll(".btn-x").forEach(function (b) {
      b.addEventListener("click", function () {
        var idx = Number(b.getAttribute("data-index"));
        if (ficheiros[idx] && ficheiros[idx].url && ficheiros[idx].url.indexOf("blob:") === 0) {
          URL.revokeObjectURL(ficheiros[idx].url);
        }
        ficheiros.splice(idx, 1);
        renderPreviewFotos();
        atualizarContadorFotos();
      });
    });
  }

  if (btnAddFotos) {
    btnAddFotos.addEventListener("click", function () {
      inputFotos.click();
    });
  }

  if (inputFotos) {
    inputFotos.addEventListener("change", function (e) {
      var novos = Array.prototype.slice.call(e.target.files || []);
      if (!novos.length) return;

      var espaco = LIMITE_FOTOS - ficheiros.length;
      if (espaco <= 0) {
        alert("Limite de 4 fotos atingido.");
        return;
      }

      novos.slice(0, espaco).forEach(function (f) {
        if (!f.type || f.type.indexOf("image/") !== 0) return;
        ficheiros.push({ file: f, url: URL.createObjectURL(f) });
      });

      inputFotos.value = "";
      renderPreviewFotos();
      atualizarContadorFotos();
    });
  }

  async function comprimirImagem(file) {
    return new Promise(function (resolve) {
      var reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = function (event) {
        var img = new Image();
        img.src = event.target.result;
        img.onload = function () {
          var canvas = document.createElement("canvas");
          var MAX_WIDTH = 1000;
          var scale = MAX_WIDTH / img.width;
          if (scale > 1) scale = 1;
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;
          var ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(function (blob) {
            resolve(new File([blob], file.name || "foto.jpg", {
              type: "image/jpeg",
              lastModified: Date.now()
            }));
          }, "image/jpeg", 0.7);
        };
      };
    });
  }

  // ===== 6. PUBLICAR PRODUTO =====
  if (formProduto) {
    formProduto.addEventListener("submit", async function (e) {
      e.preventDefault();

      var nome = document.getElementById("prodNome").value.trim();
      var descricao = document.getElementById("prodDescricao").value.trim();
      var categoria = document.getElementById("prodCategoria").value;
      var preco = Math.round(Number(inputPreco.value));
      var quantidade = Math.max(0, Math.floor(Number(inputQuantidade.value)));

      if (!nome || !descricao || !categoria || !preco || preco <= 0 || isNaN(quantidade)) {
        avisoProduto("Preenche todos os campos corretamente. O preço tem de ser maior que 0.", true);
        return;
      }

      btnPublicarProduto.disabled = true;
      avisoProduto("A enviar o produto para aprovação...", false);

      try {
        var rProd = await fetch(MZ.url + "/rest/v1/produtos_revenda", {
          method: "POST",
          headers: cabecalhos({ "Content-Type": "application/json", Prefer: "return=representation" }),
          body: JSON.stringify({
            fornecedor_id: usuario.id,
            nome: nome,
            descricao: descricao,
            categoria: categoria,
            preco_fornecedor: preco,
            quantidade: quantidade,
            fotos: []
          })
        });

        if (!rProd.ok) {
          var erro = await rProd.json().catch(function () { return null; });
          throw new Error(erro && erro.message ? erro.message : "Não foi possível guardar o produto.");
        }

        var criado = await rProd.json();
        var produtoId = criado[0].id;

        var urlsFinais = [];
        for (var i = 0; i < ficheiros.length; i++) {
          if (!ficheiros[i].file) continue;
          avisoProduto("A enviar fotos (" + (i + 1) + "/" + ficheiros.length + ")...", false);

          var fComprimido = await comprimirImagem(ficheiros[i].file);
          var caminho = usuario.id + "/" + produtoId + "/" + Date.now() + "_" + i + ".jpg";

          var rUp = await fetch(MZ.url + "/storage/v1/object/fornecedor-fotos/" + caminho, {
            method: "POST",
            headers: {
              apikey: MZ.key,
              Authorization: "Bearer " + usuario._token,
              "Content-Type": "image/jpeg",
              "x-upsert": "true"
            },
            body: fComprimido
          });

          if (rUp.ok) {
            urlsFinais.push(MZ.url + "/storage/v1/object/public/fornecedor-fotos/" + caminho);
          }
        }

        if (urlsFinais.length > 0) {
          await fetch(MZ.url + "/rest/v1/produtos_revenda?id=eq." + produtoId, {
            method: "PATCH",
            headers: cabecalhos({ "Content-Type": "application/json" }),
            body: JSON.stringify({ fotos: urlsFinais })
          });
        }

        formProduto.reset();
        ficheiros.forEach(function (f) {
          if (f.url && f.url.indexOf("blob:") === 0) URL.revokeObjectURL(f.url);
        });
        ficheiros = [];
        renderPreviewFotos();
        atualizarContadorFotos();
        atualizarPreviewPreco();

        avisoProduto("Produto enviado. Fica pendente até aprovação do Admin.", false);
        await listarProdutos();

      } catch (err) {
        console.error(err);
        avisoProduto(err.message || "Erro ao enviar o produto.", true);
      }

      btnPublicarProduto.disabled = false;
    });
  }

  // ===== 7. LISTAR PRODUTOS E ATUALIZAR STOCK =====
  async function listarProdutos() {
    listaProdutos.innerHTML = '<p class="sub">A carregar...</p>';

    try {
      var r = await fetch(
        MZ.url + "/rest/v1/produtos_revenda?fornecedor_id=eq." +
        encodeURIComponent(usuario.id) +
        "&order=criado_em.desc",
        { headers: cabecalhos() }
      );

      if (!r.ok) {
        listaProdutos.innerHTML = "<p class='sub'>Erro ao carregar os produtos.</p>";
        return;
      }

      var itens = await r.json();
      if (!itens.length) {
        listaProdutos.innerHTML = "<p class='sub'>Ainda não enviaste nenhum produto.</p>";
        return;
      }

      listaProdutos.innerHTML = "";
      itens.forEach(function (item) {
        var div = document.createElement("div");
        div.className = "produto-item";

        var fotoHtml = (item.fotos && item.fotos.length > 0)
          ? '<img src="' + esc(item.fotos[0]) + '" alt="">'
          : '<div class="sem-foto">Sem foto</div>';

        var badgeClasse = "badge-" + (item.status || "pendente");
        var revisaoHtml = item.requer_revisao
          ? '<span class="badge-status badge-revisao">Requer revisão</span>'
          : "";

        var motivoHtml = (item.status === "rejeitado" && item.motivo_rejeicao)
          ? '<div class="motivo-rejeicao">Motivo: ' + esc(item.motivo_rejeicao) + '</div>'
          : "";

        var precoBase = Math.round(Number(item.preco_fornecedor || 0) * 1.5);
        var precoPubTxt = taxaEntrega === null
          ? formatarMT(precoBase) + " + entrega"
          : formatarMT(precoBase + taxaEntrega);

        div.innerHTML =
          fotoHtml +
          '<div class="produto-info">' +
            '<h4>' + esc(item.nome) + '</h4>' +
            '<p class="meta">' + esc(item.categoria) + ' · Teu preço: ' + formatarMT(item.preco_fornecedor) + ' · Público: ' + precoPubTxt + '</p>' +
            '<div>' +
              '<span class="badge-status ' + badgeClasse + '">' + esc(item.status) + '</span>' +
              revisaoHtml +
            '</div>' +
            motivoHtml +
            '<div class="stock-controlo">' +
              '<label style="font-size:0.72rem; color:var(--text-muted);">Stock:</label>' +
              '<input type="number" min="0" step="1" value="' + Number(item.quantidade || 0) + '" data-stock-input="' + item.id + '">' +
              '<button type="button" data-guardar-stock="' + item.id + '">Guardar</button>' +
            '</div>' +
          '</div>';

        listaProdutos.appendChild(div);
      });

      listaProdutos.querySelectorAll("[data-guardar-stock]").forEach(function (btn) {
        btn.addEventListener("click", async function () {
          var id = btn.getAttribute("data-guardar-stock");
          var input = listaProdutos.querySelector('[data-stock-input="' + id + '"]');
          var novaQtd = Math.max(0, Math.floor(Number(input.value)));

          if (isNaN(novaQtd)) return;
          btn.disabled = true;
          btn.textContent = "...";

          try {
            var r = await fetch(MZ.url + "/rest/v1/produtos_revenda?id=eq." + id, {
              method: "PATCH",
              headers: cabecalhos({ "Content-Type": "application/json" }),
              body: JSON.stringify({ quantidade: novaQtd })
            });

            if (!r.ok) throw new Error();
            await listarProdutos();
          } catch (e) {
            alert("Não foi possível atualizar o stock.");
            btn.disabled = false;
            btn.textContent = "Guardar";
          }
        });
      });

    } catch (e) {
      listaProdutos.innerHTML = "<p class='sub'>Erro de ligação.</p>";
    }
  }

  // ===== ARRANQUE =====
  try {
    await iniciar();
  } catch (e) {
    console.error(e);
    window.location.href = "login.html";
  }

})();
