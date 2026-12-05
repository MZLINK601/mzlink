document.addEventListener("DOMContentLoaded", async function () {
    const SUPABASE_URL = "https://uuswtafwkgrzmzbkgnjq.supabase.co";
    const SUPABASE_KEY = "sb_publishable_vd6DmOxZuXD0cVhIJMtbfQ_-8cWtU7P";

    const lojaProfile = document.getElementById("lojaProfile");
    const results = document.getElementById("results");

    // 1. Pega o ID do vendedor na URL
    const urlParams = new URLSearchParams(window.location.search);
    const vendedorId = urlParams.get('id');

    if (!vendedorId) {
        lojaProfile.innerHTML = "<h2>Vendedor não encontrado.</h2><a href='index.html' class='btn-loja' style='background:var(--dark-green); margin-top:20px;'>Voltar ao Início</a>";
        return;
    }

    // ===== A MÁGICA DAS VISUALIZAÇÕES =====
    try {
        fetch(SUPABASE_URL + "/rest/v1/rpc/registar_visualizacao", {
            method: "POST",
            headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
            body: JSON.stringify({ user_uuid: vendedorId })
        });
    } catch (e) { /* silencioso */ }

    try {
        // 2. Vai buscar todos os anúncios deste vendedor
        const res = await fetch(SUPABASE_URL + `/rest/v1/profissionais?user_id=eq.${vendedorId}&order=criado_em.desc`, {
            headers: { apikey: SUPABASE_KEY }
        });
        const todosDados = await res.json();

        if (todosDados.length === 0) {
            lojaProfile.innerHTML = "<h2>Loja sem anúncios.</h2><a href='index.html' class='btn-loja' style='background:var(--dark-green); margin-top:20px;'>Voltar ao Início</a>";
            return;
        }

        // 3. Separa a linha do Perfil da Loja dos Anúncios reais
        const perfilLoja = todosDados.find(item => item.categoria === 'loja') || todosDados[0];
        const listaAnuncios = todosDados.filter(item => item.categoria !== 'loja');

        // 4. Monta o Cabeçalho da Loja (NOVO DESIGN VIVA)
        const isPremium = perfilLoja.plano === "premium";
        const isEmpresa = perfilLoja.tipo_conta === "empresa";
        const inicial = perfilLoja.nome.charAt(0).toUpperCase();
        
        let badgesHTML = `
            <span class="${isPremium ? 'badge-premium' : 'badge-basico'}">${isPremium ? 'PREMIUM' : 'Básico'}</span>
            ${isEmpresa ? '<span class="badge-basico" style="background:#E0F2FE; color:#0369A1;">EMPRESA</span>' : ''}
        `;

        let avaliacaoHTML = "";
        if (perfilLoja.total_avaliacoes > 0) {
            avaliacaoHTML = `<div class="loja-rating">★ ${Number(perfilLoja.media_estrelas).toFixed(1)} <span style="color:var(--text-muted); font-size:0.8rem; font-weight:normal;">(${perfilLoja.total_avaliacoes} avaliações)</span></div>`;
        } else {
            avaliacaoHTML = `<div class="loja-rating" style="color:var(--text-muted);">Sem avaliações ainda</div>`;
        }

        let numLoja = String(perfilLoja.whatsapp || "").replace(/\D/g, "");
        if (numLoja && !numLoja.startsWith("258")) numLoja = "258" + numLoja;
        
        const msgLoja = encodeURIComponent("Olá " + perfilLoja.nome + ", vi a sua loja no MZLINK e gostaria de falar consigo.");

        lojaProfile.innerHTML = `
            <div class="loja-avatar">${inicial}</div>
            <h1 class="loja-nome">
                ${perfilLoja.nome}
                ${badgesHTML}
            </h1>
            <div class="loja-info">
                <span>📍 ${perfilLoja.local}</span>
            </div>
            ${avaliacaoHTML}
            
            <div class="loja-acoes">
                <a href="https://wa.me/${numLoja}?text=${msgLoja}" target="_blank" class="btn-loja">Falar com a Loja</a>
            </div>
        `;

        // 5. Monta a grelha de anúncios (NOVO DESIGN VIVA)
        results.innerHTML = ""; 

        if (listaAnuncios.length === 0) {
            results.innerHTML = "<p style='text-align:center; color:var(--text-muted); grid-column: 1/-1;'>Este vendedor ainda não publicou produtos.</p>";
        }

        listaAnuncios.forEach(item => {
            const fotos = item.fotos || [];
            const imgHTML = fotos.length > 0 
                ? `<img src="${fotos[0]}" alt="${item.tipo}" loading="lazy">` 
                : `<div style="height:100%; background:var(--surface-2); display:flex; align-items:center; justify-content:center; color:var(--text-muted); font-size:0.8rem;">Sem foto</div>`;
            
            let numAnuncio = String(item.whatsapp || "").replace(/\D/g, "");
            if (numAnuncio && !numAnuncio.startsWith("258")) numAnuncio = "258" + numAnuncio;
            const msgAnuncio = encodeURIComponent("Olá " + item.nome + ", vi o seu anúncio '" + item.tipo + "' no MZLINK e gostaria de saber mais.");

            let precoHTML = "";
            let botoesHTML = "";

            if (item.preco && Number(item.preco) > 0) {
                // Preço Fixo -> Escrow
                const precoBase = Number(item.preco);
                let taxa = precoBase * 0.04; 
                if (taxa > 500) taxa = 500; 
                const precoFinal = precoBase + taxa;

                precoHTML = `<p class="card-price">${formatarPreco(precoFinal)}</p><p class="card-subtext">Proteção MZLINK</p>`;
                botoesHTML = `<button onclick="iniciarCompraProtegida('${item.id}', ${precoFinal})" class="btn-card btn-comprar">Comprar</button>`;
            } else {
                // Preço a Combinar -> Orçamento
                precoHTML = `<p class="card-price" style="color:var(--text-muted); font-size:1rem;">Preço a combinar</p>`;
                botoesHTML = `<a href="https://wa.me/${numAnuncio}?text=${msgAnuncio}" class="btn-card btn-orcamento" target="_blank" style="text-decoration:none;">Orçamento</a>`;
            }

            results.innerHTML += `
                <div class="result-card">
                    <div class="card-image-wrapper">
                        <div class="foto-principal-card">${imgHTML}</div>
                    </div>
                    <div class="card-info">
                        <div>
                            <h3 class="card-title">${item.tipo}</h3>
                            <div style="margin: 4px 0;"><span class="card-tag">${item.estado || 'Usado'}</span></div>
                        </div>
                        <div>
                            ${precoHTML}
                            <div class="card-actions">${botoesHTML}</div>
                        </div>
                    </div>
                </div>
            `;
        });

    } catch (erro) {
        console.error("Erro ao carregar perfil do vendedor:", erro);
        lojaProfile.innerHTML = "<h2>Erro ao carregar a loja.</h2>";
    }
});

// Função Auxiliar de Preço
function formatarPreco(valor) {
    return Number(valor).toLocaleString('pt-MZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " MT";
}

function fecharModalPagamento() { 
    document.getElementById('modalPagamento').style.display = 'none'; 
}

// ==========================================
// LÓGICA DO MODAL DE PAGAMENTO PROTEGIDO
// ==========================================
let produtoAtualCompra = null;
let valorAtualCompra = 0;

window.iniciarCompraProtegida = function(produtoId, valorTotal) {
    let sessao = null;
    try { sessao = JSON.parse(localStorage.getItem("mzlink_sessao")); } catch(e) {}

    if (!sessao || !sessao.access_token) {
        alert("Para comprar com Proteção MZLINK, precisas de estar logado.\n\nVais ser redirecionado para o login.");
        window.location.href = "login.html";
        return;
    }

    produtoAtualCompra = produtoId;
    valorAtualCompra = valorTotal;

    document.getElementById('valorTotalPagamento').innerText = formatarPreco(valorTotal);
    document.getElementById('inputComprovativoCompra').value = "";
    document.getElementById('msgCodigoCompra').innerText = "";
    document.getElementById('modalPagamento').style.display = 'flex';
};

document.getElementById('inputComprovativoCompra')?.addEventListener('input', function() {
    const texto = this.value.trim();
    const msg = document.getElementById('msgCodigoCompra');
    
    const regexMpesa = /(?:Confirmado|ID|TxID|Ref)\s*([A-Z0-9]{9,10})/i;
    const matchMpesa = texto.match(regexMpesa);
    const regexEmola = /\b\d{10}\b/;
    const matchEmola = texto.match(regexEmola);

    let codigo = null;
    let valido = false;
    const apenasCodigo = /^[A-Z0-9]{9,10}$/i.test(texto);

    if (apenasCodigo) {
        codigo = texto.toUpperCase();
        valido = true;
    } else if (matchMpesa && matchMpesa[1]) {
        codigo = matchMpesa[1].toUpperCase();
        if (texto.includes("852337913") || texto.toUpperCase().includes("AMÓS")) valido = true;
    } else if (matchEmola && matchEmola[0]) {
        codigo = matchEmola[0];
        if (texto.includes("879608566") || texto.toUpperCase().includes("CELESTE")) valido = true;
    }

    if (codigo) {
        this.value = codigo; 
        if (valido) {
            msg.innerText = "Código detetado com sucesso!";
            msg.style.color = "var(--green)";
            msg.dataset.valido = "true";
        } else {
            msg.innerText = "Pagamento para outro número! Verifica.";
            msg.style.color = "var(--red)";
            msg.dataset.valido = "false";
        }
    } else {
        msg.innerText = "";
        msg.dataset.valido = "false";
    }
});

document.getElementById('btnConfirmarPagamento')?.addEventListener('click', async function() {
    const comprovativo = document.getElementById('inputComprovativoCompra').value.trim();
    const msg = document.getElementById('msgCodigoCompra');
    
    if (!comprovativo) return alert("Cola o código do comprovativo primeiro.");
    if (msg.dataset.valido === "false") return alert("O pagamento não foi feito para os números do MZLINK.");

    this.innerText = "A processar...";
    this.disabled = true;

    try {
        let sessao = JSON.parse(localStorage.getItem("mzlink_sessao"));
        const SUPABASE_URL = "https://uuswtafwkgrzmzbkgnjq.supabase.co";
        const SUPABASE_KEY = "sb_publishable_vd6DmOxZuXD0cVhIJMtbfQ_-8cWtU7P";

        const userRes = await fetch(SUPABASE_URL + "/auth/v1/user", { headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + sessao.access_token } });
        const user = await userRes.json();

        const produtoRes = await fetch(SUPABASE_URL + "/rest/v1/profissionais?id=eq." + produtoAtualCompra + "&select=user_id,whatsapp", { headers: { apikey: SUPABASE_KEY } });
        const produtoDados = await produtoRes.json();
        
        if (produtoDados.length === 0) throw new Error("Produto não encontrado.");
        const vendedorId = produtoDados[0].user_id;
        const vendedorWhatsapp = produtoDados[0].whatsapp;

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
            alert("Pagamento Confirmado!\n\nO vendedor foi notificado.");
            fecharModalPagamento();
        } else {
            throw new Error("Erro ao registar no banco de dados.");
        }

    } catch (err) {
        console.error(err);
        alert("Erro ao processar pagamento. Tenta novamente.");
    } finally {
        this.innerText = "Confirmar Pagamento";
        this.disabled = false;
    }
});

// Fechar o modal de Orçamento (se existir na página)
function fecharModalOrcamento() {
    const modal = document.getElementById('modalOrcamento');
    if (modal) modal.style.display = 'none';
}
document.getElementById('btnEnviarOrcamento')?.addEventListener('click', function() {
    alert("Orçamento enviado via WhatsApp (simulação)"); 
    fecharModalOrcamento();
});
