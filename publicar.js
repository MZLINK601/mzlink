/* ============================================================
   MZLINK · Publicar e Editar Anúncio (Limpo e Otimizado)
   ============================================================ */

(async function () {
  'use strict';

  var s = await MZ.sessaoValida();
  if (!s) {
    window.location.href = "login.html";
    return;
  }

  var form = document.getElementById("publicarForm");
  var message = document.getElementById("message");
  var lista = document.getElementById("meusAnuncios");
  var botao = document.getElementById("btnSubmit");
  var btnCancelarEdicao = document.getElementById("btnCancelarEdicao");
  var tituloFormulario = document.getElementById("tituloFormulario");
  var btnPartilharWa = document.getElementById("btnPartilharWa");

  var usuario = null;
  var planoUser = "basico";
  var limiteFotos = 4;
  var limiteAnuncios = 3;
  var totalMeusAnuncios = 0;
  var ficheiros = [];
  var idAnuncioEmEdicao = null;

  var inputFotos = document.getElementById("inputFotos");
  var btnAddFoto = document.getElementById("btnAdicionarFoto");
  var preview = document.getElementById("previewFotos");
  var contador = document.getElementById("contadorFotos");
  var fotosInfo = document.getElementById("fotosInfo");
  var limiteTexto = document.getElementById("limiteTexto");

  var inputPreco = document.getElementById("preco");
  var inputTipo = document.getElementById("tipo");
  var divDica = document.getElementById("dicaPreco");
  var timerDica = null;

  var selectCategoria = document.getElementById("categoria");
  var divEstado = document.getElementById("divEstado");
  var selectEstado = document.getElementById("estado");

  // Função para formatar preço (ex: 1500 -> 1.500,00 MT)
  function formatarPreco(valor) {
      if (!valor) return "";
      return Number(valor).toLocaleString('pt-MZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " MT";
  }

  function ehServico(cat) {
      return (
          cat === "servicos" ||
          cat === "profissionais" ||
          cat === "instituicoes" ||
          cat === "empresas"
      );
  }

  selectCategoria.addEventListener("change", function() {
      var cat = this.value;

      if (ehServico(cat) || cat === "") {
          divEstado.style.display = "none";
          selectEstado.required = false;
      } else {
          divEstado.style.display = "block";
          selectEstado.required = true;
          if (selectEstado.value !== "Novo" && selectEstado.value !== "Usado") {
              selectEstado.value = "Novo";
          }
      }
  });

  function aviso(texto, erro) {
      message.textContent = texto;
      message.style.color = erro ? "#dc2626" : "#16a34a";
  }

  function cabecalhos(extra) {
      var h = {
          apikey: MZ.key,
          Authorization: "Bearer " + s.access_token
      };
      for (var k in extra) { h[k] = extra[k]; }
      return h;
  }

  // ===== SMART PRICING (Dica de Preço) =====
  async function calcularDicaPreco() {
      var categoria = selectCategoria.value;
      var precoUser = Number(inputPreco.value);

      if (!categoria || !precoUser || precoUser <= 0) {
          if (divDica) divDica.style.display = "none";
          return;
      }

      try {
          var r = await fetch(
              MZ.url + "/rest/v1/profissionais?select=preco&categoria=eq." + categoria + "&preco=not.is.null&preco=gt.0&vendido=eq.false&limit=30",
              { headers: cabecalhos({}) }
          );

          if (!r.ok) return;
          var itens = await r.json();

          divDica.style.display = "block";

          if (itens.length === 0) {
              divDica.className = "dica-preco neutra";
              divDica.innerHTML = "<strong>Dica:</strong> Sê o primeiro a vender nesta categoria! Define o teu preço com sabedoria.";
              return;
          }

          var soma = 0;
          itens.forEach(item => soma += Number(item.preco));
          var media = soma / itens.length;

          if (precoUser > (media * 1.15)) {
              divDica.className = "dica-preco alerta";
              divDica.innerHTML = "<strong>Dica de Venda:</strong> O preço médio nesta categoria é <strong>" + formatarPreco(media) + "</strong>. O teu produto está um pouco caro. Considera baixar o preço para venderes mais rápido!";
          } else {
              divDica.className = "dica-preco sucesso";
              divDica.innerHTML = "<strong>Excelente!</strong> O teu preço está dentro da média de mercado (" + formatarPreco(media) + "). Tens boas chances de vender rápido!";
          }

      } catch (e) { console.log("Erro na dica inteligente", e); }
  }

  function ativarDebounce() {
      clearTimeout(timerDica);
      timerDica = setTimeout(calcularDicaPreco, 800);
  }

  inputPreco.addEventListener("input", ativarDebounce);
  selectCategoria.addEventListener("change", ativarDebounce);

  // ===== COMPRESSÃO DE IMAGEM =====
  async function comprimirImagem(file) {
      return new Promise((resolve) => {
          const reader = new FileReader();
          reader.readAsDataURL(file);
          reader.onload = (event) => {
              const img = new Image();
              img.src = event.target.result;
              img.onload = () => {
                  const canvas = document.createElement("canvas");
                  const MAX_WIDTH = 1000;
                  let scale = MAX_WIDTH / img.width;
                  if (scale > 1) scale = 1;
                  canvas.width = img.width * scale;
                  canvas.height = img.height * scale;
                  const ctx = canvas.getContext("2d");
                  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                  canvas.toBlob((blob) => {
                      const newFile = new File([blob], file.name, { type: 'image/jpeg', lastModified: Date.now() });
                      resolve(newFile);
                  }, 'image/jpeg', 0.7);
              };
          };
      });
  }

  // ===== CARREGAR USUÁRIO =====
  async function carregarUsuario() {
      var r = await fetch(MZ.url + "/auth/v1/user", { headers: cabecalhos({}) });
      if (!r.ok) throw new Error("sessao");

      usuario = await r.json();
      var meta = usuario.user_metadata || {};

      document.getElementById("nome").value = meta.nome || "";
      document.getElementById("whatsapp").value = String(meta.whatsapp || "").replace(/^258/, "");

      var r2 = await fetch(
          MZ.url + "/rest/v1/profissionais?select=id,plano,categoria&user_id=eq." + encodeURIComponent(usuario.id),
          { headers: cabecalhos({}) }
      );

      if (r2.ok) {
          var dados = await r2.json();
          var perfilLoja = dados.find(function(item) { return item.categoria === 'loja'; });
          planoUser = (perfilLoja && perfilLoja.plano) ? perfilLoja.plano : "basico";
          var anunciosReais = dados.filter(function(item) { return item.categoria !== 'loja'; });
          totalMeusAnuncios = anunciosReais.length;
      }

      limiteFotos = planoUser === "premium" ? 20 : 4;
      limiteAnuncios = planoUser === "premium" ? Infinity : 3;

      if (limiteTexto) limiteTexto.textContent = limiteFotos + " fotos";

      if (planoUser === "premium") {
          fotosInfo.innerHTML = "Plano <strong>Premium</strong>: até 20 fotos.";
      } else {
          fotosInfo.innerHTML = "Plano <strong>Básico</strong>: até 4 fotos. <a href='premium.html'>Tornar-se Premium</a>";
      }

      atualizarContador();

      if (planoUser === "basico" && totalMeusAnuncios >= limiteAnuncios) {
          bloquearFormulario();
      }
  }

  function bloquearFormulario() {
      if (form) form.style.display = "none";

      var avisoLimite = document.createElement("div");
      avisoLimite.className = "limite-aviso";
      
      avisoLimite.innerHTML = `
          <h3>Limite do Plano Básico Atingido</h3>
          <p>A tua conta está no Plano Básico, que permite apenas 3 anúncios ativos.<br><br>
          Como tens <strong>${totalMeusAnuncios} anúncios publicados</strong>, precisas de apagar ou marcar como vendido para voltares a publicar.</p>
          <a href="premium.html" class="btn-premium">Renovar Premium Agora</a>
      `;

      if (form && form.parentNode) {
          form.parentNode.insertBefore(avisoLimite, form);
      }
  }

  function atualizarContador() {
      contador.textContent = ficheiros.length + "/" + limiteFotos;

      if (ficheiros.length >= limiteFotos) {
          btnAddFoto.disabled = true;
          btnAddFoto.textContent = "Limite atingido";
      } else {
          btnAddFoto.disabled = false;
          btnAddFoto.textContent = "Adicionar Fotos (" + (limiteFotos - ficheiros.length) + " restantes)";
      }
  }

  function renderPreview() {
      preview.innerHTML = "";
      ficheiros.forEach(function(item, i) {
          var div = document.createElement("div");
          div.className = "foto-item";
          div.innerHTML =
              `<img src="${item.url}">` +
              `${i === 0 ? '<span class="principal">PRINCIPAL</span>' : ''}` +
              `<button type="button" class="remover" onclick="window.removerFotoPublicar(${i})">&times;</button>`;
          preview.appendChild(div);
      });
  }

  window.removerFotoPublicar = function(i) {
      if (ficheiros[i].url.startsWith('blob:')) URL.revokeObjectURL(ficheiros[i].url);
      ficheiros.splice(i, 1);
      renderPreview();
      atualizarContador();
  };

  btnAddFoto.addEventListener("click", () => inputFotos.click());

  inputFotos.addEventListener("change", function(e) {
      var novos = Array.prototype.slice.call(e.target.files);
      if (!novos.length) return;

      var espaco = limiteFotos - ficheiros.length;
      if (espaco <= 0) { alert("Limite de fotos atingido."); return; }

      var aceitos = novos.slice(0, espaco);
      aceitos.forEach(function(f) {
          if (f.type.startsWith("image/")) {
              ficheiros.push({ file: f, url: URL.createObjectURL(f) });
          }
      });

      inputFotos.value = "";
      renderPreview();
      atualizarContador();
  });

  // ===== MEUS ANÚNCIOS =====
  async function listarMeus() {
      if (!lista || !usuario) return;
      lista.innerHTML = "<p style='color: var(--text-muted);'>A carregar...</p>";

      try {
          var r = await fetch(
              MZ.url + "/rest/v1/profissionais?select=*&user_id=eq." + encodeURIComponent(usuario.id) + "&categoria=neq.loja&order=criado_em.desc",
              { headers: cabecalhos({}) }
          );

          if (!r.ok) { lista.innerHTML = "<p>Erro ao carregar.</p>"; return; }
          var itens = await r.json();

          if (itens.length === 0) { lista.innerHTML = "<p style='color: var(--text-muted);'>Ainda não tens anúncios.</p>"; return; }

          lista.innerHTML = "";
          itens.forEach(function(item) {
              var linha = document.createElement("div");
              linha.className = "anuncio-item";

              var nFotos = (item.fotos && item.fotos.length) || 0;
              var isVendido = item.vendido === true;
              var precoTxt = item.preco ? formatarPreco(item.preco) : "Preço a combinar";

              var btnVendido = isVendido
                  ? `<button type="button" class="btn-mini btn-disponivel" onclick="window.alternarVendido('${item.id}', true)">Disponível</button>`
                  : `<button type="button" class="btn-mini btn-vendido" onclick="window.alternarVendido('${item.id}', false)">Vendido</button>`;

              linha.innerHTML = `
                <div class="anuncio-info" style="${isVendido ? 'opacity: 0.6;' : ''}">
                    <h4>${item.tipo} ${isVendido ? '<span style="color:#d97706; font-size:0.7rem;">(VENDIDO)</span>' : ''}</h4>
                    <p>${precoTxt} • ${nFotos} Fotos</p>
                </div>
                <div class="anuncio-acoes">
                    ${btnVendido}
                    <button type="button" class="btn-mini btn-editar" onclick="window.prepararEdicao('${item.id}')">Editar</button>
                    <button type="button" class="btn-mini btn-apagar" onclick="window.apagarAnuncio('${item.id}')">Apagar</button>
                </div>
              `;
              lista.appendChild(linha);
          });
      } catch (erro) { lista.innerHTML = "<p>Erro de ligação.</p>"; }
  }

  window.apagarAnuncio = async function(id) {
      if (!confirm("Apagar este anúncio permanentemente?")) return;
      try {
          var r = await fetch(MZ.url + "/rest/v1/profissionais?id=eq." + id, { method: "DELETE", headers: cabecalhos({}) });
          if (!r.ok) throw new Error();
          await listarMeus();
      } catch (e) { alert("Não foi possível apagar."); }
  };

  window.alternarVendido = async function(id, isVendido) {
      var msg = isVendido ? "Marcar como Disponível novamente?" : "Marcar como Vendido? Ele desaparecerá da página inicial.";
      if (!confirm(msg)) return;
      try {
          var r = await fetch(MZ.url + "/rest/v1/profissionais?id=eq." + id, {
              method: "PATCH", headers: cabecalhos({ "Content-Type": "application/json" }),
              body: JSON.stringify({ vendido: !isVendido })
          });
          if (!r.ok) throw new Error();
          await listarMeus();
      } catch (e) { alert("Erro ao atualizar."); }
  };

  // ===== EDITAR ANÚNCIO =====
  window.prepararEdicao = async function(id) {
      try {
          var res = await fetch(MZ.url + "/rest/v1/profissionais?id=eq." + id + "&select=*", { headers: cabecalhos({}) });
          if (!res.ok) throw new Error();
          var dados = await res.json();
          if (dados.length === 0) { alert("Anúncio não existe."); return; }

          var item = dados[0];
          idAnuncioEmEdicao = id;

          document.getElementById("tipo").value = item.tipo || "";
          document.getElementById("descricao").value = item.descricao || "";
          document.getElementById("local").value = item.local || "";
          document.getElementById("categoria").value = item.categoria || "";
          document.getElementById("whatsapp").value = String(item.whatsapp || "").replace(/^258/, "");
          inputPreco.value = item.preco || "";

          selectCategoria.dispatchEvent(new Event('change'));
          if (item.estado && item.estado !== "Serviço") selectEstado.value = item.estado;

          ficheiros = [];
          if (item.fotos && item.fotos.length > 0) {
              item.fotos.forEach(url => ficheiros.push({ file: null, url: url }));
          }

          renderPreview();
          atualizarContador();

          tituloFormulario.textContent = "Editar Anúncio";
          botao.textContent = "Guardar Alterações";
          btnCancelarEdicao.style.display = "block";
          btnPartilharWa.style.display = "none";
          window.scrollTo({ top: 0, behavior: 'smooth' });

      } catch (erro) { alert("Erro ao carregar os dados."); }
  };

  btnCancelarEdicao.addEventListener("click", resetarFormulario);

  function resetarFormulario() {
      form.reset();
      idAnuncioEmEdicao = null;
      ficheiros = [];
      renderPreview();
      atualizarContador();
      if (divDica) divDica.style.display = "none";
      tituloFormulario.textContent = "Publicar anúncio";
      botao.textContent = "Publicar Anúncio";
      btnCancelarEdicao.style.display = "none";
      btnPartilharWa.style.display = "none";
      selectCategoria.dispatchEvent(new Event('change'));
      aviso("", false);
  }

  // ===== PUBLICAR / ATUALIZAR =====
  form.addEventListener("submit", async function(e) {
      e.preventDefault();

      if (planoUser === "basico" && totalMeusAnuncios >= limiteAnuncios) {
          alert("A tua conta está no plano Básico (limite de 3 anúncios). Apaga alguns ou renova o Premium.");
          window.location.href = "premium.html";
          return;
      }

      var nome = document.getElementById("nome").value.trim();
      var tipo = document.getElementById("tipo").value.trim();
      var descricao = document.getElementById("descricao").value.trim();
      var local = document.getElementById("local").value.trim();
      var categoria = selectCategoria.value;
      var telefone = document.getElementById("whatsapp").value.replace(/\s/g, "");
      var estado = (categoria === "produtos" || categoria === "vendedores") ? (selectEstado.value || "Novo") : "Serviço";
      var precoFinal = inputPreco.value ? Number(inputPreco.value) : null;

      if (!nome || !tipo || !local || !categoria || !telefone || !descricao) {
          aviso("Preenche todos os campos obrigatórios.", true); return;
      }

      if (!ehServico(categoria) && (!precoFinal || precoFinal <= 0)) {
          aviso("O preço é obrigatório para ativar o Pagamento Protegido.", true); return;
      }

      botao.disabled = true;
      aviso(idAnuncioEmEdicao ? "A guardar alterações..." : "A publicar...", false);

      try {
          var dadosAnuncio = {
              nome, tipo, descricao, estado, local, categoria,
              preco: precoFinal,
              whatsapp: "258" + telefone
          };

          var anuncioId = idAnuncioEmEdicao;

          if (idAnuncioEmEdicao) {
              var r = await fetch(MZ.url + "/rest/v1/profissionais?id=eq." + idAnuncioEmEdicao, {
                  method: "PATCH", headers: cabecalhos({ "Content-Type": "application/json" }), body: JSON.stringify(dadosAnuncio)
              });
              if (!r.ok) throw new Error();
          } else {
              dadosAnuncio.user_id = usuario.id;
              dadosAnuncio.plano = planoUser;
              dadosAnuncio.fotos = [];
              dadosAnuncio.vendido = false;

              var r = await fetch(MZ.url + "/rest/v1/profissionais", {
                  method: "POST", headers: cabecalhos({ "Content-Type": "application/json", Prefer: "return=representation" }), body: JSON.stringify(dadosAnuncio)
              });
              if (!r.ok) throw new Error();
              var criado = await r.json();
              anuncioId = criado[0].id;
          }

          // UPLOAD FOTOS
          var urlsFinais = [];
          var houveNovasFotos = false;

          for (var i = 0; i < ficheiros.length; i++) {
              if (ficheiros[i].file) {
                  houveNovasFotos = true;
                  aviso("A enviar fotos...", false);

                  var fComprimido = await comprimirImagem(ficheiros[i].file);
                  var caminho = usuario.id + "/" + anuncioId + "/" + Date.now() + "_" + i + ".jpg";

                  var rUpload = await fetch(MZ.url + "/storage/v1/object/anuncios-fotos/" + caminho, {
                      method: "POST",
                      headers: { apikey: MZ.key, Authorization: "Bearer " + s.access_token, "Content-Type": "image/jpeg", "x-upsert": "true" },
                      body: fComprimido
                  });

                  if (rUpload.ok) {
                      urlsFinais.push(MZ.url + "/storage/v1/object/public/anuncios-fotos/" + caminho);
                  }
              } else {
                  urlsFinais.push(ficheiros[i].url);
              }
          }

          if (houveNovasFotos) {
              await fetch(MZ.url + "/rest/v1/profissionais?id=eq." + anuncioId, {
                  method: "PATCH", headers: cabecalhos({ "Content-Type": "application/json" }), body: JSON.stringify({ fotos: urlsFinais })
              });
          }

          var foiEdicao = !!idAnuncioEmEdicao;
          resetarFormulario();
          await listarMeus();

          aviso(foiEdicao ? "Anúncio atualizado com sucesso!" : "Anúncio publicado com sucesso!", false);

          if (!foiEdicao) {
              var urlAnuncio = "https://mzlink.co.mz/vendedor.html?id=" + usuario.id;
              var textoPreco = precoFinal ? " a " + formatarPreco(precoFinal) : "";
              var msgZap = encodeURIComponent("Olha o que encontrei no MZLINK! " + tipo + textoPreco + ". Fala direto comigo: " + urlAnuncio);
                              "https://wa.me/?text=" + msgZap;
              btnPartilharWa.style.display = "block";
          }

      } catch (err) {
          console.error(err);
          aviso("Erro ao guardar. Tenta novamente.", true);
      }
      botao.disabled = false;
  });

  // ===== INICIALIZAÇÃO =====
  try {
      await carregarUsuario();
      await listarMeus();
  } catch (e) {
      console.error(e);
      if (usuario) {
          await listarMeus();
      } else {
          window.location.href = "login.html";
      }
  }

})();
