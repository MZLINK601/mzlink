function formatarPreco(valor) {
    return Number(valor).toLocaleString('pt-MZ', { minimumFractionDigits: 0, maximumFractionDigits: 0 }) + " MT";
}
function calcularValores(preco) {
    const base = Math.round(Number(preco) || 0);
    const taxa = Math.min(Math.round(base * 0.04), 500);
    return { base: base, taxa: taxa, total: base + taxa };
}

document.addEventListener("DOMContentLoaded", function () {
  const searchInput = document.getElementById("searchInput");
  const searchButton = document.getElementById("searchButton");
  const results = document.getElementById("results");
  const btnVerMais = document.getElementById('btnVerMais');

  if (btnVerMais) btnVerMais.style.display = 'none';

  const SUPABASE_URL = "https://uuswtafwkgrzmzbkgnjq.supabase.co";
  const SUPABASE_KEY = "sb_publishable_vd6DmOxZuXD0cVhIJMtbfQ_-8cWtU7P";
  const HEADERS = { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + SUPABASE_KEY, "Content-Type": "application/json" };

  let dados = []; window.dados = dados; let userAtual = null;
  let paginaAtual = 0;
  const itensPorPagina = 30;
  let carregandoMais = false;
  let fimDaLista = false;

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
  function limpar(texto) { const div = document.createElement("div"); div.textContent = texto; return div.innerHTML.replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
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

  async function carregarDados(isLoadMore = false) {
    if (carregandoMais || fimDaLista) return;
    carregandoMais = true;
    const from = paginaAtual * itensPorPagina;
    const to = from + itensPorPagina - 1;
    const headersComRange = { ...HEADERS, 'Range': `${from}-${to}` };
    try {
      const resposta = await fetch(SUPABASE_URL + "/rest/v1/profissionais?select=id,nome,tipo,local,preco,fotos,plano,premium_ate,tipo_conta,user_id,estado,media_estrelas,total_avaliacoes,whatsapp,avatar_url,categoria,criado_em,stock,vendido&categoria=neq.loja&vendido=eq.false&order=criado_em.desc", { headers: headersComRange });
      if (!resposta.ok) throw new Error();
      const novosDados = await resposta.json();
      if (novosDados.length < itensPorPagina) { fimDaLista = true; if (btnVerMais) btnVerMais.style.display = 'none'; }
      else { if (btnVerMais) btnVerMais.style.display = 'block'; }
      if (isLoadMore) { dados = dados.concat(novosDados); window.dados = dados; }
      else { dados = novosDados; window.dados = dados; }
      paginaAtual++;
      filtrarEExibir();
    } catch (erro) {
      console.error(erro);
      if(results) results.innerHTML = "<p style='text-align:center; grid-column:1/-1; color:var(--text-muted);'>Erro ao carregar os anúncios.</p>";
    } finally {
      carregandoMais = false;
      if (btnVerMais && !fimDaLista) { btnVerMais.innerText = "Ver mais anúncios"; btnVerMais.disabled = false; }
    }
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
      const isServico = (item.categoria === "servicos" || item.categoria === "profissionais" || item.categoria === "instituicoes" || item.categoria === "empresas");

      let stockHTML = "";
      if (isServico) {
          stockHTML = stockAtual > 0 ? `<p class="card-subtext" style="color:var(--green); font-weight:600;">Disponível</p>` : `<p class="card-subtext" style="color:var(--red); font-weight:600;">Indisponível</p>`;
      } else {
          if (stockAtual === 0) { stockHTML = `<p class="card-subtext" style="color:var(--red); font-weight:600;">Esgotado</p>`; }
          else if (stockAtual === 1) { stockHTML = `<p class="card-subtext" style="color:var(--red); font-weight:800; display:flex; align-items:center; gap:4px;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg> Última unidade!</p>`; }
          else if (stockAtual <= 3) { stockHTML = `<p class="card-subtext" style="color:#d97706; font-weight:700; display:flex; align-items:center; gap:4px;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg> Só restam ${stockAtual} unidades!</p>`; }
          else { stockHTML = `<p class="card-subtext" style="color:var(--blue); font-weight:600;">${stockAtual} em stock</p>`; }
      }

      let btnAvaliar = (userAtual && String(userAtual.id) !== String(item.user_id)) ? `<button type="button" class="btn-avaliar-clean btn-avaliar" data-anuncio-id="${item.id}" data-anuncio-nome="${limpar(item.nome)}">Avaliar</button>` : '';
      let avaliacaoHTML = total > 0 ? `<div style="font-size: 0.75rem; color: var(--gold); font-weight: bold; margin-top:2px;">${gerarEstrelasHTML(media)} ${media.toFixed(1)}</div>` : '<div style="font-size: 0.7rem; color: var(--text-muted); font-style: italic; margin-top:2px;">Sem avaliações</div>';

      const fotos = item.fotos || []; let fotoHTML = "";
      if (fotos.length > 0) {
        const fotosJSON = encodeURIComponent(JSON.stringify(fotos));
        fotoHTML = `<div class="foto-principal-card" data-fotos="${fotosJSON}" onclick="abrirGaleria(this, event)"><img src="${fotos[0]}" loading="lazy">${fotos.length > 1 ? '<span style="position:absolute; bottom:6px; right:6px; background:rgba(0,0,0,0.7); color:#fff; font-size:0.6rem; padding:2px 6px; border-radius:6px;">' + fotos.length + ' Fotos</span>' : ''}</div>`;
      } else { fotoHTML = `<div style="background: var(--surface-2); height:100%; display:flex; align-items:center; justify-content:center; font-size:0.8rem; color:var(--text-muted);">Sem Foto</div>`; }

      let jaComprou = false;
      try {
          const comprados = JSON.parse(localStorage.getItem("mzlink_comprados") || "[]");
          jaComprou = comprados.includes(String(item.id));
      } catch(e) {}

      let precoHTML = ""; let botoesHTML = "";
      if (jaComprou) {
          precoHTML = `<p class="card-subtext" style="font-style: italic;">Compra efetuada</p>${stockHTML}`;
          botoesHTML = `<a href="recibo.html" class="btn-card" style="background: var(--blue); color: white; text-decoration: none;">Ver Pedido</a>`;
      } else if (item.preco && Number(item.preco) > 0) {
        const precoFinal = calcularValores(item.preco).total;

        if (precoFinal > 10000) {
            const msgAlto = encodeURIComponent("Olá " + item.nome + ", vi o teu anúncio no MZLINK (" + formatarPreco(Math.round(Number(item.preco))) + "). Como o valor é alto, prefiro falar contigo antes de comprar.");
            precoHTML = `<p class="card-price">${formatarPreco(Math.round(Number(item.preco)))}</p><p class="card-subtext" style="color:#d97706; font-weight:700;">Valor alto — combina com o vendedor</p>${stockHTML}`;
            if (stockAtual <= 0) { botoesHTML = `<button type="button" class="btn-card" style="background:#cbd5e1; color:#475569; cursor:not-allowed;" disabled>Esgotado</button>`; }
            else { botoesHTML = `<a class="btn-card btn-whatsapp" href="https://wa.me/${numero}?text=${msgAlto}" target="_blank" rel="noopener" onclick="event.stopPropagation();">Falar com Vendedor</a>`; }
        } else {
            precoHTML = `<p class="card-price">${formatarPreco(precoFinal)}</p><p class="card-subtext">Proteção MZLINK</p>${stockHTML}`;
            if (stockAtual <= 0) { botoesHTML = `<button type="button" class="btn-card" style="background:#cbd5e1; color:#475569; cursor:not-allowed;" disabled>Esgotado</button>`; }
            else { botoesHTML = `<button type="button" class="btn-card btn-comprar btn-acao-comprar" data-id="${item.id}">Comprar</button>`; }
        }
      } else if (isServico) {
        precoHTML = `<p class="card-subtext" style="font-style: italic;">Preço a combinar</p>${stockHTML}`;
        if (stockAtual <= 0) { botoesHTML = `<button type="button" class="btn-card" style="background:#cbd5e1; color:#475569; cursor:not-allowed;" disabled>Indisponível</button>`; }
        else { botoesHTML = `<button type="button" class="btn-card btn-orcamento btn-acao-orcamento" data-id="${item.id}">Orçamento</button><a class="btn-card btn-ligar" href="tel:+${numero}">Ligar</a>`; }
      } else {
        precoHTML = `<p class="card-subtext" style="font-style: italic;">Preço a combinar</p>${stockHTML}`;
        botoesHTML = `<a class="btn-card btn-ligar" href="tel:+${numero}">Ligar</a><a class="btn-card btn-whatsapp btn-contactar-wa" data-id="${item.id}" href="https://wa.me/${numero}?text=${msg}" target="_blank" rel="noopener">WhatsApp</a>`;
      }

      html += `<div class="result-card ${ehPremium ? 'card-premium' : ''}" onclick="window.guardarVisto('${item.id}')">
                ${ehPremium ? '<span class="badge-premium">PREMIUM</span>' : ''}
                <div class="card-image-wrapper">${fotoHTML}</div>
                <div class="card-info">
                  <div>
                    <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                      <a href="vendedor.html?id=${item.user_id}" style="max-width: 65%;" onclick="event.stopPropagation();"><h3 class="card-title">${limpar(item.nome)}</h3></a>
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
    results.querySelectorAll(".btn-acao-comprar").forEach(btn => {
        btn.addEventListener("click", (e) => { e.stopPropagation(); window.iniciarCompraProtegida(btn.getAttribute('data-id')); });
    });
    results.querySelectorAll(".btn-acao-orcamento").forEach(btn => {
        btn.addEventListener("click", (e) => { e.stopPropagation(); window.iniciarOrcamento(btn.getAttribute('data-id')); });
    });
    results.querySelectorAll(".btn-avaliar").forEach(btn => {
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const idAnuncio = btn.getAttribute("data-anuncio-id");
            const nomeAnuncio = btn.getAttribute("data-anuncio-nome");
            if (window.MZAvaliacao && typeof window.MZAvaliacao.abrir === "function") {
                window.MZAvaliacao.abrir(idAnuncio, nomeAnuncio);
            } else {
                alert("O sistema de avaliações ainda não carregou. Actualiza a página e tenta de novo.");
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

  if (btnVerMais) {
      btnVerMais.addEventListener('click', function() {
          this.innerText = "A carregar...";
          this.disabled = true;
          carregarDados(true);
      });
  }

  (async function init() { await carregarUserLogado(); await carregarDados(false); })();
});

// ==========================================
// PAGAMENTO
// ==========================================
let produtoAtualCompra = null; let valorAtualCompra = 0;

window.iniciarCompraProtegida = async function(produtoId) {
    const modal = document.getElementById('modalPagamento');
    if (!modal) { alert("Não foi possível abrir o pagamento. Atualiza a página."); return; }

    const item = (window.dados || []).find(function (d) { return String(d.id) === String(produtoId); });
    if (!item || !(Number(item.preco) > 0)) { alert("Este anúncio não está disponível para compra."); return; }
    if (item.stock !== null && item.stock !== undefined && Number(item.stock) <= 0) { alert("Este produto esta esgotado."); return; }

    let sessao = null;
    try { if (typeof MZ !== "undefined" && typeof MZ.sessaoValida === "function") { sessao = await MZ.sessaoValida(); } } catch(e) { }
    if (!sessao) { try { sessao = JSON.parse(localStorage.getItem("mzlink_sessao") || "null"); } catch(e) {} }

    if (!sessao || !sessao.access_token) {
        alert("Atenção: Para comprar com Proteção MZLINK, precisas de estar logado.");
        window.location.href = "login.html";
        return;
    }

    produtoAtualCompra = produtoId;
    valorAtualCompra = calcularValores(item.preco).total;

    document.getElementById('valorTotalPagamento').innerText = formatarPreco(valorAtualCompra);
    document.getElementById('inputComprovativoCompra').value = "";
    const m = document.getElementById('modalPagamento');
    m.querySelector('div > div')?.style && (document.getElementById('formularioPagamento').style.display = 'block');
    const sucesso = document.getElementById('telaSucesso');
    if (sucesso) sucesso.style.display = 'none';
    m.style.display = 'flex';
};

function fecharModalPagamento() {
    const m = document.getElementById('modalPagamento');
    if (m) {
        m.style.display = 'none';
        const form = document.getElementById('formularioPagamento');
        const sucesso = document.getElementById('telaSucesso');
        if (form) form.style.display = 'block';
        if (sucesso) sucesso.style.display = 'none';
    }
}

document.getElementById('btnConfirmarPagamento')?.addEventListener('click', async function() {
    const btn = this;
    const comprovativo = document.getElementById('inputComprovativoCompra').value.trim();
    if (comprovativo.length < 6) return alert("Cola o código completo do SMS de confirmação.");

    btn.innerText = "A processar..."; btn.disabled = true;
    try {
        let sessao = null;
        try { sessao = await MZ.sessaoValida(); } catch(e) {}
        if (!sessao) { try { sessao = JSON.parse(localStorage.getItem("mzlink_sessao")); } catch(e) {} }
        if (!sessao || !sessao.access_token) { alert("A tua sessão expirou. Entra outra vez."); window.location.href = "login.html"; return; }

        const user = await (await fetch(MZ.url + "/auth/v1/user", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } })).json();
        if (!user || !user.id) throw new Error("Sem utilizador");

        const prod = await (await fetch(MZ.url + "/rest/v1/profissionais?id=eq." + encodeURIComponent(produtoAtualCompra) + "&select=whatsapp", { headers: { apikey: MZ.key } })).json();
        const whatsapp_vendedor = prod && prod[0] ? prod[0].whatsapp : "";

        const venda = await fetch(MZ.url + "/rest/v1/vendas_protegidas", {
            method: "POST",
            headers: { "apikey": MZ.key, "Authorization": "Bearer " + sessao.access_token, "Content-Type": "application/json" },
            body: JSON.stringify({ produto_id: produtoAtualCompra, comprovativo: comprovativo, whatsapp_comprador: user.email, whatsapp_vendedor: whatsapp_vendedor })
        });

        if (!venda.ok) { const erro = await venda.json(); throw new Error(erro.message || "Não foi possível processar a compra."); }

        try {
            let comprados = JSON.parse(localStorage.getItem("mzlink_comprados") || "[]");
            if (!comprados.includes(String(produtoAtualCompra))) comprados.push(String(produtoAtualCompra));
            localStorage.setItem("mzlink_comprados", JSON.stringify(comprados));
        } catch(e) {}

        const form = document.getElementById('formularioPagamento');
        const sucesso = document.getElementById('telaSucesso');
        if (form) form.style.display = 'none';
        if (sucesso) sucesso.style.display = 'block';

    } catch (e) {
        console.error(e);
        alert(e.message || "Erro ao processar.");
    } finally {
        btn.innerText = "Confirmar Pagamento";
        btn.disabled = false;
    }
});

// ===== GALERIA =====
let galeriaFotos = []; let galeriaIndex = 0;
window.abrirGaleria = function(el, event) {
    if(event) event.stopPropagation();
    try {
        galeriaFotos = JSON.parse(decodeURIComponent(el.getAttribute("data-fotos")));
        if(galeriaFotos.length > 0) {
            galeriaIndex = 0;
            atualizarGaleria();
            document.getElementById('modalGaleria').style.display = 'flex';
            document.body.style.overflow = 'hidden';
        }
    } catch(e) {}
};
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

// ===== ORÇAMENTO =====
let orcamentoAtualId = null;
window.iniciarOrcamento = function(id) {
    orcamentoAtualId = id;
    document.getElementById('orcamentoDetalhes').value = "";
    const local = document.getElementById('orcamentoLocal');
    if (local) local.value = "";
    document.getElementById('modalOrcamento').style.display = 'flex';
};
function fecharModalOrcamento() { document.getElementById('modalOrcamento').style.display = 'none'; }
document.getElementById('btnEnviarOrcamento')?.addEventListener('click', function() {
    const item = (window.dados || []).find(function (d) { return String(d.id) === String(orcamentoAtualId); });
    const detalhes = document.getElementById('orcamentoDetalhes').value.trim();
    const local = (document.getElementById('orcamentoLocal')?.value || "").trim();
    if (!detalhes) return alert("Escreve o que precisas.");
    let numero = String(item && item.whatsapp || "").replace(/\D/g, "");
    if (!numero) return alert("Este vendedor não tem WhatsApp disponível.");
    if (!numero.startsWith("258")) numero = "258" + numero;
    const msg = "Olá " + item.nome + ", vi o seu anúncio no MZLINK e gostaria de um orçamento.\n\nO que preciso: " + detalhes + (local ? "\nLocal: " + local : "");
    window.open("https://wa.me/" + numero + "?text=" + encodeURIComponent(msg), "_blank", "noopener");
    fecharModalOrcamento();
});
