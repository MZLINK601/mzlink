/* ============================================================
   MZLINK · Publicar e Editar Anúncio (Com Stock)
   ============================================================ */

(async function () {
  'use strict';

  var s = await MZ.sessaoValida();
  if (!s) { window.location.href = "login.html"; return; }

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
  var inputEstoque = document.getElementById("estoque");
  var inputTipo = document.getElementById("tipo");
  var divDica = document.getElementById("dicaPreco");
  var timerDica = null;

  var selectCategoria = document.getElementById("categoria");
  var divEstado = document.getElementById("divEstado");
  var selectEstado = document.getElementById("estado");

  // ===== MODO POR CATEGORIA: o formulário adapta-se ao que a pessoa faz =====
  var CATEGORIAS = {
      produtos:      { servico: false, preco: true,  stock: true,  estado: true,  precoObrigatorio: true,  labelPreco: "Preço (MT) - Obrigatório" },
      vendedores:    { servico: false, preco: true,  stock: true,  estado: true,  precoObrigatorio: true,  labelPreco: "Preço (MT) - Obrigatório" },
      servicos:      { servico: true,  preco: true,  stock: false, estado: false, precoObrigatorio: false, labelPreco: "Preço a partir de (MT) - opcional" },
      profissionais: { servico: true,  preco: true,  stock: false, estado: false, precoObrigatorio: false, labelPreco: "Preço a partir de (MT) - opcional" },
      instituicoes:  { servico: true,  preco: false, stock: false, estado: false, precoObrigatorio: false, labelPreco: "" },
      empresas:      { servico: true,  preco: false, stock: false, estado: false, precoObrigatorio: false, labelPreco: "" }
  };

  function cfg(cat) {
      if (!cat) return { servico: false, preco: true, stock: false, estado: false, precoObrigatorio: false, labelPreco: "Preço (MT) - Obrigatório" };
      return CATEGORIAS[cat] || { servico: false, preco: true, stock: true, estado: true, precoObrigatorio: true, labelPreco: "Preço (MT) - Obrigatório" };
  }

  function ehServico(cat) { return cfg(cat).servico; }

  function esc(t) {
      return String(t == null ? "" : t).replace(/[&<>"']/g, function(c) {
          return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
  }

  // Encontra o bloco do campo (label + input) sem nunca apanhar o formulário inteiro
  function blocoDoCampo(el) {
      var n = el;
      while (n.parentElement && n.parentElement !== form &&
             n.parentElement.querySelectorAll("input, select, textarea, button").length <= 1) {
          n = n.parentElement;
      }
      return n;
  }

  function mostrar(el, ver) {
      blocoDoCampo(el).style.display = ver ? "" : "none";
      if (el.id) {
          var lbl = document.querySelector('label[for="' + el.id + '"]');
          if (lbl) lbl.style.display = ver ? "" : "none";
      }
  }

  function aplicarModoCategoria(cat) {
      var c = cfg(cat);

      mostrar(inputPreco, c.preco);
      if (!c.preco) inputPreco.value = "";
      inputPreco.required = c.precoObrigatorio;
      var lblPreco = document.querySelector('label[for="preco"]');
      if (lblPreco && c.labelPreco) lblPreco.textContent = c.labelPreco;

      var avisoPreco = document.querySelector(".aviso-preco");
      if (avisoPreco) avisoPreco.style.display = c.servico ? "none" : "flex";

      mostrar(inputEstoque, c.stock);
      if (!c.stock) inputEstoque.value = 1;

      divEstado.style.display = c.estado ? "block" : "none";
      selectEstado.required = c.estado;

      if (!c.preco && divDica) divDica.style.display = "none";
  }

  selectCategoria.addEventListener("change", function() { aplicarModoCategoria(this.value); });
  aplicarModoCategoria(selectCategoria.value);

  // Se a pessoa escreve "Eletricista" e ainda não escolheu categoria, sugere "profissionais"
  var PALAVRAS_SERVICO = ["eletricista", "electricista", "canalizador", "pedreiro", "pintor", "carpinteiro", "mecânico", "mecanico", "soldador", "cabeleireir", "barbeiro", "fotógrafo", "fotografo", "motorista", "explicador", "professor", "designer", "programador", "técnico", "tecnico", "costureir", "jardineiro", "contabilista", "advogado", "enfermeir", "cozinheir"];
  inputTipo.addEventListener("input", function() {
      if (selectCategoria.value || idAnuncioEmEdicao) return;
      var t = this.value.toLowerCase();
      if (PALAVRAS_SERVICO.some(function(p) { return t.indexOf(p) !== -1; })) {
          selectCategoria.value = "profissionais";
          selectCategoria.dispatchEvent(new Event("change"));
      }
  });

  function aviso(texto, erro) {
      message.textContent = texto;
      message.style.color = erro ? "#dc2626" : "#16a34a";
  }

  function cabecalhos(extra) {
      var h = { apikey: MZ.key, Authorization: "Bearer " + s.access_token };
      for (var k in extra) { h[k] = extra[k]; }
      return h;
  }

  // ===== SMART PRICING (compara com o mesmo tipo de profissão ou produto) =====
  function mediana(nums) {
      var a = nums.slice().sort(function(x, y) { return x - y; });
      var m = Math.floor(a.length / 2);
      return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  async function calcularDicaPreco() {
      var categoria = selectCategoria.value;
      var c = cfg(categoria);
      var precoUser = Number(inputPreco.value);
      if (!categoria || !c.preco || !precoUser || precoUser <= 0) { if (divDica) divDica.style.display = "none"; return; }

      var tipoLimpo = (inputTipo.value || "").trim().replace(/[^\p{L}\p{N} ]/gu, "").slice(0, 40);
      var base = MZ.url + "/rest/v1/profissionais?select=preco&categoria=eq." + encodeURIComponent(categoria) + "&preco=not.is.null&preco=gt.0&vendido=eq.false&limit=50";

      try {
          var itens = [], porTipo = false;
          if (tipoLimpo.length >= 3) {
              var r1 = await fetch(base + "&tipo=ilike." + encodeURIComponent("*" + tipoLimpo + "*"), { headers: cabecalhos({}) });
              if (r1.ok) { itens = await r1.json(); porTipo = itens.length >= 3; }
          }
          if (!porTipo) {
              var r2 = await fetch(base, { headers: cabecalhos({}) });
              if (!r2.ok) return;
              itens = await r2.json();
          }
          divDica.style.display = "block";

          if (itens.length < 3) {
              divDica.className = "dica-preco neutra";
              divDica.innerHTML = "<strong>Dica:</strong> Ainda há poucos anúncios para comparar. Define um preço justo e atrativo.";
              return;
          }

          var ref = mediana(itens.map(function(i) { return Number(i.preco); }));
          var ondeComparo = porTipo ? "de \u00ab" + esc(tipoLimpo) + "\u00bb" : "desta categoria";
          var prefixo = c.servico ? "O preço típico (a partir de) " : "O preço típico ";

          if (precoUser > ref * 1.15) {
              divDica.className = "dica-preco alerta";
              divDica.innerHTML = "<strong>Dica:</strong> " + prefixo + ondeComparo + " é <strong>" + formatarPreco(ref) + "</strong>. O teu está acima, pode afastar clientes.";
          } else if (precoUser < ref * 0.6) {
              divDica.className = "dica-preco alerta";
              divDica.innerHTML = "<strong>Atenção:</strong> " + prefixo + ondeComparo + " é <strong>" + formatarPreco(ref) + "</strong>. O teu está muito abaixo, podes estar a perder dinheiro.";
          } else {
              divDica.className = "dica-preco sucesso";
              divDica.innerHTML = "<strong>Boa!</strong> O teu preço está dentro do normal (" + formatarPreco(ref) + ").";
          }
      } catch (e) { console.log("Erro na dica", e); }
  }

  function formatarPreco(valor) { return Number(valor).toLocaleString('pt-MZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " MT"; }
  function ativarDebounce() { clearTimeout(timerDica); timerDica = setTimeout(calcularDicaPreco, 800); }
  inputPreco.addEventListener("input", ativarDebounce);
  inputTipo.addEventListener("input", ativarDebounce);
  selectCategoria.addEventListener("change", ativarDebounce);

  // ===== COMPRESSÃO DE IMAGEM =====
  async function comprimirImagem(file) {
      return new Promise((resolve) => {
          const reader = new FileReader(); reader.readAsDataURL(file);
          reader.onload = (event) => {
              const img = new Image(); img.src = event.target.result;
              img.onload = () => {
                  const canvas = document.createElement("canvas");
                  const MAX_WIDTH = 1000; let scale = MAX_WIDTH / img.width; if (scale > 1) scale = 1;
                  canvas.width = img.width * scale; canvas.height = img.height * scale;
                  const ctx = canvas.getContext("2d"); ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                  canvas.toBlob((blob) => { resolve(new File([blob], file.name, { type: 'image/jpeg', lastModified: Date.now() })); }, 'image/jpeg', 0.7);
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

      var r2 = await fetch(MZ.url + "/rest/v1/profissionais?select=id,plano,categoria&user_id=eq." + encodeURIComponent(usuario.id), { headers: cabecalhos({}) });
      if (r2.ok) {
          var dados = await r2.json();
          var perfilLoja = dados.find(function(item) { return item.categoria === 'loja'; });
          planoUser = (perfilLoja && perfilLoja.plano) ? perfilLoja.plano : "basico";
          totalMeusAnuncios = dados.filter(function(item) { return item.categoria !== 'loja'; }).length;
      }

      limiteFotos = planoUser === "premium" ? 20 : 4;
      limiteAnuncios = planoUser === "premium" ? Infinity : 3;
      if (limiteTexto) limiteTexto.textContent = limiteFotos + " fotos";

      if (planoUser === "premium") { fotosInfo.innerHTML = "Plano <strong>Premium</strong>: até 20 fotos."; }
      else { fotosInfo.innerHTML = "Plano <strong>Básico</strong>: até 4 fotos. <a href='premium.html'>Tornar-se Premium</a>"; }

      atualizarContador();
      if (planoUser === "basico" && totalMeusAnuncios >= limiteAnuncios) bloquearFormulario();
  }

  function bloquearFormulario() {
      if (form) form.style.display = "none";
      var avisoLimite = document.createElement("div");
      avisoLimite.className = "limite-aviso";
      avisoLimite.innerHTML = `<h3>Limite Atingido</h3><p>A tua conta Básica permite apenas 3 anúncios. Apaga alguns ou renova o Premium.</p><a href="premium.html" class="btn-premium">Renovar Premium</a>`;
      if (form && form.parentNode) form.parentNode.insertBefore(avisoLimite, form);
  }

  function atualizarContador() {
      contador.textContent = ficheiros.length + "/" + limiteFotos;
      btnAddFoto.disabled = ficheiros.length >= limiteFotos;
      btnAddFoto.textContent = ficheiros.length >= limiteFotos ? "Limite atingido" : "Adicionar Fotos (" + (limiteFotos - ficheiros.length) + " restantes)";
  }

  function renderPreview() {
      preview.innerHTML = "";
      ficheiros.forEach(function(item, i) {
          var div = document.createElement("div"); div.className = "foto-item";
          div.innerHTML = `<img src="${item.url}">` + `${i === 0 ? '<span class="principal">PRINCIPAL</span>' : ''}` + `<button type="button" class="remover" onclick="window.removerFotoPublicar(${i})">&times;</button>`;
          preview.appendChild(div);
      });
  }

  window.removerFotoPublicar = function(i) {
      if (ficheiros[i].url.startsWith('blob:')) URL.revokeObjectURL(ficheiros[i].url);
      ficheiros.splice(i, 1); renderPreview(); atualizarContador();
  };

  btnAddFoto.addEventListener("click", () => inputFotos.click());
  inputFotos.addEventListener("change", function(e) {
      var novos = Array.prototype.slice.call(e.target.files);
      if (!novos.length) return;
      var espaco = limiteFotos - ficheiros.length;
      if (espaco <= 0) { alert("Limite atingido."); return; }
      novos.slice(0, espaco).forEach(function(f) { if (f.type.startsWith("image/")) ficheiros.push({ file: f, url: URL.createObjectURL(f) }); });
      inputFotos.value = ""; renderPreview(); atualizarContador();
  });

  // ===== MEUS ANÚNCIOS =====
  async function listarMeus() {
      if (!lista || !usuario) return;
      lista.innerHTML = "<p style='color: var(--text-muted);'>A carregar...</p>";
      try {
          var r = await fetch(MZ.url + "/rest/v1/profissionais?select=*&user_id=eq." + encodeURIComponent(usuario.id) + "&categoria=neq.loja&order=criado_em.desc", { headers: cabecalhos({}) });
          if (!r.ok) { lista.innerHTML = "<p>Erro ao carregar.</p>"; return; }
          var itens = await r.json();
          if (itens.length === 0) { lista.innerHTML = "<p style='color: var(--text-muted);'>Ainda não tens anúncios.</p>"; return; }

          lista.innerHTML = "";
          itens.forEach(function(item) {
              var linha = document.createElement("div"); linha.className = "anuncio-item";
              var isVendido = item.vendido === true;
              var precoTxt = item.preco ? (ehServico(item.categoria) ? "A partir de " : "") + formatarPreco(item.preco) : "Preço a combinar";
              var stockTxt = ehServico(item.categoria) ? "" : (item.stock > 0 ? " | Stock: " + item.stock : " | Esgotado");
              
              var btnVendido = isVendido
                  ? `<button type="button" class="btn-mini btn-disponivel" onclick="window.alternarVendido('${item.id}', true)">Disponível</button>`
                  : `<button type="button" class="btn-mini btn-vendido" onclick="window.alternarVendido('${item.id}', false)">Vendido</button>`;

              linha.innerHTML = `
                <div class="anuncio-item-info" style="${isVendido ? 'opacity: 0.6;' : ''}">
                    <h4>${esc(item.tipo)} ${isVendido ? '(VENDIDO)' : ''}</h4>
                    <p>${precoTxt} ${stockTxt}</p>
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
      if (!confirm("Apagar permanentemente?")) return;
      try {
          var r = await fetch(MZ.url + "/rest/v1/profissionais?id=eq." + id, { method: "DELETE", headers: cabecalhos({}) });
          if (!r.ok) throw new Error();
          await listarMeus();
      } catch (e) { alert("Erro ao apagar."); }
  };

  window.alternarVendido = async function(id, isVendido) {
      if (!confirm(isVendido ? "Marcar como Disponível?" : "Marcar como Vendido?")) return;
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
          document.getElementById("estoque").value = (item.stock != null) ? item.stock : 1; // 0 continua 0 (esgotado)

          selectCategoria.dispatchEvent(new Event('change'));
          if (item.estado && item.estado !== "Serviço") selectEstado.value = item.estado;

          ficheiros = [];
          if (item.fotos && item.fotos.length > 0) {
              item.fotos.forEach(url => ficheiros.push({ file: null, url: url }));
          }

          renderPreview(); atualizarContador();
          tituloFormulario.textContent = "Editar Anúncio";
          botao.textContent = "Guardar Alterações";
          btnCancelarEdicao.style.display = "block";
          btnPartilharWa.style.display = "none";
          window.scrollTo({ top: 0, behavior: 'smooth' });

      } catch (erro) { alert("Erro ao carregar os dados."); }
  };

  btnCancelarEdicao.addEventListener("click", resetarFormulario);

  function resetarFormulario() {
      form.reset(); idAnuncioEmEdicao = null; ficheiros = [];
      renderPreview(); atualizarContador();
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
          alert("Limite de 3 anúncios atingido. Renova o Premium.");
          window.location.href = "premium.html"; return;
      }

      var nome = document.getElementById("nome").value.trim();
      var tipo = document.getElementById("tipo").value.trim();
      var descricao = document.getElementById("descricao").value.trim();
      var local = document.getElementById("local").value.trim();
      var categoria = selectCategoria.value;
      var telefone = document.getElementById("whatsapp").value.replace(/\s/g, "");
      var estado = cfg(categoria).estado ? (selectEstado.value || "Novo") : "Serviço";
      var precoFinal = (cfg(categoria).preco && inputPreco.value) ? Number(inputPreco.value) : null;
      var stockFinal = (cfg(categoria).stock && inputEstoque.value !== "") ? Math.max(0, Math.floor(Number(inputEstoque.value))) : 1;

      if (!nome || !tipo || !local || !categoria || !telefone || !descricao) {
                    aviso("Preenche todos os campos obrigatórios.", true); return;
      }
      if (cfg(categoria).precoObrigatorio && (!precoFinal || precoFinal <= 0)) {
          aviso("O preço é obrigatório.", true); return;
      }

      botao.disabled = true;
      aviso(idAnuncioEmEdicao ? "A guardar..." : "A publicar...", false);

      try {
          var dadosAnuncio = {
              nome, tipo, descricao, estado, local, categoria,
              preco: precoFinal,
              whatsapp: "258" + telefone,
              stock: stockFinal // <-- GRAVA O STOCK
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
                      method: "POST", headers: { apikey: MZ.key, Authorization: "Bearer " + s.access_token, "Content-Type": "image/jpeg", "x-upsert": "true" },
                      body: fComprimido
                  });

                  if (rUpload.ok) { urlsFinais.push(MZ.url + "/storage/v1/object/public/anuncios-fotos/" + caminho); }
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

          aviso(foiEdicao ? "Anúncio atualizado!" : "Anúncio publicado!", false);

          if (!foiEdicao) {
              var urlAnuncio = "https://mzlink.co.mz/vendedor.html?id=" + usuario.id;
                            var textoPreco = precoFinal ? (ehServico(categoria) ? " a partir de " : " a ") + formatarPreco(precoFinal) : "";
              var msgZap = encodeURIComponent("Olha o que encontrei no MZLINK! " + tipo + textoPreco + ". Fala direto comigo: " + urlAnuncio);
              btnPartilharWa.href = "https://wa.me/?text=" + msgZap;
              btnPartilharWa.style.display = "block";
          }

      } catch (err) {
          console.error(err);
          aviso("Erro ao guardar. Tenta novamente.", true);
      }
      botao.disabled = false;
  });

  try {
      await carregarUsuario();
      await listarMeus();
  } catch (e) {
      if (usuario) await listarMeus();
      else window.location.href = "login.html";
  }

})();
