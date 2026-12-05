document.addEventListener("DOMContentLoaded", async function () {
    if (typeof MZ === "undefined" || !MZ.sessaoValida) return;
    const sessao = await MZ.sessaoValida();
    if (!sessao || !sessao.access_token) { window.location.href = "login.html"; return; }

    try {
        // 1. Carregar dados do utilizador
        const userRes = await fetch(MZ.url + "/auth/v1/user", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
        const user = await userRes.json();

        // 2. Carregar perfil da tabela profissionais
        const perfilRes = await fetch(MZ.url + "/rest/v1/profissionais?user_id=eq." + user.id + "&limit=1", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
        const perfilDados = await perfilRes.json();
        const perfil = perfilDados.length > 0 ? perfilDados[0] : null;

        // 3. Desenhar o ecrã
        renderizarPerfil(user, perfil);

        // 4. Carregar as restantes secções
        carregarSaldoENotificacoes(user.id);
        carregarVendasProtegidasVendedor(user.id);
        carregarMensagensAdmin(user.id);

    } catch (e) {
        console.error("Erro ao carregar perfil:", e);
        document.getElementById("conteudo").innerHTML = "<div style='color:red; text-align:center; padding:20px;'>Erro ao carregar perfil. Tenta novamente.</div>";
    }
});

// ===== DESENHA O PERFIL E OS BOTÕES =====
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

        <div class="saldo-grid">
            <div class="saldo-card pendente"><p>A Receber</p><h3 id="saldoPendente">0,00 MT</h3></div>
            <div class="saldo-card recebido"><p>Recebido</p><h3 id="saldoRecebido">0,00 MT</h3></div>
        </div>

        <div class="card">
            <h2>Informações Pessoais</h2>
            <div class="campo"><div><label>Nome</label><span class="valor">${nome}</span></div></div>
            <div class="campo"><div><label>WhatsApp</label><span class="valor">${whatsapp}</span></div></div>
            <div class="campo"><div><label>Localização</label><span class="valor">${local}</span></div></div>
            <div class="campo"><div><label>Email</label><span class="valor">${email}</span></div></div>
        </div>

        <div class="card">
            <h2>Ações</h2>
            <a href="index.html" class="btn-acao principal">🏠 Ir para o Início</a>
            
            <!-- NOVO BOTÃO: PARTILHAR A LOJA -->
            <button onclick="partilharLoja('${user.id}')" class="btn-acao" style="background: var(--blue); color: white; margin-top: 10px; font-weight: 700;">
                🔗 Partilhar a Minha Loja
            </button>

            <button onclick="sair()" class="btn-acao sair">🚪 Terminar Sessão</button>
        </div>
    `;
    document.getElementById("conteudo").innerHTML = html;
}

// ===== PARTILHAR A LOJA (Nativo iOS/Android ou Copiar) =====
window.partilharLoja = async function(userId) {
    const linkDaLoja = `https://mzlink.co.mz/vendedor.html?id=${userId}`;
    
    // Tenta abrir o menu nativo de partilha do telemóvel (WhatsApp, Instagram, etc.)
    if (navigator.share) {
        try {
            await navigator.share({
                title: 'A minha loja no MZLINK',
                text: 'Vê os meus produtos e compra com Proteção MZLINK!',
                url: linkDaLoja,
            });
            return;
        } catch (err) {
            if (err.name === 'AbortError') return; // Utilizador cancelou
        }
    }

    // Se estiver no PC ou falhar o nativo, copia o link
    try {
        await navigator.clipboard.writeText(linkDaLoja);
        alert(`✅ Link copiado com sucesso!\n\n${linkDaLoja}\n\nCola no teu WhatsApp, Instagram ou Facebook para atrair mais clientes.`);
    } catch (err) {
        prompt("Copia o link da tua loja abaixo:", linkDaLoja);
    }
};

// ===== SALDOS E NOTIFICAÇÕES =====
async function carregarSaldoENotificacoes(userId) {
    try {
        const sessao = await MZ.sessaoValida();
        const r = await fetch(MZ.url + "/rest/v1/vendas_protegidas?vendedor_id=eq." + userId + "&select=valor_produto,status", {
            headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token }
        });
        if (!r.ok) return;
        
        const vendas = await r.json();
        let pendente = 0, recebido = 0, vendasPendentes = 0;

        vendas.forEach(v => {
            if (v.status === 'pago' || v.status === 'enviado') pendente += Number(v.valor_produto);
            else if (v.status === 'concluido') recebido += Number(v.valor_produto);
            if (v.status === 'pago') vendasPendentes++;
        });

        const elP = document.getElementById("saldoPendente");
        const elR = document.getElementById("saldoRecebido");
        const dot = document.getElementById("dotNotificacao");

        if (elP) elP.innerText = pendente.toLocaleString('pt-MZ', { minimumFractionDigits: 2 }) + " MT";
        if (elR) elR.innerText = recebido.toLocaleString('pt-MZ', { minimumFractionDigits: 2 }) + " MT";
        if (dot) dot.style.display = vendasPendentes > 0 ? "block" : "none";

    } catch (e) { console.error(e); }
}

// ===== VENDAS PROTEGIDAS =====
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
        if (vendas.length === 0) { seccao.style.display = 'none'; return; }

        seccao.style.display = 'block';
        let html = "";

        vendas.forEach(venda => {
            const numeroComprador = String(venda.whatsapp_comprador || "").replace(/\D/g, '');
            const msgZap = encodeURIComponent("Olá! Vi que compraste o meu produto no MZLINK (Pedido #" + venda.id + "). Como combinamos a entrega?");
            const jaEnviado = venda.status === 'enviado';
            
            const botaoEnviado = jaEnviado 
                ? `<button class="btn-venda btn-desativado" disabled style="background:#cbd5e1; color:#475569; border:none; padding:10px; border-radius:6px; font-weight:bold;">Produto Enviado</button>`
                : `<button onclick="marcarComoEnviado(${venda.id})" class="btn-venda btn-enviado" style="background:var(--blue); color:white; border:none; padding:10px; border-radius:6px; font-weight:bold;">Marcar Enviado</button>`;

            html += `
                <div class="venda-item" style="background:var(--bg); border:1px solid var(--green); border-radius:8px; padding:15px; margin-bottom:10px;">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                        <div>
                            <strong style="color:var(--green); font-size:1rem;">Venda #${venda.id}</strong>
                            <p style="margin:5px 0; font-size:0.85rem;">Valor: <strong style="color:var(--green); font-size:1.1rem;">${Number(venda.valor_produto).toFixed(2)} MT</strong></p>
                        </div>
                        <span style="background:${jaEnviado ? 'var(--blue)' : 'var(--green)'}; color:white; font-size:0.7rem; font-weight:bold; padding:4px 8px; border-radius:20px;">
                            ${jaEnviado ? 'ENVIADO' : 'PAGO'}
                        </span>
                    </div>
                    <div style="margin-top:15px; display:flex; gap:10px;">
                        <a href="https://wa.me/258${numeroComprador}?text=${msgZap}" target="_blank" style="flex:1; background:#25D366; color:white; text-align:center; padding:10px; border-radius:6px; font-weight:bold; font-size:0.85rem; text-decoration:none;">WhatsApp</a>
                        ${botaoEnviado}
                    </div>
                </div>
            `;
        });
        listaDiv.innerHTML = html;
    } catch (e) { console.error(e); }
}

// ===== MARCAR COMO ENVIADO =====
async function marcarComoEnviado(vendaId) {
    if (!confirm("Confirmas que já entregaste o produto?")) return;
    try {
        const sessao = await MZ.sessaoValida();
        const r = await fetch(MZ.url + "/rest/v1/vendas_protegidas?id=eq." + vendaId, {
            method: "PATCH",
            headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" },
            body: JSON.stringify({ status: "enviado" })
        });
        if (r.ok) {
            alert("Status atualizado!");
            const userRes = await fetch(MZ.url + "/auth/v1/user", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
            const user = await userRes.json();
            carregarVendasProtegidasVendedor(user.id); 
            carregarSaldoENotificacoes(user.id);
        }
    } catch (e) { alert("Erro."); }
}

// ===== MENSAGENS DO ADMIN =====
async function carregarMensagensAdmin(userId) {
    try {
        const sessao = await MZ.sessaoValida();
        const r = await fetch(MZ.url + "/rest/v1/mensagens_admin?user_id=eq." + userId + "&order=criado_em.desc", {
            headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token }
        });
        if (!r.ok) return;
        
        const msgs = await r.json();
        if (msgs.length > 0) {
            document.getElementById('seccaoMensagens').style.display = 'block';
            let html = "";
            let idsNaoLidas = [];

            msgs.forEach(m => {
                if (!m.lida) idsNaoLidas.push(m.id);
                html += `
                    <div style="background: var(--surface-2); padding: 15px; border-radius: 8px; margin-bottom: 10px; border-left: 3px solid var(--blue);">
                        <p style="margin:0; font-size:0.75rem; color:var(--text-muted); font-weight:600;">${new Date(m.criado_em).toLocaleString('pt-MZ')}</p>
                        <p style="margin:5px 0 0 0; font-weight:500; font-size:0.95rem;">${m.mensagem}</p>
                    </div>
                `;
            });
            document.getElementById('listaMensagens').innerHTML = html;

            if (idsNaoLidas.length > 0) {
                await fetch(MZ.url + "/rest/v1/mensagens_admin?id=in.(" + idsNaoLidas.join(",") + ")", {
                    method: "PATCH", 
                    headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" },
                    body: JSON.stringify({ lida: true })
                });
            }
        }
    } catch (e) { console.error(e); }
}

// ===== SAIR =====
window.sair = function() {
    if (typeof MZ.limparSessao === "function") MZ.limparSessao();
    localStorage.removeItem("mzlink_sessao");
    window.location.href = "index.html";
};
