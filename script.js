// ==========================================
// MZLINK - SCRIPT PRINCIPAL (Organizado)
// ==========================================

document.addEventListener("DOMContentLoaded", function () {
  const searchInput = document.getElementById("searchInput");
  const searchButton = document.getElementById("searchButton");
  const results = document.getElementById("results");

  const SUPABASE_URL = "https://uuswtafwkgrzmzbkgnjq.supabase.co";
  const SUPABASE_KEY = "sb_publishable_vd6DmOxZuXD0cVhIJMtbfQ_-8cWtU7P";

  const HEADERS = { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + SUPABASE_KEY, "Content-Type": "application/json" };

  let dados = [];
  window.dados = dados;
  let userAtual = null;

  // --- FUNÇÕES AUXILIARES ---
  window.registarCliqueContato = async function(idAnuncio) {
    try { await fetch(SUPABASE_URL + "/rest/v1/rpc/registar_clique", { method: "POST", headers: HEADERS, body: JSON.stringify({ anuncio_id: idAnuncio }) }); } catch (e) { }
  };

  function normalizar(texto) { return String(texto || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim(); }
  function limpar(texto) { const div = document.createElement("div"); div.textContent = texto; return div.innerHTML; }
  
  // Formata o preço para o padrão moçambicano (ex: 624,00 MT)
  function formatarPreco(valor) {
    return Number(valor).toLocaleString('pt-MZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " MT";
  }

  function ordenarPremiumPrimeiro(lista) { return lista.slice().sort((a, b) => { const aP = a.plano === "premium"; const bP = b.plano === "premium"; if (aP && !bP) return -1; if (!aP && bP) return 1; return 0; }); }
  function ordenarLista(lista) { const filtro = document.getElementById("filtroOrdenacao"); const tipo = filtro ? filtro.value : "recentes"; let l = lista.slice(); if (tipo === "menor_preco") l.sort((a, b) => (parseFloat(a.preco) || 999999) - (parseFloat(b.preco) || 999999)); else if (tipo === "maior_preco") l.sort((a, b) => (parseFloat(b.preco) || 0) - (parseFloat(a.preco) || 0)); else l.sort((a, b) => new Date(b.criado_em || 0) - new Date(a.criado_em || 0)); return l; }
  function gerarEstrelasHTML(media) { const num = Number(media) || 0; let html = ""; for (let i = 1; i <= 5; i++) { if (num >= i) html += "★"; else if (num >= i - 0.5) html += "½"; else html += "☆"; } return html; }

  // --- CARREGAMENTO DE DADOS ---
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
      const resposta = await fetch(SUPABASE_URL + "/rest/v1/profissionais?select=id,nome,tipo,local,preco,fotos,plano,tipo_conta,user_id,estado,media_estrelas,total_avaliacoes,whatsapp,avatar_url,categoria,criado_em&categoria=neq.loja&order=criado_em.desc&limit=30", { headers: HEADERS });
      if (!resposta.ok) throw new Error("Erro " + resposta.status);
      dados = await resposta.json();
      window.dados = dados;
      filtrarEExibir();
    } catch (erro) { 
      console.log("Erro:", erro); 
      if(results) results.innerHTML = "<p style='text-align:center;color:var(--text-muted); grid-column: 1/-1;'>Não foi possível carregar os anúncios.</p>"; 
    }
  }

  // --- RENDERIZAÇÃO DOS CARTÕES ---
  function mostrar(lista, titulo) {
    if (!results) return;
    if (lista.length === 0) { 
      results.innerHTML = '<h3 style="text-align:center; color:var(--text-muted); grid-column: 1/-1; padding: 20px;">Nenhum resultado encontrado.</h3>'; 
      return; 
    }
    lista = ordenarLista(lista); lista = ordenarPremiumPrimeiro(lista);
    
    let html = '';
    lista.forEach(function (item) {
      const msg = encodeURIComponent("Olá " + item.nome + ", vi o seu anúncio no MZLINK.");
      let numero = String(item.whatsapp || "").replace(/\D/g, ""); if (numero && !numero.startsWith("258")) numero = "258" + numero;
      const ehPremium = item.plano === "premium"; const ehEmpresa = item.tipo_conta === "empresa";
      const media = Number(item.media_estrelas) || 0; const total = Number(item.total_avaliacoes) || 0;
      
      let btnAvaliar = "";
      if (userAtual && String(userAtual.id) !== String(item.user_id)) {
        btnAvaliar = `<button class="btn-avaliar-clean btn-avaliar" data-anuncio-id="${item.id}" data-anuncio-nome="${limpar(item.nome)}">Avaliar</button>`;
      }
      const badgePremium = ehPremium ? '<span class="badge-premium">PREMIUM</span>' : '';
      const badgeEmpresa = ehEmpresa ? '<span style="background:#E0F2FE; color:#0369A1; font-size:0.55rem; padding:2px 6px; border-radius:4px; font-weight:800; margin-left:4px;">EMPRESA</span>' : '';
      
      let avaliacaoHTML = total > 0 ? `<div style="font-size: 0.75rem; color: var(--gold); font-weight: bold; margin-top: 2px;">${gerarEstrelasHTML(media)} ${media.toFixed(1)} <span style="color:var(--text-muted);font-size:0.65rem;">(${total})</span></div>` : '<div style="font-size: 0.7rem; color: var(--text-muted); font-style: italic; margin-top: 2px;">Sem avaliações</div>';
      
      const fotos = item.fotos || []; let fotoHTML = "";
      if (fotos.length > 0) {
        const fotosJSON = encodeURIComponent(JSON.stringify(fotos));
        fotoHTML = `<div class="foto-principal-card" data-fotos="${fotosJSON}" data-nome="${limpar(item.nome)}" onclick="abrirGaleria(this, event)">
                      <img src="${fotos[0]}" loading="lazy">
                      ${fotos.length > 1 ? '<span style="position:absolute; bottom:6px; right:6px; background:rgba(0,0,0,0.7); color:#fff; font-size:0.6rem; padding:2px 6px; border-radius:6px;">' + fotos.length + ' Fotos</span>' : ''}
                    </div>`;
      } else { 
        fotoHTML = `<div style="width: 100%; height: 100%; background: var(--surface-card); display: flex; align-items: center; justify-content: center; color: var(--text-muted); font-size: 0.8rem;">Sem Foto</div>`; 
      }
      
      let precoHTML = ""; let botoesHTML = "";
      const isServico = (item.categoria === "servicos" || item.categoria === "profissionais" || item.categoria === "instituicoes" || item.categoria === "empresas");
      
      if (isServico) {
        precoHTML = `<p class="card-subtext" style="font-style: italic;">${item.preco ? 'A partir de ' + formatarPreco(item.preco) : 'Preço a combinar'}</p>`;
        botoesHTML = `<button onclick="event.stopPropagation(); iniciarOrcamento('${item.id}')" class="btn-card btn-orcamento">Orçamento</button>
                      <a class="btn-card btn-ligar" href="tel:+${numero}">Ligar</a>`;
      } else if (item.preco && Number(item.preco) > 0) {
        const precoBase = Number(item.preco); let taxa = precoBase * 0.04; if (taxa > 500) taxa = 500; const precoFinal = precoBase + taxa;
        precoHTML = `<p class="card-price">${formatarPreco(precoFinal)}</p><p class="card-subtext">Proteção MZLINK</p>`;
        botoesHTML = `<button type="button" onclick="event.stopPropagation(); window.iniciarOrcamento('${item.id}')" class="btn-card btn-orcamento">Orçamento</button>
              <a class="btn-card btn-ligar" href="tel:+${numero}">Ligar</a>`;
      } else {
        precoHTML = `<p class="card-subtext" style="font-style: italic;">Preço a combinar</p>`;
        botoesHTML = `<a class="btn-card btn-ligar" href="tel:+${numero}">Ligar</a>
                      <a class="btn-card btn-whatsapp btn-contactar-wa" data-id="${item.id}" href="https://wa.me/${numero}?text=${msg}" target="_blank" rel="noopener">WhatsApp</a>`;
      }
      
      html += `<div class="result-card ${ehPremium ? 'card-premium' : ''}" onclick="guardarVisto('${item.id}')">
                ${badgePremium}
                <div class="card-image-wrapper">${fotoHTML}</div>
                <div class="card-info">
                  <div>
                    <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                      <a href="vendedor.html?id=${item.user_id}" onclick="event.stopPropagation();" style="text-decoration: none; color: inherit; display: block; max-width: 65%;">
                        <h3 class="card-title">${limpar(item.nome)}</h3>
                      </a>
                    </div>
                    <div style="margin: 4px 0; display: flex; justify-content: space-between; align-items: center;">
                      <div>
                        <span class="card-tag">${limpar(item.tipo)}</span>
                        ${badgeEmpresa}
                        <span class="card-location">• ${limpar(item.local)}</span>
                      </div>
                    </div>
                    <div>${avaliacaoHTML}</div>
                  </div>
                  <div>
                    ${precoHTML}
                    <div class="card-actions">${botoesHTML}</div>
                  </div>
                </div>
               </div>`;
    });
    
    results.innerHTML = html;

    results.querySelectorAll(".btn-contactar-wa").forEach(function (btn) { btn.addEventListener("click", function (e) { e.stopPropagation(); const id = this.getAttribute("data-id"); if (id) { window.registarCliqueContato(id); } }); });
    results.querySelectorAll(".btn-avaliar").forEach(function (btn) { btn.addEventListener("click", function (e) { e.stopPropagation(); const id = btn.getAttribute("data-anuncio-id"); const nome = btn.getAttribute("data-anuncio-nome"); if (window.MZAvaliacao) { window.MZAvaliacao.abrir(id, nome); } else { document.getElementById('nomeVendedorAvaliacao').innerText = nome; document.getElementById('modalAvaliacao').style.display = 'flex'; } }); });
  }

  function filtrarEExibir() {
    const termo = searchInput ? normalizar(searchInput.value) : "";
    const cat = document.getElementById("filtroCategoria") ? document.getElementById("filtroCategoria").value : "";
    const prov = document.getElementById("filtroProvincia") ? document.getElementById("filtroProvincia").value : "";
    let l = dados;
    if (cat) l = l.filter(i => normalizar(i.categoria) === normalizar(cat));
    if (prov) l = l.filter(i => normalizar(i.local).includes(normalizar(prov)));
    if (termo) l = l.filter(i => normalizar(i.nome).includes(termo) || normalizar(i.tipo).includes(termo) || normalizar(i.local).includes(termo) || normalizar(i.categoria).includes(termo));
    mostrar(l, "Resultados");
  }

  if (searchButton) searchButton.addEventListener("click", filtrarEExibir);
  if (searchInput) searchInput.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); filtrarEExibir(); } });
  ["filtroCategoria", "filtroProvincia"].forEach(id => { const el = document.getElementById(id); if (el) el.addEventListener("change", filtrarEExibir); });

  // Iniciar
  (async function init() { await carregarUserLogado(); await carregarDados(); })();
});

// ==========================================
// LÓGICA DA GALERIA DE FOTOS PREMIUM
// ==========================================
let galeriaFotos = [];
let galeriaIndex = 0;

window.abrirGaleria = function(el, event) {
    if(event) event.stopPropagation();
    try {
        galeriaFotos = JSON.parse(decodeURIComponent(el.getAttribute("data-fotos")));
        if(galeriaFotos && galeriaFotos.length > 0) {
            galeriaIndex = 0;
            atualizarGaleria();
            document.getElementById('modalGaleria').style.display = 'flex';
            document.body.style.overflow = 'hidden';
        }
    } catch(e) { console.error("Erro na galeria", e); }
};

window.fecharGaleria = function() {
    document.getElementById('modalGaleria').style.display = 'none';
    document.body.style.overflow = 'auto';
};

window.proximaFoto = function() {
    if(galeriaFotos.length === 0) return;
    galeriaIndex = (galeriaIndex + 1) % galeriaFotos.length;
    atualizarGaleria();
};

window.fotoAnterior = function() {
    if(galeriaFotos.length === 0) return;
    galeriaIndex = (galeriaIndex - 1 + galeriaFotos.length) % galeriaFotos.length;
    atualizarGaleria();
};

function atualizarGaleria() {
    if(galeriaFotos.length === 0) return;

    document.getElementById('imgGaleria').src = galeriaFotos[galeriaIndex];
    document.getElementById('galeriaContador').innerText = `${galeriaIndex + 1} / ${galeriaFotos.length}`;
    
    const containerMiniaturas = document.getElementById('galeriaMiniaturas');
    containerMiniaturas.innerHTML = '';
    galeriaFotos.forEach((foto, index) => {
        const img = document.createElement('img');
        img.src = foto;
        img.className = 'galeria-miniatura' + (index === galeriaIndex ? ' ativa' : '');
        img.onclick = () => { galeriaIndex = index; atualizarGaleria(); };
        containerMiniaturas.appendChild(img);
    });

    const setas = document.querySelectorAll('.btn-nav-galeria');
    if(galeriaFotos.length <= 1) {
        setas.forEach(s => s.style.display = 'none');
        containerMiniaturas.style.display = 'none';
    } else {
        setas.forEach(s => s.style.display = 'flex');
        containerMiniaturas.style.display = 'flex';
    }
}

// ==========================================
// MODAL DE PAGAMENTO E CONFIRMAÇÃO
// ==========================================
let produtoAtualCompra = null; 
let valorAtualCompra = 0;

window.iniciarCompraProtegida = function(produtoId, valorTotal) {
    let sessao = null; try { sessao = JSON.parse(localStorage.getItem("mzlink_sessao")); } catch(e) {}
    if (!sessao || !sessao.access_token) { 
        alert("Para comprar com Proteção MZLINK, precisas de estar logado."); 
        window.location.href = "login.html"; 
        return; 
    }
    produtoAtualCompra = produtoId; 
    valorAtualCompra = valorTotal;
    
    // Formata o número para o padrão moçambicano
    document.getElementById('valorTotalPagamento').innerText = valorTotal.toLocaleString('pt-MZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " MT";
    
    document.getElementById('inputComprovativoCompra').value = ""; 
    document.getElementById('msgCodigoCompra').innerText = "";
    document.getElementById('modalPagamento').style.display = 'flex';
};

function fecharModalPagamento() { document.getElementById('modalPagamento').style.display = 'none'; }

document.getElementById('inputComprovativoCompra')?.addEventListener('input', function() {
    const texto = this.value.trim(); const msg = document.getElementById('msgCodigoCompra');
    const apenasCodigo = /^[A-Z0-9]{9,10}$/i.test(texto);
    if (apenasCodigo) { this.value = texto.toUpperCase(); msg.innerText = "Código detetado!"; msg.style.color = "var(--green)"; } else { msg.innerText = ""; }
});

document.getElementById('btnConfirmarPagamento')?.addEventListener('click', async function() {
    const comprovativo = document.getElementById('inputComprovativoCompra').value.trim();
    if (!comprovativo) return alert("Cola o código do comprovativo primeiro.");
    
    // Formata o valor para a mensagem de alerta
    const valorFormatado = valorAtualCompra.toLocaleString('pt-MZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const confirmouValor = confirm(`ATENÇÃO!\n\nConfirmas que transferiste o valor TOTAL de ${valorFormatado} MT?`);
    if (!confirmouValor) return;

    this.innerText = "A processar..."; this.disabled = true;
    
    try {
        let sessao = JSON.parse(localStorage.getItem("mzlink_sessao"));
        const SUPABASE_URL = "https://uuswtafwkgrzmzbkgnjq.supabase.co"; 
        const SUPABASE_KEY = "sb_publishable_vd6DmOxZuXD0cVhIJMtbfQ_-8cWtU7P";
        
        const userRes = await fetch(SUPABASE_URL + "/auth/v1/user", { headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + sessao.access_token } }); 
        const user = await userRes.json();
        
        const produtoRes = await fetch(SUPABASE_URL + "/rest/v1/profissionais?id=eq." + produtoAtualCompra + "&select=user_id,whatsapp,nome", { headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY } }); 
        const produtoDados = await produtoRes.json();
        const vendedorId = produtoDados[0].user_id; const vendedorWhatsapp = produtoDados[0].whatsapp;
        
        const vendaRes = await fetch(SUPABASE_URL + "/rest/v1/vendas_protegidas", { 
            method: "POST", 
            headers: { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + sessao.access_token, "Content-Type": "application/json" }, 
            body: JSON.stringify({ 
                produto_id: produtoAtualCompra, 
                comprador_id: user.id, 
                vendedor_id: vendedorId, 
                valor_produto: valorAtualCompra / 1.04, 
                taxa_mzlink: valorAtualCompra - (valorAtualCompra / 1.04), 
                valor_total: valorAtualCompra, 
                status: "pago", 
                comprovativo: comprovativo, 
                whatsapp_comprador: user.user_metadata?.whatsapp || user.phone || "Não fornecido", 
                whatsapp_vendedor: vendedorWhatsapp 
            }) 
        });
        
        if (vendaRes.ok) { 
            alert("🎉 Pagamento Confirmado com sucesso!"); 
            fecharModalPagamento(); 
            this.innerText = "Confirmar Pagamento"; 
            this.disabled = false;
        } else { throw new Error(); }
    } catch (err) { 
        alert("❌ Erro ao processar. Tenta novamente."); 
        this.innerText = "Confirmar Pagamento"; 
        this.disabled = false; 
    } 
});

// ==========================================
// MODAL DE ORÇAMENTO
// ==========================================
let dadosOrcamentoAtual = null;
window.iniciarOrcamento = function(produtoId) {
    const listaDados = window.dados || [];
    const item = listaDados.find(i => String(i.id) === String(produtoId)); if (!item) return;
    let numero = String(item.whatsapp || "").replace(/\D/g, ""); if (numero && !numero.startsWith("258")) numero = "258" + numero;
    dadosOrcamentoAtual = { id: item.id, nomeVendedor: item.nome, numeroZap: numero, tipoServico: item.tipo };
    document.getElementById('orcamentoDetalhes').value = ""; document.getElementById('orcamentoLocal').value = "";
    document.getElementById('modalOrcamento').style.display = 'flex';
};
function fecharModalOrcamento() { document.getElementById('modalOrcamento').style.display = 'none'; }

document.getElementById('btnEnviarOrcamento')?.addEventListener('click', function() {
    if (!dadosOrcamentoAtual) return; const detalhes = document.getElementById('orcamentoDetalhes').value.trim(); const local = document.getElementById('orcamentoLocal').value.trim();
    if (!detalhes || !local) { alert("Preenche os detalhes e o local."); return; }
    const msgTexto = `Olá *${dadosOrcamentoAtual.nomeVendedor}*, vi o teu serviço no MZLINK!\n\nServiço: ${dadosOrcamentoAtual.tipoServico}\nLocal: ${local}\nDetalhes: ${detalhes}`;
    window.open(`https://wa.me/${dadosOrcamentoAtual.numeroZap}?text=${encodeURIComponent(msgTexto)}`, "_blank");
    if (window.registarCliqueContato) window.registarCliqueContato(dadosOrcamentoAtual.id); fecharModalOrcamento();
});
