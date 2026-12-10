

const appState = {
    introAtiva: true,
    introLancando: false,
    modoAuth: 'cadastro',
    loginAtivo: false,
    perfil: 'Candidato',
    usuarioNome: 'Visitante',
    categoriaAtiva: 'todas',
    coordenadasUsuario: [-48.0186, -16.0172],
    scrollProgresso: 0,
    itensMapa: []
};


let map = null;
let marcadorUsuario = null;
let marcadoresAtivos = [];
let introTimeout = null;
let globoLoopAtivo = false;

const globeState = {
    rotY: -0.9,
    rotX: 0.22,
    velY: 0.0045,
    orbitAngle: 0
};

const continentesPoligonos = [
    [[-78, 10], [-60, 10], [-35, -6], [-39, -22], [-53, -33], [-68, -54], [-74, -45], [-71, -18], [-81, -4]],
    [[-165, 65], [-130, 70], [-80, 65], [-65, 45], [-81, 25], [-97, 19], [-115, 31], [-125, 49], [-150, 60]],
    [[-17, 15], [10, 36], [33, 31], [51, 11], [40, -15], [28, -33], [18, -34], [12, -6], [8, 4], [-8, 5]],
    [[-9, 37], [0, 49], [10, 54], [28, 65], [42, 58], [38, 45], [24, 38], [12, 42]],
    [[42, 58], [80, 72], [140, 68], [170, 64], [142, 42], [122, 32], [105, 12], [78, 8], [62, 25], [45, 38]],
    [[114, -22], [131, -12], [153, -27], [147, -38], [116, -34]]
];

const pinosGlobo = [
    { lon: -47.9, lat: -15.8, destaque: true },
    { lon: -46.6, lat: -23.5, destaque: false },
    { lon: -74.0, lat: 40.7, destaque: false },
    { lon: -0.1, lat: 51.5, destaque: false },
    { lon: 139.7, lat: 35.6, destaque: false },
    { lon: 28.0, lat: -26.2, destaque: false }
];

function projetarPontoEsfera(lonDeg, latDeg, rotY, rotX, raio, cx, cy) {
    const lon = (lonDeg * Math.PI) / 180 + rotY;
    const lat = (latDeg * Math.PI) / 180;

    const x0 = raio * Math.cos(lat) * Math.sin(lon);
    const y0 = -raio * Math.sin(lat);
    const z0 = raio * Math.cos(lat) * Math.cos(lon);

    const y1 = y0 * Math.cos(rotX) - z0 * Math.sin(rotX);
    const z1 = y0 * Math.sin(rotX) + z0 * Math.cos(rotX);

    return {
        x: cx + x0,
        y: cy + y1,
        z: z1,
        visivel: z1 > 0
    };
}

function iniciarGloboIntro() {
    const canvas = document.getElementById('intro-globe');
    const pCanvas = document.getElementById('intro-particles');
    if (!canvas || !pCanvas || globoLoopAtivo) return;

    const ctx = canvas.getContext('2d');
    const pCtx = pCanvas.getContext('2d');
    globoLoopAtivo = true;

    let pW = (pCanvas.width = window.innerWidth);
    let pH = (pCanvas.height = window.innerHeight);

    const fragmentos = Array.from({ length: 48 }, () => ({
        x: Math.random() * pW,
        y: Math.random() * pH,
        size: Math.random() * 6 + 2,
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.02,
        vy: -Math.random() * 0.35 - 0.08,
        cor: Math.random() > 0.4 ? 'rgba(245, 218, 191, 0.32)' : 'rgba(108, 21, 30, 0.55)'
    }));

    window.addEventListener('resize', () => {
        pW = pCanvas.width = window.innerWidth;
        pH = pCanvas.height = window.innerHeight;
    });

    function desenharFrameGlobo() {
        if (!appState.introAtiva) {
            globoLoopAtivo = false;
            return;
        }

        pCtx.clearRect(0, 0, pW, pH);
        const fatorWarp = appState.introLancando ? 5 : 1;

        for (const f of fragmentos) {
            f.y += f.vy * fatorWarp;
            f.rot += f.vRot * fatorWarp;
            if (f.y < -15) {
                f.y = pH + 15;
                f.x = Math.random() * pW;
            }

            pCtx.save();
            pCtx.translate(f.x, f.y);
            pCtx.rotate(f.rot);
            pCtx.fillStyle = f.cor;
            pCtx.fillRect(-f.size / 2, -f.size / 2, f.size, f.size * 0.65);
            pCtx.restore();
        }

        const w = canvas.width;
        const h = canvas.height;
        const cx = w / 2;
        const cy = h / 2;
        const raio = 175;

        ctx.clearRect(0, 0, w, h);

        if (appState.introLancando) {
            globeState.velY += (0.18 - globeState.velY) * 0.08;
        }
        globeState.rotY += globeState.velY;
        globeState.orbitAngle += appState.introLancando ? 0.09 : 0.015;

        const halo = ctx.createRadialGradient(cx, cy, raio * 0.85, cx, cy, raio * 1.28);
        halo.addColorStop(0, 'rgba(245, 218, 191, 0.28)');
        halo.addColorStop(0.55, 'rgba(108, 21, 30, 0.26)');
        halo.addColorStop(1, 'rgba(8, 34, 32, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, raio * 1.28, 0, Math.PI * 2);
        ctx.fill();

        const esferaGrad = ctx.createRadialGradient(cx - 55, cy - 55, 20, cx, cy, raio);
        esferaGrad.addColorStop(0, '#1e6e68');
        esferaGrad.addColorStop(0.55, '#0F3D3A');
        esferaGrad.addColorStop(1, '#051514');

        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, raio, 0, Math.PI * 2);
        ctx.fillStyle = esferaGrad;
        ctx.fill();
        ctx.clip();

        ctx.strokeStyle = 'rgba(245, 218, 191, 0.16)';
        ctx.lineWidth = 1;

        for (let lon = -180; lon < 180; lon += 30) {
            ctx.beginPath();
            let iniciou = false;
            for (let lat = -90; lat <= 90; lat += 6) {
                const p = projetarPontoEsfera(lon, lat, globeState.rotY, globeState.rotX, raio, cx, cy);
                if (p.visivel) {
                    if (!iniciou) {
                        ctx.moveTo(p.x, p.y);
                        iniciou = true;
                    } else {
                        ctx.lineTo(p.x, p.y);
                    }
                } else {
                    iniciou = false;
                }
            }
            ctx.stroke();
        }

        for (let lat = -60; lat <= 60; lat += 30) {
            ctx.beginPath();
            let iniciou = false;
            for (let lon = -180; lon <= 180; lon += 6) {
                const p = projetarPontoEsfera(lon, lat, globeState.rotY, globeState.rotX, raio, cx, cy);
                if (p.visivel) {
                    if (!iniciou) {
                        ctx.moveTo(p.x, p.y);
                        iniciou = true;
                    } else {
                        ctx.lineTo(p.x, p.y);
                    }
                } else {
                    iniciou = false;
                }
            }
            ctx.stroke();
        }

        for (const poly of continentesPoligonos) {
            const pontosVisiveis = poly
                .map(([lon, lat]) => projetarPontoEsfera(lon, lat, globeState.rotY, globeState.rotX, raio, cx, cy))
                .filter((p) => p.z > -35);

            if (pontosVisiveis.length >= 3) {
                ctx.beginPath();
                pontosVisiveis.forEach((p, idx) => {
                    if (idx === 0) ctx.moveTo(p.x, p.y);
                    else ctx.lineTo(p.x, p.y);
                });
                ctx.closePath();
                ctx.fillStyle = 'rgba(245, 218, 191, 0.22)';
                ctx.fill();
                ctx.strokeStyle = 'rgba(245, 218, 191, 0.55)';
                ctx.lineWidth = 1.4;
                ctx.stroke();
            }
        }

        for (const pino of pinosGlobo) {
            const p = projetarPontoEsfera(pino.lon, pino.lat, globeState.rotY, globeState.rotX, raio, cx, cy);
            if (p.visivel) {
                const pulso = 6 + Math.sin(Date.now() * 0.006) * 2.5;
                ctx.beginPath();
                ctx.arc(p.x, p.y, pino.destaque ? pulso + 3 : pulso, 0, Math.PI * 2);
                ctx.fillStyle = pino.destaque ? 'rgba(225, 29, 72, 0.45)' : 'rgba(245, 218, 191, 0.3)';
                ctx.fill();

                ctx.beginPath();
                ctx.arc(p.x, p.y, pino.destaque ? 5 : 3.5, 0, Math.PI * 2);
                ctx.fillStyle = pino.destaque ? '#6C151E' : '#F5DABF';
                ctx.fill();
                ctx.strokeStyle = '#F5DABF';
                ctx.lineWidth = 1.5;
                ctx.stroke();
            }
        }

        ctx.restore();

        ctx.beginPath();
        ctx.arc(cx, cy, raio, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(245, 218, 191, 0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();

        const orbX = cx + Math.cos(globeState.orbitAngle) * (raio + 28);
        const orbY = cy + Math.sin(globeState.orbitAngle) * 58;
        ctx.beginPath();
        ctx.arc(orbX, orbY, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#F5DABF';
        ctx.fill();
        ctx.strokeStyle = '#6C151E';
        ctx.lineWidth = 2;
        ctx.stroke();

        requestAnimationFrame(desenharFrameGlobo);
    }

    desenharFrameGlobo();
}

function iniciarGiroParaLogin() {
    if (appState.introLancando) return;
    appState.introLancando = true;

    const introContent = document.getElementById('intro-content');
    const globeStage = document.getElementById('globe-stage');
    const orbitCaptions = document.getElementById('orbit-captions');

    if (introContent) introContent.classList.add('launching');
    if (globeStage) globeStage.classList.add('launching');
    if (orbitCaptions) orbitCaptions.classList.add('visible');

    introTimeout = setTimeout(() => {
        concluirIntroParaLogin();
    }, 1150);
}

function concluirIntroParaLogin() {
    if (introTimeout) clearTimeout(introTimeout);
    appState.introAtiva = false;
    appState.introLancando = false;
    appState.loginAtivo = true;

    const intro = document.getElementById('intro-hero');
    const authOverlay = document.getElementById('auth-overlay');

    if (authOverlay) {
        authOverlay.classList.remove('hidden', 'fade-out');
    }

    if (intro) {
        intro.classList.add('fade-out');
        setTimeout(() => {
            intro.classList.add('hidden');
        }, 550);
    }
}

function reabrirIntro() {
    appState.loginAtivo = false;
    appState.introAtiva = true;
    appState.introLancando = false;
    globeState.velY = 0.0045;

    const introContent = document.getElementById('intro-content');
    const globeStage = document.getElementById('globe-stage');
    const orbitCaptions = document.getElementById('orbit-captions');
    const intro = document.getElementById('intro-hero');

    if (introContent) introContent.classList.remove('launching');
    if (globeStage) globeStage.classList.remove('launching');
    if (orbitCaptions) orbitCaptions.classList.remove('visible');
    if (intro) intro.classList.remove('hidden', 'fade-out');

    iniciarGloboIntro();
}

function iniciarEfeitosLogin() {
    const overlay = document.getElementById('auth-overlay');
    const card = document.getElementById('auth-card');
    const cursor = document.getElementById('custom-cursor');
    const orbs = document.querySelectorAll('.orb');
    const canvas = document.getElementById('login-particles');
    const ctx = canvas.getContext('2d');

    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let curX = mouseX;
    let curY = mouseY;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const particulas = Array.from({ length: 55 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 2.2 + 0.6,
        vx: (Math.random() - 0.5) * 0.35,
        vy: -Math.random() * 0.4 - 0.1,
        cor: Math.random() > 0.35 ? 'rgba(245, 218, 191, 0.7)' : 'rgba(225, 29, 72, 0.65)'
    }));

    window.addEventListener('resize', () => {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
    });

    window.addEventListener('mousemove', (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;

        const normX = (mouseX / window.innerWidth - 0.5) * 2;
        const normY = (mouseY / window.innerHeight - 0.5) * 2;

        if (appState.introAtiva && !appState.introLancando) {
            globeState.rotX = 0.22 + normY * 0.18;
            return;
        }

        if (!appState.loginAtivo) return;

        card.style.transform = `rotateY(${normX * 6}deg) rotateX(${-normY * 6}deg)`;

        orbs.forEach((orb) => {
            const depth = parseFloat(orb.dataset.depth || 0.03);
            const moveX = normX * window.innerWidth * depth;
            const moveY = normY * window.innerHeight * depth;
            orb.style.transform = `translate3d(${moveX}px, ${moveY}px, 0)`;
        });

        if (map) {
            map.easeTo({
                bearing: -20 + normX * 14,
                pitch: 62 - normY * 5,
                duration: 300,
                easing: (t) => t
            });
        }
    });

    document.querySelectorAll('button, input, select, a, label').forEach((el) => {
        el.addEventListener('mouseenter', () => cursor.classList.add('cursor-hover'));
        el.addEventListener('mouseleave', () => cursor.classList.remove('cursor-hover'));
    });

    overlay.addEventListener('wheel', (e) => {
        if (!appState.loginAtivo) return;
        e.preventDefault();

        const delta = e.deltaY * 0.0009;
        appState.scrollProgresso = Math.min(1, Math.max(0, appState.scrollProgresso + delta));
        aplicarZoomDoScroll();
    }, { passive: false });

    function animarCena() {
        curX += (mouseX - curX) * 0.18;
        curY += (mouseY - curY) * 0.18;
        cursor.style.left = `${curX}px`;
        cursor.style.top = `${curY}px`;

        if (appState.loginAtivo) {
            ctx.clearRect(0, 0, width, height);
            const boostVelocidade = 1 + appState.scrollProgresso * 6;

            for (const p of particulas) {
                p.x += p.vx * boostVelocidade;
                p.y += p.vy * boostVelocidade;

                if (p.y < -10) { p.y = height + 10; p.x = Math.random() * width; }
                if (p.x < -10) p.x = width + 10;
                if (p.x > width + 10) p.x = -10;

                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fillStyle = p.cor;
                ctx.fill();
            }
        }

        requestAnimationFrame(animarCena);
    }

    animarCena();
}

function aplicarZoomDoScroll() {
    const pct = Math.round(appState.scrollProgresso * 100);
    const labelPct = document.getElementById('zoom-percent');
    if (labelPct) labelPct.textContent = `${pct}%`;

    const zoomAlvo = 13.0 + appState.scrollProgresso * 3.4;
    if (map) {
        map.jumpTo({
            zoom: zoomAlvo,
            pitch: 62 + appState.scrollProgresso * 6
        });
    }

    if (appState.scrollProgresso >= 1) {
        entrarVisitante();
    }
}

function impulsionarZoomScroll() {
    appState.scrollProgresso = Math.min(1, appState.scrollProgresso + 0.35);
    aplicarZoomDoScroll();
}

function selecionarPerfil(botao) {
    document.querySelectorAll('.role-pill').forEach((b) => b.classList.remove('active'));
    botao.classList.add('active');
    appState.perfil = botao.dataset.role;
    atualizarCamposCadastro();
}

function alternarModoAuth() {
    const titulo = document.getElementById('auth-title');
    const btnSubmit = document.getElementById('auth-submit-btn');
    const switchText = document.getElementById('auth-switch-text');
    const switchBtn = document.getElementById('auth-switch-btn');
    const grupoNome = document.getElementById('grupo-nome');
    const inputNome = document.getElementById('login-nome');
    const grupoTermos = document.getElementById('grupo-termos');
    const inputTermos = document.getElementById('login-termos');

    if (appState.modoAuth === 'cadastro') {
        appState.modoAuth = 'login';
        titulo.textContent = 'Entrar';
        btnSubmit.textContent = 'Entrar no Mapa';
        switchText.textContent = 'Ainda não tem conta?';
        switchBtn.textContent = 'Criar Conta';
        grupoNome.classList.add('hidden');
        grupoTermos.classList.add('hidden');
        inputNome.required = false;
        inputTermos.required = false;
    } else {
        appState.modoAuth = 'cadastro';
        titulo.textContent = 'Criar Conta';
        btnSubmit.textContent = 'Criar Conta';
        switchText.textContent = 'Já possui cadastro?';
        switchBtn.textContent = 'Entrar';
        grupoNome.classList.remove('hidden');
        grupoTermos.classList.remove('hidden');
        inputNome.required = true;
        inputTermos.required = true;
    }
    atualizarCamposCadastro();
}

function revelarInterfaceMapa() {
    appState.loginAtivo = false;
    const authOverlay = document.getElementById('auth-overlay');
    authOverlay.classList.add('fade-out');
    setTimeout(() => {
        authOverlay.classList.add('hidden');
    }, 650);

    const topbar = document.getElementById('app-topbar');
    const painel = document.getElementById('app-painel');
    topbar.classList.remove('app-ui-hidden');
    topbar.classList.add('app-ui-visible');
    painel.classList.remove('app-ui-hidden');
    painel.classList.add('app-ui-visible');

    if (map) {
        map.resize();
        map.flyTo({
            center: appState.coordenadasUsuario,
            zoom: 14.5,
            pitch: 60,
            bearing: -20,
            duration: 1400,
            essential: true
        });
    }
}

async function fazerLogin(event) {
    event.preventDefault();
    const status = document.getElementById('auth-status');
    const submit = document.getElementById('auth-submit-btn');
    submit.disabled = true;
    status.textContent = '';
    try {
        const cadastro = appState.modoAuth === 'cadastro';
        const usuario = await api(cadastro ? 'register' : 'login', {
            nome: valor('login-nome'),
            email: valor('login-email'),
            senha: document.getElementById('login-senha').value,
            tipo: appState.perfil === 'Empresa' ? 'EMPRESA' : 'CANDIDATO',
            telefone: valor('login-telefone'),
            cep: valor('login-cep'),
            cidade: valor('login-cidade'),
            estado: valor('login-estado'),
            aceite: document.getElementById('login-termos').checked
        });
        appState.perfil = usuario.tipo === 'EMPRESA' ? 'Empresa' : 'Candidato';
        appState.usuarioNome = usuario.nome;
        appState.usuarioTipo = usuario.tipo;
        document.getElementById('usuario-logado').textContent = usuario.nome;
        document.getElementById('btn-nova-vaga').classList.toggle('hidden', usuario.tipo !== 'EMPRESA');
        document.getElementById('login-senha').value = '';
        revelarInterfaceMapa();
        aplicarFiltros();
    } catch (error) {
        status.textContent = error.message;
    } finally {
        submit.disabled = false;
    }
}

function entrarVisitante() {
    appState.perfil = 'Visitante';
    atualizarCamposCadastro();
    appState.usuarioNome = 'Visitante';
    appState.usuarioTipo = null;
    document.getElementById('usuario-logado').textContent = 'Visitante';
    document.getElementById('btn-nova-vaga').classList.add('hidden');
    revelarInterfaceMapa();
}

function abrirLogin() {
    appState.loginAtivo = true;
    appState.scrollProgresso = 0;
    const labelPct = document.getElementById('zoom-percent');
    if (labelPct) labelPct.textContent = '0%';
    const authOverlay = document.getElementById('auth-overlay');
    authOverlay.classList.remove('hidden', 'fade-out');
}

function valor(id) {
    return document.getElementById(id).value.trim();
}

async function api(action, payload) {
    const options = payload === undefined ? {} : {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    };
    const response = await fetch('/api/' + action, options);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Falha ao acessar o JobMaps.');
    return result;
}

function atualizarCamposCadastro() {
    const mostrar = appState.modoAuth === 'cadastro' && appState.perfil !== 'Empresa';
    const campos = document.getElementById('dados-candidato');
    campos.classList.toggle('hidden', !mostrar);
    campos.querySelectorAll('input').forEach(input => { input.required = mostrar; });
}

function escaparHTML(value) {
    const node = document.createElement('span');
    node.textContent = value;
    return node.innerHTML;
}

async function carregarVagas() {
    const vagas = await api('jobs');
    const empresas = appState.itensMapa.filter(item => item.tipo === 'empresa_gps');
    appState.itensMapa = [...vagas.map(vaga => ({
        id: Number(vaga.id),
        tipo: vaga.tipo === 'FREELANCE' ? 'freelance' : 'fixa',
        tagLabel: vaga.tipo,
        titulo: vaga.titulo,
        empresa: vaga.empresa,
        endereco: [vaga.bairro, vaga.cidade, vaga.estado].filter(Boolean).join(', '),
        salarioBruto: vaga.salario_minimo,
        remuneracaoTipo: vaga.remuneracao_tipo,
        lat: vaga.latitude === null ? null : Number(vaga.latitude),
        lon: vaga.longitude === null ? null : Number(vaga.longitude)
    })), ...empresas];
    aplicarFiltros();
}



function criarElementoPino(item) {
    const wrapper = document.createElement('div');
    wrapper.className = `job-marker pin-${item.tipo}`;

    const icone = item.tipo === 'freelance' ? '⚡' : (item.tipo === 'empresa_gps' ? '🏢' : '💼');
    const textoBadge = item.salarioBruto
        ? (item.tipo === 'freelance' ? `R$ ${item.salarioBruto}/dia` : `R$ ${item.salarioBruto}`)
        : item.titulo.slice(0, 18);

    wrapper.innerHTML = `
        <div class="pin-float-tag">${escaparHTML(textoBadge)}</div>
        <div class="pin-visual">
            <div class="pin-radar"></div>
            <div class="pin-core">${icone}</div>
        </div>
    `;

    return wrapper;
}

async function iniciarSistema() {
    iniciarGloboIntro();
    iniciarEfeitosLogin();

    const btnStart = document.getElementById('btn-start-mission');
    const btnSkip = document.getElementById('btn-skip-intro');
    const globeCanvas = document.getElementById('intro-globe');

    if (btnStart) btnStart.addEventListener('click', iniciarGiroParaLogin);
    if (btnSkip) btnSkip.addEventListener('click', concluirIntroParaLogin);
    if (globeCanvas) globeCanvas.addEventListener('click', iniciarGiroParaLogin);

    try {
        if (typeof mapboxgl !== 'undefined') {
            const { mapboxToken } = await api('map-config');
            if (!mapboxToken) throw new Error('Mapa indisponivel: token publico nao configurado.');
            mapboxgl.accessToken = mapboxToken;
            map = new mapboxgl.Map({
                container: 'map',
                style: 'mapbox://styles/mapbox/standard',
                center: appState.coordenadasUsuario,
                zoom: 13.0,
                pitch: 62,
                bearing: -20,
                antialias: true
            });

            map.addControl(new mapboxgl.NavigationControl(), 'bottom-right');

            map.on('style.load', () => {
                try {
                    map.setConfigProperty('basemap', 'lightPreset', 'dusk');
                } catch (e) {
                    console.warn(e);
                }

                map.addSource('jobroute', {
                    type: 'geojson',
                    data: {
                        type: 'Feature',
                        geometry: { type: 'LineString', coordinates: [] }
                    }
                });

                map.addLayer({
                    id: 'jobroute-glow',
                    type: 'line',
                    source: 'jobroute',
                    paint: {
                        'line-color': '#ef4444',
                        'line-width': 11,
                        'line-opacity': 0.55
                    }
                });

                map.addLayer({
                    id: 'jobroute-core',
                    type: 'line',
                    source: 'jobroute',
                    paint: {
                        'line-color': '#F5DABF',
                        'line-width': 3.5
                    }
                });
            });
        }
    } catch (erroMapa) {
        console.error(erroMapa);
        const statusEl = document.getElementById('status');
        if (statusEl) {
            statusEl.textContent = 'Aviso: Verifique sua conexão com a internet para carregar o mapa 3D.';
        }
    }

    atualizarCamposCadastro();
    carregarVagas().catch(error => {
        document.getElementById('status').textContent = 'Falha ao carregar vagas: ' + error.message;
    });
}

function abrirModalVaga() {
    document.getElementById('modal-vaga').classList.remove('hidden');
}

function fecharModalVaga() {
    document.getElementById('modal-vaga').classList.add('hidden');
}

async function publicarNovaVaga(event) {
    event.preventDefault();
    const status = document.getElementById('vaga-status');
    const submit = event.submitter;
    const freelance = valor('vaga-tipo') === 'freelance';
    const centro = map ? map.getCenter() : {
        lng: appState.coordenadasUsuario[0], lat: appState.coordenadasUsuario[1]
    };
    if (freelance && !valor('vaga-data')) {
        status.textContent = 'Informe a data do freelance.';
        return;
    }
    if (submit) submit.disabled = true;
    try {
        await api('publish', {
            titulo: valor('vaga-titulo'),
            descricao: valor('vaga-descricao'),
            tipo: freelance ? 'FREELANCE' : 'CLT',
            modalidade: 'PRESENCIAL',
            remuneracao_tipo: freelance ? 'DIARIA' : 'MENSAL',
            salario: valor('vaga-salario'),
            bairro: valor('vaga-endereco'),
            cidade: valor('vaga-cidade'),
            estado: valor('vaga-estado'),
            data_servico: valor('vaga-data'),
            latitude: centro.lat,
            longitude: centro.lng
        });
        status.textContent = '';
        event.target.reset();
        fecharModalVaga();
        document.getElementById('status').textContent = 'Vaga publicada.';
        try {
            await carregarVagas();
        } catch (error) {
            document.getElementById('status').textContent = 'Vaga publicada. Falha ao atualizar a lista: ' + error.message;
        }
    } catch (error) {
        status.textContent = error.message;
    } finally {
        if (submit) submit.disabled = false;
    }
}

function calcularDistanciaKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function desenharRota(destinoLon, destinoLat) {
    if (!map || !map.getSource('jobroute')) return;
    const [origLon, origLat] = appState.coordenadasUsuario;

    map.getSource('jobroute').setData({
        type: 'Feature',
        geometry: {
            type: 'LineString',
            coordinates: [
                [origLon, origLat],
                [(origLon + destinoLon) / 2, origLat],
                [destinoLon, destinoLat]
            ]
        }
    });
}

function mudarCategoria(botao) {
    document.querySelectorAll('.cat-btn').forEach((b) => b.classList.remove('active'));
    botao.classList.add('active');
    appState.categoriaAtiva = botao.dataset.cat;
    aplicarFiltros();
}

function aplicarFiltros() {
    const termo = document.getElementById('campo-busca').value.toLowerCase();
    const raioMax = parseFloat(document.getElementById('filtro-raio').value);
    const lista = document.getElementById('lista-resultados');
    const [userLon, userLat] = appState.coordenadasUsuario;

    marcadoresAtivos.forEach((m) => m.remove());
    marcadoresAtivos = [];
    lista.innerHTML = '';

    const filtrados = appState.itensMapa
        .map((item) => ({
            ...item,
            distanciaKm: item.lat === null || item.lon === null ? null : calcularDistanciaKm(userLat, userLon, item.lat, item.lon)
        }))
        .filter((item) => {
            const bateCategoria = appState.categoriaAtiva === 'todas' || item.tipo === appState.categoriaAtiva;
            const bateTexto =
                item.titulo.toLowerCase().includes(termo) ||
                item.empresa.toLowerCase().includes(termo) ||
                item.endereco.toLowerCase().includes(termo);
            const bateRaio = item.distanciaKm === null || item.distanciaKm <= raioMax;
            return bateCategoria && bateTexto && bateRaio;
        })
        .sort((a, b) => (a.distanciaKm ?? Infinity) - (b.distanciaKm ?? Infinity));

    document.getElementById('titulo-resultados').textContent =
        `${filtrados.length} oportunidade(s) num raio de ${raioMax} km`;

    if (filtrados.length === 0) {
        lista.innerHTML = `<p class="subtitulo">Nenhum resultado encontrado neste filtro. Aumente o raio ou ative o GPS.</p>`;
        return;
    }

    filtrados.forEach((item) => {
        let marcador = null;

        if (map && item.lat !== null && item.lon !== null && typeof mapboxgl !== 'undefined') {
            const elementoPino = criarElementoPino(item);
            marcador = new mapboxgl.Marker({
                element: elementoPino,
                anchor: 'bottom'
            })
                .setLngLat([item.lon, item.lat])
                .setPopup(
                    new mapboxgl.Popup({ offset: 25 }).setHTML(
                        `<strong>${escaparHTML(item.titulo)}</strong><br>${escaparHTML(item.empresa)}<br><small>${escaparHTML(item.endereco)}</small>`
                    )
                )
                .addTo(map);

            elementoPino.addEventListener('click', () => {
                desenharRota(item.lon, item.lat);
            });

            marcadoresAtivos.push(marcador);
        }

        const tempoMin = Math.max(5, Math.round(item.distanciaKm * 6));
        const salarioTexto = item.salarioBruto == null
            ? (item.tipo === 'empresa_gps' ? 'Empresa local mapeada' : 'Remuneração a combinar')
            : 'R$ ' + item.salarioBruto;

        const badgeClass = item.tipo === 'freelance' ? 'badge-freelance' : (item.tipo === 'empresa_gps' ? 'badge-gps' : 'badge-fixa');

        const card = document.createElement('div');
        card.className = 'card-item';
        card.innerHTML = `
            <div class="card-top">
                <h4>${escaparHTML(item.titulo)}</h4>
                <span class="badge-tipo ${badgeClass}">${escaparHTML(item.tagLabel)}</span>
            </div>
            <p><strong>${escaparHTML(item.empresa)}</strong> • 📍 ${escaparHTML(item.endereco)}</p>
            <div class="metrics-row">
                <span>🛣️ ${(item.distanciaKm === null ? 'Sem local no mapa' : item.distanciaKm.toFixed(1) + ' km (~' + tempoMin + ' min)')}</span>
                <span>💰 ${escaparHTML(salarioTexto)}</span>
            </div>
            <div class="card-actions">
                <button type="button" class="btn-mapa">Ver no mapa</button>
                ${item.tipo === 'empresa_gps' || appState.usuarioTipo === 'EMPRESA'
                    ? '' : '<button type="button" class="btn-candidatar">Candidatar-se</button>'}
            </div>
        `;

        const candidatar = card.querySelector('.btn-candidatar');
        if (candidatar) candidatar.addEventListener('click', async () => {
            if (!appState.usuarioTipo) {
                abrirLogin();
                return;
            }
            candidatar.disabled = true;
            try {
                await api('apply', { id: item.id });
                candidatar.textContent = 'Candidatura enviada';
            } catch (error) {
                document.getElementById('status').textContent = error.message;
                candidatar.disabled = false;
            }
        });
        card.querySelector('.btn-mapa').disabled = item.distanciaKm === null;
        card.querySelector('.btn-mapa').onclick = () => {
            if (!map) return;
            desenharRota(item.lon, item.lat);
            map.flyTo({
                center: [item.lon, item.lat],
                zoom: 17,
                pitch: 65,
                essential: true
            });
            if (marcador) marcador.togglePopup();
        };

        lista.appendChild(card);
    });
}

function buscarPertoDeMim() {
    const status = document.getElementById('status');
    const botao = document.getElementById('botao-busca');

    if (!navigator.geolocation) {
        status.textContent = 'Seu navegador não suporta localização.';
        return;
    }

    status.textContent = 'Obtendo sua localização...';
    botao.disabled = true;

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const latitude = position.coords.latitude;
            const longitude = position.coords.longitude;
            appState.coordenadasUsuario = [longitude, latitude];

            if (map && typeof mapboxgl !== 'undefined') {
                map.flyTo({
                    center: [longitude, latitude],
                    zoom: 14.5,
                    pitch: 60,
                    essential: true
                });

                if (marcadorUsuario) marcadorUsuario.remove();

                const elemento = document.createElement('div');
                elemento.style.width = '22px';
                elemento.style.height = '22px';
                elemento.style.background = '#F5DABF';
                elemento.style.border = '4px solid #6C151E';
                elemento.style.borderRadius = '50%';
                elemento.style.boxShadow = '0 0 18px #F5DABF, 0 0 30px #6C151E';

                marcadorUsuario = new mapboxgl.Marker(elemento)
                    .setLngLat([longitude, latitude])
                    .setPopup(new mapboxgl.Popup().setText('Você está aqui'))
                    .addTo(map);
            }

            try {
                await pesquisarEmpresas(latitude, longitude);
            } finally {
                botao.disabled = false;
            }
        },
        (error) => {
            botao.disabled = false;
            if (error.code === 1) {
                status.textContent = 'Você precisa permitir o acesso à localização no navegador.';
            } else {
                status.textContent = 'Não foi possível obter o GPS agora. Usando localização padrão.';
            }
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
}

async function pesquisarEmpresas(latitude, longitude) {
    const status = document.getElementById('status');
    status.textContent = 'Buscando empresas em um raio de 10 km...';

    const servidores = [
        'https://overpass-api.de/api/interpreter',
        'https://overpass.kumi.systems/api/interpreter'
    ];

    const consulta = `
        [out:json][timeout:30];
        (
            nwr(around:10000,${latitude},${longitude})["office"~"^(it|software|telecommunication|computer|electronics|company)$"];
            nwr(around:10000,${latitude},${longitude})["shop"~"^(computer|electronics)$"];
            nwr(around:10000,${latitude},${longitude})["craft"="electronics_repair"];
        );
        out center tags;
    `;

    try {
        let dados = null;

        for (const servidor of servidores) {
            try {
                const resp = await fetch(servidor, {
                    method: 'POST',
                    body: consulta
                });
                if (resp.ok) {
                    dados = await resp.json();
                    break;
                }
            } catch {
            }
        }

        if (!dados || !Array.isArray(dados.elements)) {
            throw new Error('Os servidores de mapa estão ocupados no momento.');
        }

        const palavrasTecnologia =
            /tecnologia|software|informática|informatica|desenvolvimento|computação|computacao|sistemas|programação|programacao|telecom|digital|hardware|ti/i;

        const categoriasEspecificas = [
            'it', 'software', 'telecommunication',
            'computer', 'electronics', 'electronics_repair', 'company'
        ];

        const empresasMapeadas = dados.elements
            .filter((empresa) => {
                const tags = empresa.tags || {};
                if (!tags.name) return false;

                const categoria = tags.office || tags.shop || tags.craft || '';
                if (categoriasEspecificas.includes(categoria)) return true;

                const informacoes = [
                    tags.name, tags.description, tags.industry,
                    tags.office, tags.shop, tags.craft
                ].join(' ');

                return palavrasTecnologia.test(informacoes);
            })
            .filter((empresa) => (empresa.lat ?? empresa.center?.lat) != null)
            .map((empresa, index) => {
                const lat = empresa.lat ?? empresa.center.lat;
                const lon = empresa.lon ?? empresa.center.lon;
                const endereco = [
                    empresa.tags['addr:street'],
                    empresa.tags['addr:housenumber'],
                    empresa.tags['addr:city']
                ].filter(Boolean).join(', ') || 'Endereço não informado';

                const categoria =
                    empresa.tags.office || empresa.tags.shop || empresa.tags.craft || 'Tecnologia';

                return {
                    id: `gps-${empresa.id || index}`,
                    tipo: 'empresa_gps',
                    tagLabel: categoria,
                    titulo: empresa.tags.name,
                    empresa: `Categoria: ${categoria}`,
                    endereco,
                    salarioBruto: null,
                    vtIntegral: true,
                    lat,
                    lon,
                    whatsapp: '5561999990000'
                };
            });

        appState.itensMapa = [...appState.itensMapa.filter(item => item.tipo !== 'empresa_gps'), ...empresasMapeadas];
        aplicarFiltros();

        status.textContent = empresasMapeadas.length === 0
            ? 'Nenhuma empresa externa encontrada no raio de 10 km. Exibindo vagas do JobMaps.'
            : `${empresasMapeadas.length} empresas encontradas via GPS + vagas do JobMaps.`;
    } catch (erro) {
        console.error(erro);
        status.textContent = 'Erro na pesquisa: ' + erro.message;
    }
}

window.addEventListener('DOMContentLoaded', iniciarSistema);