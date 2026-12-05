document.addEventListener("DOMContentLoaded", async function () {
    if (typeof MZ === "undefined" || !MZ.sessaoValida) return;
    const sessao = await MZ.sessaoValida();
    if (!sessao || !sessao.access_token) {
        window.location.href = "login.html";
        return;
    }

    const SUPABASE_URL = MZ.url;
    const SUPABASE_KEY = MZ.key;

    try {
        const userRes = await fetch(SUPABASE_URL + "/auth/v1/user", { headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + sessao.access_token } });
        const user = await userRes.json();

        const perfilRes = await fetch(SUPABASE_URL + "/rest/v1/profissionais?user_id=eq." + user.id + "&limit=1", {
            headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + sessao.access_token }
        });
        const perfilDados = await perfilRes.json();
        const perfil = perfilDados.length > 0 ? perfilDados[0] : null;

        renderizarPerfil(user, perfil);
        carregarSaldoENotificacoes(user.id);
        carregarVendasProtegidasVendedor(user.id);

    } catch (e) {
        console.error("Erro ao carregar perfil:", e);
        document.getElementById("conteudo").innerHTML = "<div style='color:red; text-align:center;'>Erro ao carregar perfil. Faz login novamente.</div>";
    }
});

// ===== DESENHA O PERFIL E OS CARTÕES DE SALDO =====
function renderizarPerfil(user, perfil) {
    const nome = perfil?.nome || user.user_metadata?.nome || "Utilizador";
    const email = user.email;
    const whatsapp = perfil?.whatsapp || "Não definido";
    const local = perfil?.local || "Não definido";
    const plano = perfil?.plano || "basico";
    const avatarUrl = perfil?.avatar_url || "";
    const isPremium = plano === "premium";

    const iniciais = nome.charAt(0).toUpperCase();
    
    const html = `
        <div class="hero">
            <div class="avatar-grande ${isPremium ? 'premium' : ''}">
                ${avatarUrl ? `<img src="${avatarUrl}" style="display:block;">` : iniciais}
                <div class="icone-camara">📷</div>
            </div>
            <h1>${nome}</h1>
            <p class="email">${email}</p>
            <div class="plano-badge ${plano}">
                ${isPremium ? "👑 MEMBRO PREMIUM" : "Conta Básica"}
            </div>
        </div>

        <!-- CARTÕES DE SALDO -->
        <div class="saldo-grid">
            <div class="saldo-card pendente">
                <p>Saldo a Receber</p>
                <h3 id="saldoPendente">0,00 MT</h3>
            </div>
            <div class="saldo-card recebido">
                <p>Saldo Recebido</p>
                <h3 id="saldoRecebido">0,00 MT</h3>
            </div>
        </div>

        <div class="card">
            <h2>Informações Pessoais</h2>
            <div class="campo">
                <div class="campo-info">
                    <label>Nome</label>
                    <div class="valor">${nome}</div>
                </div>
            </div>
            <div class="campo">
                <div class="campo-info">
                    <label>WhatsApp</label>
                    <div class="valor">${whatsapp}</div>
                </div>
            </div>
            <div class="campo">
                <div class="campo-info">
                    <label>Localização</label>
                    <div class="valor">${local}</div>
                </div>
            </div>
            <div class="campo">
                <div class="campo-info">
                    <label>E-mail</label>
                    <div class="valor bloqueado">${email}</div>
                </div>
            </div>
        </div>

        <div class="card">
            <h2>Ações</h2>
            <a href="index.html" class="btn-acao principal">🏠 Ir para o Início</a>
            <button onclick="sair()" class="btn-acao sair">🚪 Terminar Sessão</button>
        </div>
    `;

    document.getElementById("conteudo").innerHTML = html;
}

// ===== CALCULA O SALDO E ACENDE O SININHO =====
async function carregarSaldoENotificacoes(userId) {
    try {
        const sessao = await MZ.sessaoValida();
        const r = await fetch(MZ.url + "/rest/v1/vendas_protegidas?vendedor_id=eq." + userId + "&select=valor_produto,status", {
            headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token }
        });

        if (!r.ok) return;
        const vendas = await r.json();

        let saldoPendente = 0;
        let saldoRecebido = 0;
        let vendasPendentes = 0;

        vendas.forEach(v => {
            if (v.status === 'pago' || v.status === 'enviado') saldoPendente += Number(v.valor_produto);
            else if (v.status === 'concluido') saldoRecebido += Number(v.valor_produto);
            if (v.status === 'pago') vendasPendentes++;
        });

        const elPendente = document.getElementById("saldoPendente");
        const elRecebido = document.getElementById("saldoRecebido");
        const dot = document.getElementById("dotNotificacao");

        if (elPendente) elPendente.innerText = saldoPendente.toLocaleString('pt-MZ', { minimumFractionDigits: 2 }) + " MT";
        if (elRecebido) elRecebido.innerText = saldoRecebido.toLocaleString('pt-MZ', { minimumFractionDigits: 2 }) + " MT";

        if (vendasPendentes > 0 && dot) {
            dot.style.display = "block";
        } else if (dot) {
            dot.style.display = "none";
        }

    } catch (e) {
        console.error("Erro ao carregar saldo e notificações:", e);
    }
}

// ===== LISTA DE VENDAS PROTEGIDAS (A LISTA VERDE) =====
async function carregarVendasProtegidasVendedor(userId) {
    const seccao = document.getElementById('seccaoVendasProtegidas');
    const listaDiv = document.getElementById('listaVendasVendedor');
    if (!seccao || !listaDiv) return;

    try {
        const sessao = await MZ.sessaoValida();
        const r = await fetch(MZ.url + "/rest/v1/vendas_protegidas?vendedor_id=eq." + userId + "&status=in.(pago,enviado)&order=criado_em.desc", {
            headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token }
        });

        if (!r.ok) return;
        const vendas = await r.json();

        if (vendas.length === 0) {
            seccao.style.display = 'none';
            return;
        }

        seccao.style.display = 'block';
        let html = "";

        vendas.forEach(venda => {
            const numeroComprador = String(venda.whatsapp_comprador || "").replace(/\D/g, '');
            const msgZap = encodeURIComponent("Olá! Vi que compraste o meu produto no MZLINK (Pedido #" + venda.id + "). Já recebi a confirmação do pagamento. Como combinamos a entrega?");
            
            const jaEnviado = venda.status === 'enviado';
            
            const botaoEnviado = jaEnviado 
                ? `<button class="btn-venda btn-desativado" disabled>✅ Produto Enviado</button>`
                : `<button onclick="marcarComoEnviado(${venda.id})" class="btn-venda btn-enviado">📦 Marcar como Enviado</button>`;

            html += `
                <div class="venda-item">
                    <div class="venda-header">
                        <div class="venda-info">
                            <strong>Venda #${venda.id}</strong>
                            <p>Valor: <span class="destaque">${Number(venda.valor_produto).toLocaleString('pt-MZ', { minimumFractionDigits: 2 })} MT</span></p>
                            <p>Comprovativo: ${venda.comprovativo}</p>
                        </div>
                        <span class="venda-status ${jaEnviado ? 'status-enviado' : 'status-pago'}">
                            ${jaEnviado ? 'ENVIADO' : 'PAGO'}
                        </span>
                    </div>
                    
                    <div class="venda-actions">
                        <a href="https://wa.me/258${numeroComprador}?text=${msgZap}" target="_blank" class="btn-venda btn-whats">💬 Falar com Comprador</a>
                        ${botaoEnviado}
                    </div>
                </div>
            `;
        });

        listaDiv.innerHTML = html;

    } catch (e) {
        console.error("Erro ao carregar vendas:", e);
    }
}

// ===== MARCAR COMO ENVIADO =====
async function marcarComoEnviado(vendaId) {
    if (!confirm("Confirmas que já entregaste ou enviaste o produto ao cliente?")) return;

    try {
        const sessao = await MZ.sessaoValida();
        const r = await fetch(MZ.url + "/rest/v1/vendas_protegidas?id=eq." + vendaId, {
            method: "PATCH",
            headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" },
            body: JSON.stringify({ status: "enviado" })
        });

        if (r.ok) {
            alert("✅ Status atualizado! O comprador foi notificado.");
            const userRes = await fetch(MZ.url + "/auth/v1/user", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
            const user = await userRes.json();
            
            carregarVendasProtegidasVendedor(user.id); 
            carregarSaldoENotificacoes(user.id);
        } else {
            alert("Erro ao atualizar.");
        }
    } catch (e) {
        alert("Erro de ligação.");
    }
}

// ===== SAIR =====
window.sair = function() {
    if (typeof MZ.limparSessao === "function") MZ.limparSessao();
    localStorage.removeItem("mzlink_sessao");
    window.location.href = "index.html";
};
