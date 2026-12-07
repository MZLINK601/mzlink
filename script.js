document.addEventListener("DOMContentLoaded", function () {
  const searchInput = document.getElementById("searchInput");
  const searchButton = document.getElementById("searchButton");
  const results = document.getElementById("results");

  const SUPABASE_URL = "https://uuswtafwkgrzmzbkgnjq.supabase.co";
  const SUPABASE_KEY = "sb_publishable_vd6DmOxZuXD0cVhIJMtbfQ_-8cWtU7P";
  const HEADERS = { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + SUPABASE_KEY, "Content-Type": "application/json" };

  let dados = []; window.dados = dados; let userAtual = null;

  // ===== FUNÇÕES AUXILIARES =====
  window.guardarVisto = function(id) {
    if (!id) return;
    try {
      let vistos = JSON.parse(localStorage.getItem("mzlink_vistos") || "[]");
      vistos = vistos.filter(v => v !== String(id));
      vistos.unshift(String(id));
      if (vistos.length > 5) vistos.pop();
      localStorage.setItem("mzlink_vistos", JSON.stringify(vistos));
    } catch(e) { }
  };

  window.registarCliqueContato = async function(idAnuncio) { 
    try { await fetch(SUPABASE_URL + "/rest/v1/rpc/registar_clique", { method: "POST", headers: HEADERS, body: JSON.stringify({ anuncio_id: idAnuncio }) }); } catch (e) { } 
  };

  function normalizar(texto) { return String(texto || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim(); }
  function limpar(texto) { const div = document.createElement("div"); div.textContent = texto; return div.innerHTML; }
  function formatarPreco(valor) { return Number(valor).toLocaleString('pt-MZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " MT"; }
  function ordenarPremiumPrimeiro(lista) { return lista.slice().sort((a, b) => { const aP = a.plano === "premium"; const bP = b.plano === "premium"; if (aP && !bP) return -1; if (!aP && bP) return 1; return 0; }); }
  function ordenarLista(lista) { const tipo = document.getElementById("filtroOrdenacao")?.value || "recentes"; let l = lista.slice(); if (tipo === "menor_preco") l.sort((a, b) => (parseFloat(a.preco) || 999999) - (parseFloat(b.preco) || 999999)); else if (tipo === "maior_preco") l.sort((a, b) => (parseFloat(b.preco) || 0) - (parseFloat(a.preco) || 0)); else l.sort((a, b) => new Date(b.criado_em || 0) - new Date(a.criado_em || 0)); return l; }
  function gerarEstrelasHTML(media) { const num = Number(media) || 0; let html = ""; for (let i = 1; i <= 5; i++) { if (num >= i) html += "★"; else if (num >= i - 0.5) html += "½"; else html += "☆"; } return html; }

  async function carregarUserLogado() {
    try {
      if (typeof MZ === "undefined" || !MZ.sessaoValida) return;
      const sessao = await MZ.sessaoValida(); if (!sessao || !sessao.access_token) return;
      const r = await fetch(SUPABASE_URL + "/auth/v1/user", { headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + sessao.access_token } });
      if (r.ok) userAtual = await r.json();
    } catch (e) { }
  }

  async function carregarDados() {
    try {
      const resposta = await fetch(SUPABASE_URL + "/rest/v1/profissionais?select=id,nome,tipo,local,preco,fotos,plano,premium_ate,tipo_conta,user_id,estado,media_estrelas,total_avaliacoes,whatsapp,avatar_url,categoria,criado_em,stock,vendido&categoria=neq.loja&vendido=eq.false&order=criado_em.desc&limit=30", { headers: HEADERS });
      if (!resposta.ok) throw new Error();
      dados = await resposta.json(); window.dados = dados; filtrarEExibir();
    } catch (erro) { if(results) results.innerHTML = "<p style='text-align:center; grid-column:1/-1; color:var(--text-muted);'>Erro ao carregar os anúncios.</p>"; }
  }

  function mostrar(lista) {
    if (!results) return;
    if (lista.length === 0) { results.innerHTML = '<h3 style="text-align:center; grid-column: 1/-1; padding:20px;">Nenhum resultado encontrado.</h3>'; return; }
    
    lista = ordenarLista(lista); lista = ordenarPremiumPrimeiro(lista);
    let html = '';
    
    lista.forEach(function (item) {
      const msg = encodeURIComponent("Olá " + item.nome + ", vi o seu anúncio no MZLINK.");
      let numero = String(item.whatsapp || "").replace(/\D/g, ""); if (numero && !numero.startsWith("258")) numero = "258" + numero;
      
      const dataExp = item.premium_ate ? new Date(item.premium_ate) : null;
      const ehPremium = item.plano === "premium" && (!dataExp || dataExp > new Date());
      
      const media = Number(item.media_estrelas) || 0; const total = Number(item.total_avaliacoes) || 0;
      const stockAtual = item.stock !== null && item.stock !== undefined ? Number(item.stock) : 1; 
      
      const stockHTML = stockAtual > 0 
          ? `<p class="card-subtext" style="color:var(--blue); font-weight:600;">${stockAtual} em stock</p>` 
          : `<p class="card-subtext" style="color:var(--red); font-weight:600;">Esgotado</p>`;
      
      let btnAvaliar = (userAtual && String(userAtual.id) !== String(item.user_id)) ? `<button type="button" class="btn-avaliar-clean btn-avaliar" data-anuncio-id="${item.id}" data-anuncio-nome="${limpar(item.nome)}">Avaliar</button>` : '';
      let avaliacaoHTML = total > 0 ? `<div style="font-size: 0.75rem; color: var(--gold); font-weight: bold; margin-top:2px;">${gerarEstrelasHTML(media)} ${media.toFixed(1)}</div>` : '<div style="font-size: 0.7rem; color: var(--text-muted); font-style: italic; margin-top:2px;">Sem avaliações</div>';
      
      const fotos = item.fotos || []; let fotoHTML = "";
      if (fotos.length > 0) {
        const fotosJSON = encodeURIComponent(JSON.stringify(fotos));
        fotoHTML = `<div class="foto-principal-card" data-fotos="${fotosJSON}" onclick="abrirGaleria(this, event)"><img src="${fotos[0]}" loading="lazy">${fotos.length > 1 ? '<span style="position:absolute; bottom:6px; right:6px; background:rgba(0,0,0,0.7); color:#fff; font-size:0.6rem; padding:2px 6px; border-radius:6px;">' + fotos.length + ' Fotos</span>' : ''}</div>`;
      } else { fotoHTML = `<div style="background: var(--surface-2); height:100%; display:flex; align-items:center; justify-content:center; font-size:0.8rem; color:var(--text-muted);">Sem Foto</div>`; }
      
      let precoHTML = ""; let botoesHTML = "";
      const isServico = (item.categoria === "servicos" || item.categoria === "profissionais" || item.categoria === "instituicoes" || item.categoria === "empresas");
      
      if (item.preco && Number(item.preco) > 0) {
        const precoBase = Number(item.preco); let taxa = precoBase * 0.04; if (taxa > 500) taxa = 500; const precoFinal = precoBase + taxa;
        precoHTML = `<p class="card-price">${formatarPreco(precoFinal)}</p><p class="card-subtext">Proteção MZLINK</p>${stockHTML}`;
        
        if (stockAtual <= 0) {
            botoesHTML = `<button type="button" class="btn-card" style="background:#cbd5e1; color:#475569; cursor:not-allowed;" disabled>Esgotado</button>`;
        } else {
            // USAR data-* E addEventListener (mais fiável que onclick inline)
            botoesHTML = `<button type="button" class="btn-card btn-comprar btn-acao-comprar" data-id="${item.id}" data-valor="${precoFinal}">Comprar</button>`;
        }
      } else if (isServico) {
        precoHTML = `<p class="card-subtext" style="font-style: italic;">Preço a combinar</p>${stockHTML}`;
        
        if (stockAtual <= 0) {
            botoesHTML = `<button type="button" class="btn-card" style="background:#cbd5e1; color:#475569; cursor:not-allowed;" disabled>Indisponível</button>`;
        } else {
            botoesHTML = `<button type="button" class="btn-card btn-orcamento btn-acao-orcamento" data-id="${item.id}">Orçamento</button><a class="btn-card btn-ligar" href="tel:+${numero}">Ligar</a>`;
        }
      } else {
        precoHTML = `<p class="card-subtext" style="font-style: italic;">Preço a combinar</p>${stockHTML}`;
        botoesHTML = `<a class="btn-card btn-ligar" href="tel:+${numero}">Ligar</a><a class="btn-card btn-whatsapp btn-contactar-wa" data-id="${item.id}" href="https://wa.me/${numero}?text=${msg}" target="_blank" rel="noopener">WhatsApp</a>`;
      }
      
      html += `<div class="result-card ${ehPremium ? 'card-premium' : ''}">
                ${ehPremium ? '<span class="badge-premium">PREMIUM</span>' : ''}
                <div class="card-image-wrapper">${fotoHTML}</div>
                <div class="card-info">
                  <div>
                    <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                      <a href="vendedor.html?id=${item.user_id}" style="max-width: 65%;"><h3 class="card-title">${limpar(item.nome)}</h3></a>
                      ${btnAvaliar}
                    </div>
                    <div style="margin: 4px 0;"><span class="card-tag">${limpar(item.tipo)}</span> <span class="card-location">• ${limpar(item.local)}</span></div>
                    <div>${avaliacaoHTML}</div>
                  </div>
                  <div>${precoHTML}<div class="card-actions">${botoesHTML}</div></div>
                </div>
               </div>`;
    });
    results.innerHTML = html;

    // ===== LIGAR OS BOTÕES (FORMA FIÁVEL) =====
    results.querySelectorAll('.btn-acao-comprar').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-id');
        const valor = Number(btn.getAttribute('data-valor'));
        window.iniciarCompraProtegida(id, valor);
      });
    });

    results.querySelectorAll('.btn-acao-orcamento').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-id');
        window.iniciarOrcamento(id);
      });
    });

    results.querySelectorAll('.btn-avaliar').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        document.getElementById('nomeVendedorAvaliacao').innerText = btn.getAttribute("data-anuncio-nome");
        document.getElementById('modalAvaliacao').style.display = 'flex';
      });
    });

    // Click no cartão inteiro guarda nos vistos (mas sem interferir nos botões)
    results.querySelectorAll('.result-card').forEach(card => {
      card.addEventListener('click', () => {
        const link = card.querySelector('.card-title')?.closest('a');
        if (link) {
          const href = link.getAttribute('href');
          const match = href.match(/id=([^&]+)/);
          if (match) window.guardarVisto(match[1]);
        }
      });
    });
  }

  function filtrarEExibir() {
    const termo = searchInput ? normalizar(searchInput.value) : "";
    const cat = document.getElementById("filtroCategoria")?.value || "";
    const prov = document.getElementById("filtroProvincia")?.value || "";
    let l = dados;
    if (cat) l = l.filter(i => normalizar(i.categoria) === normalizar(cat));
    if (prov) l = l.filter(i => normalizar(i.local).includes(normalizar(prov)));
    if (termo) l = l.filter(i => normalizar(i.nome).includes(termo) || normalizar(i.tipo).includes(termo) || normalizar(i.local).includes(termo));
    mostrar(l);
  }

  if (searchButton) searchButton.addEventListener("click", filtrarEExibir);
  if (searchInput) searchInput.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); filtrarEExibir(); } });
  ["filtroCategoria", "filtroProvincia"].forEach(id => { document.getElementById(id)?.addEventListener("change", filtrarEExibir); });

  (async function init() { await carregarUserLogado(); await carregarDados(); })();
});

// ===== GALERIA =====
let galeriaFotos = []; let galeriaIndex = 0;
window.abrirGaleria = function(el, event) { if(event) event.stopPropagation(); try { galeriaFotos = JSON.parse(decodeURIComponent(el.getAttribute("data-fotos"))); if(galeriaFotos.length > 0) { galeriaIndex = 0; atualizarGaleria(); document.getElementById('modalGaleria').style.display = 'flex'; document.body.style.overflow = 'hidden'; } } catch(e) {} };
window.fecharGaleria = function() { document.getElementById('modalGaleria').style.display = 'none'; document.body.style.overflow = 'auto'; };
window.proximaFoto = function() { galeriaIndex = (galeriaIndex + 1) % galeriaFotos.length; atualizarGaleria(); };
window.fotoAnterior = function() { galeriaIndex = (galeriaIndex - 1 + galeriaFotos.length) % galeriaFotos.length; atualizarGaleria(); };
function atualizarGaleria() {
    if(galeriaFotos.length === 0) return;
    document.getElementById('imgGaleria').src = galeriaFotos[galeriaIndex];
    document.getElementById('galeriaContador').innerText = `${galeriaIndex + 1} / ${galeriaFotos.length}`;
    document.getElementById('galeriaMiniaturas').innerHTML = galeriaFotos.map((f, i) => `<img src="${f}" class="galeria-miniatura ${i === galeriaIndex ? 'ativa' : ''}" onclick="galeriaIndex=${i};atualizarGaleria();">`).join('');
    const setas = document.querySelectorAll('.btn-nav-galeria');
    setas.forEach(s => s.style.display = galeriaFotos.length <= 1 ? 'none' : 'flex');
}

// ===== PAGAMENTO (VERSÃO BLINDADA) =====
let produtoAtualCompra = null; let valorAtualCompra = 0;

window.iniciarCompraProtegida = async function(produtoId, valorTotal) {
    // 1. Verificar se o modal existe
    const modal = document.getElementById('modalPagamento');
    if (!modal) {
        alert("ERRO: O modal de pagamento não existe nesta página. Contacta o suporte.");
        return;
    }

    // 2. Verificar sessão (usa MZ.sessaoValida, a forma correta)
    let sessao = null;
    try {
        if (typeof MZ !== "undefined" && typeof MZ.sessaoValida === "function") {
            sessao = await MZ.sessaoValida();
        }
    } catch(e) { console.log("Erro sessão:", e); }

    // Fallback para localStorage
    if (!sessao) {
        try { sessao = JSON.parse(localStorage.getItem("mzlink_sessao") || "null"); } catch(e) {}
    }

    if (!sessao || !sessao.access_token) {
        alert("Para comprar com Proteção MZLINK, precisas de estar logado.\n\nVais ser redirecionado para o login.");
        window.location.href = "login.html";
        return;
    }

    // 3. Tudo OK, abre o modal
    produtoAtualCompra = produtoId;
    valorAtualCompra = Number(valorTotal);
    document.getElementById('valorTotalPagamento').innerText = formatarPreco(valorTotal);
    document.getElementById('inputComprovativoCompra').value = "";
    if (document.getElementById('msgCodigoCompra')) document.getElementById('msgCodigoCompra').innerText = "";
    modal.style.display = 'flex';
};

function fecharModalPagamento() { 
    const m = document.getElementById('modalPagamento');
    if (m) m.style.display = 'none'; 
}

document.getElementById('btnConfirmarPagamento')?.addEventListener('click', async function() {
    const comprovativo = document.getElementById('inputComprovativoCompra').value.trim();
    if (!comprovativo) return alert("Cola o código do comprovativo.");
    
    this.innerText = "A processar..."; this.disabled = true;
    try {
        let sessao = await MZ.sessaoValida();
        if (!sessao) sessao = JSON.parse(localStorage.getItem("mzlink_sessao"));
        
        const user = await (await fetch(MZ.url + "/auth/v1/user", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } })).json();
        const prod = await (await fetch(MZ.url + "/rest/v1/profissionais?id=eq." + produtoAtualCompra + "&select=user_id,whatsapp,stock", { headers: { apikey: MZ.key } })).json();
        
        const venda = await fetch(MZ.url + "/rest/v1/vendas_protegidas", { 
            method: "POST", headers: { "apikey": MZ.key, "Authorization": "Bearer " + sessao.access_token, "Content-Type": "application/json" }, 
            body: JSON.stringify({ produto_id: produtoAtualCompra, comprador_id: user.id, vendedor_id: prod[0].user_id, valor_produto: valorAtualCompra / 1.04, taxa_mzlink: valorAtualCompra - (valorAtualCompra / 1.04), valor_total: valorAtualCompra, status: "pago", comprovativo, whatsapp_comprador: user.email, whatsapp_vendedor: prod[0].whatsapp }) 
        });
        
        if (venda.ok) { 
            const stockAtual = prod[0].stock !== null ? Number(prod[0].stock) : 1;
            const novoStock = Math.max(0, stockAtual - 1);
            
            await fetch(MZ.url + "/rest/v1/profissionais?id=eq." + produtoAtualCompra, {
                method: "PATCH", headers: { apikey: MZ.key, "Authorization": "Bearer " + sessao.access_token, "Content-Type": "application/json" },
                body: JSON.stringify({ stock: novoStock, vendido: novoStock <= 0 })
            });
            
            alert("Pagamento Confirmado! O stock foi atualizado."); 
            fecharModalPagamento(); 
            location.reload();
        } else { throw new Error(); }
    } catch (e) { alert("Erro ao processar."); } finally { this.textContent = "Confirmar Pagamento"; this.disabled = false; }
});

// ===== ORÇAMENTO =====
window.iniciarOrcamento = function(id) { 
    document.getElementById('orcamentoDetalhes').value = ""; 
    document.getElementById('modalOrcamento').style.display = 'flex'; 
};
function fecharModalOrcamento() { document.getElementById('modalOrcamento').style.display = 'none'; }
document.getElementById('btnEnviarOrcamento')?.addEventListener('click', function() { alert("Orçamento enviado via WhatsApp (simulação)"); fecharModalOrcamento(); });
