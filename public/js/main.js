const $=s=>document.querySelector(s), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), money=v=>v==null?'A combinar':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});let user=null,jobs=[],map,markers,origin,reg=true;async function api(action, body) {
  const response = await fetch('/api/' + action, body === undefined ? {} : {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Falha na conexão com o servidor.');
    error.status = response.status;
    throw error;
  }
  return data;
}
function toast(s){$('#toast').textContent=s;$('#toast').style.display='block';setTimeout(()=>$('#toast').style.display='none',4000)}function formData(f){return Object.fromEntries(new FormData(f))}function card(j){return `<article class="tile"><span class="tag">${esc(j.tipo)} · ${esc(j.modalidade)}</span><h3>${esc(j.titulo)}</h3><p>${esc(j.empresa)} · ${esc(j.bairro||j.cidade||'Local não informado')}</p><strong>${money(j.salario_minimo)} ${esc(j.remuneracao_tipo||'')}</strong><p><button data-job="${Number(j.id)}">Ver oportunidade ↗</button></p></article>`}let originMarker;
let searchedCity;
const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const hasCoordinates = job => job.latitude != null && job.longitude != null;

function distance(job) {
  if (!origin || !hasCoordinates(job)) return Infinity;
  const radians = value => value * Math.PI / 180;
  const [lat, lon] = origin;
  const angle = Math.sin(radians(job.latitude - lat) / 2) ** 2 +
    Math.cos(radians(lat)) * Math.cos(radians(+job.latitude)) *
    Math.sin(radians(job.longitude - lon) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(angle)));
}

function filtered() {
  const query = normalize($('#search').value.trim());
  const type = $('#type').value;
  const mode = $('#mode').value;
  const category = $('#category').value;
  const workmode = $('#workmode').value;
  const radius = $('#radius').value;
  const salary = $('#salary').value;
  const today = new Intl.DateTimeFormat('sv-SE', {timeZone: 'America/Sao_Paulo'}).format(new Date());
  return jobs.filter(job =>
    (!query || normalize([job.titulo, job.empresa, job.bairro, job.cidade].join(' ')).includes(query)) &&
    (!searchedCity || (normalize(job.cidade) === normalize(searchedCity.localidade) && job.estado === searchedCity.uf)) &&
    (!type || job.tipo === type) && (!category || String(job.categoria_id) === category) &&
    (!workmode || job.modalidade === workmode) && (!radius || distance(job) <= +radius) &&
    (!salary || (job.remuneracao_tipo === 'MENSAL' && job.salario_minimo != null && +(job.salario_maximo ?? job.salario_minimo) >= +salary)) &&
    (!mode || (mode === 'now' ? job.urgente || job.data_servico === today : !job.exige_experiencia)));
}

function render() {
  const visible = filtered();
  $('#list').innerHTML = visible.map(card).join('') || '<p>Nenhuma vaga encontrada.</p>';
  $('#freelist').innerHTML = visible.filter(job => job.tipo === 'FREELANCE').map(card).join('') || '<p>Nenhum freelance encontrado.</p>';
  if (!markers) return;
  markers.clearLayers();
  for (const job of visible.filter(hasCoordinates)) {
    const button = document.createElement('button');
    button.textContent = job.titulo + ' · ' + job.empresa;
    button.onclick = () => detail(job);
    L.marker([+job.latitude, +job.longitude]).addTo(markers).bindPopup(button);
  }
}

function fitJobs() {
  const displayed = markers?.getLayers() ?? [];
  if (displayed.length) map.fitBounds(L.latLngBounds(displayed.map(marker => marker.getLatLng())), {maxZoom: 13, padding: [24, 24]});
}

async function load() {
  try {
    jobs = await api('jobs');
    const categories = new Map(jobs.filter(job => job.categoria).map(job => [String(job.categoria_id), job.categoria]));
    const select = $('#category');
    const selected = select.value;
    select.replaceChildren(new Option('Todas as categorias', ''));
    for (const [id, label] of categories) select.add(new Option(label, id));
    if (categories.has(selected)) select.value = selected;
    render();
    if (!origin) fitJobs();
  } catch (error) {
    $('#list').textContent = error.message;
    $('#freelist').textContent = error.message;
  }
}

if (window.L) {
  map = L.map('map').setView([-15.98, -48.06], 12);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>'
  }).addTo(map);
  markers = L.layerGroup().addTo(map);
} else {
  $('#mapmsg').textContent = 'Mapa indisponível. Confira sua conexão.';
}

$('#loc').onclick = () => {
  if (!navigator.geolocation) return toast('Geolocalização indisponível.');
  $('#mapmsg').textContent = 'Obtendo sua localização…';
  navigator.geolocation.getCurrentPosition(result => {
    origin = [result.coords.latitude, result.coords.longitude];
    searchedCity = null;
    $('#radius').disabled = false;
    $('#mapmsg').textContent = 'Localização definida. As distâncias são em linha reta.';
    if (map) {
      originMarker?.remove();
      originMarker = L.circleMarker(origin, {color: '#a60026', fillOpacity: 1}).addTo(map).bindTooltip('Sua localização');
      map.setView(origin, 13);
    }
    render();
  }, () => {
    $('#mapmsg').textContent = 'Confira a permissão de localização ou busque pelo CEP.';
  }, {timeout: 10000});
};

$('#cepbtn').onclick = async () => {
  const button = $('#cepbtn');
  button.disabled = true;
  try {
    showJobsForAddress(await lookupCep($('#cep').value));
  } catch (error) {
    toast(error.message);
  } finally {
    button.disabled = false;
  }
};

$('#search').addEventListener('input', () => {
  if (searchedCity) {
    searchedCity = null;
    $('#mapmsg').textContent = '';
  }
  render();
});
for (const id of ['type', 'mode', 'category', 'workmode', 'radius', 'salary']) {
  $('#' + id).addEventListener('input', render);
}

function showJobsForAddress(address) {
  searchedCity = address;
  origin = null;
  originMarker?.remove();
  $('#search').value = '';
  $('#radius').value = '';
  $('#radius').disabled = true;
  $('#mapmsg').textContent = 'Vagas em ' + address.localidade + ' / ' + address.uf +
    '. Ative a localiza\u00e7\u00e3o para filtrar por quil\u00f4metros.';
  render();
  fitJobs();
}

function auth() {
  $('#authMsg').textContent = '';
  if (user) return;
  (reg ? authForm.elements.nome : authForm.elements.email).focus({preventScroll: true});
  $('#auth').scrollIntoView({block: 'start'});
}

function updateSession(account) {
  user = account;
  $('#auth').hidden = Boolean(account);
  $('#entrySession').hidden = !account;
  if (account) $('#entryGreeting').textContent = 'Ol\u00e1, ' + account.nome;
  requestAnimationFrame(() => map?.invalidateSize());
  $('#account').textContent = account ? 'Sair' : 'Entrar ↗';
  panel();
}

$('#account').onclick = async () => {
  if (!user) {
    reg = false;
    updateAuthFields();
    return auth();
  }
  try {
    await api('logout', {});
    updateSession(null);
  } catch (error) {
    toast(error.message);
  }
};
$('#panelLogin').onclick = auth;
document.querySelectorAll('.close').forEach(button => {
  button.onclick = () => button.closest('dialog').close();
});

const authForm = $('#authForm');
function togglePassword(visible) {
  authForm.elements.senha.type = visible ? 'text' : 'password';
  $('#togglePassword').textContent = visible ? 'Ocultar' : 'Mostrar';
  $('#togglePassword').setAttribute('aria-pressed', String(visible));
}

$('#togglePassword').onclick = () => togglePassword(authForm.elements.senha.type === 'password');
authForm.elements.cep.addEventListener('input', event => {
  const digits = event.target.value.replace(/\D/g, '').slice(0, 8);
  event.target.value = digits.length > 5 ? digits.slice(0, 5) + '-' + digits.slice(5) : digits;
});

function updateAuthFields() {
  const fields = authForm.elements;
  const candidate = fields.tipo.value === 'CANDIDATO';
  $('#registerFields').hidden = !reg;
  $('#authConsent').hidden = !reg;
  $('#authPasswordHint').hidden = !reg;
  $('#authCepField').hidden = !candidate;
  fields.nome.required = reg;
  fields.aceite.required = reg;
  fields.telefone.required = reg && candidate;
  fields.cep.required = reg && candidate;
  fields.senha.minLength = reg ? 8 : 1;
  fields.senha.autocomplete = reg ? 'new-password' : 'current-password';
  if (reg) fields.senha.setAttribute('aria-describedby', 'authPasswordHint');
  else fields.senha.removeAttribute('aria-describedby');
  $('#authNameLabel').textContent = candidate ? 'Nome completo' : 'Nome da empresa';
  $('#authTitle').textContent = reg ? 'Crie sua conta' : 'Entre na sua conta';
  $('#authDescription').textContent = reg
    ? (candidate ? 'Informe seu CEP para encontrar vagas na sua cidade.' : 'Crie seu perfil para publicar e gerenciar vagas.')
    : 'Acompanhe suas candidaturas e encontre novas oportunidades.';
  $('#authSubmit').textContent = reg ? (candidate ? 'Procurar emprego' : 'Cadastrar empresa') : 'Entrar';
  $('#switchAuth').textContent = reg ? 'J\u00e1 tenho conta' : 'Criar conta';
  $('#authMsg').textContent = '';
  $('#authMsg').classList.remove('auth-error');
  togglePassword(false);
}
authForm.elements.tipo.onchange = updateAuthFields;
for (const button of document.querySelectorAll('[data-register]')) {
  button.onclick = () => {
    reg = true;
    authForm.elements.tipo.value = button.dataset.register;
    updateAuthFields();
    auth();
  };
}
$('#switchAuth').onclick = () => {
  reg = !reg;
  updateAuthFields();
  (reg ? authForm.elements.nome : authForm.elements.email).focus();
};
updateAuthFields();

async function lookupCep(value) {
  const cep = value.replace(/\D/g, '');
  if (cep.length !== 8) throw new Error('Informe um CEP de 8 dígitos.');
  const response = await fetch('https://viacep.com.br/ws/' + cep + '/json/', {
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error('O serviço de CEP está indisponível.');
  const address = await response.json();
  if (address.erro) throw new Error('CEP não encontrado.');
  return address;
}

authForm.onsubmit = async event => {
  event.preventDefault();
  const form = authForm.elements;
  const registration = reg;
  const values = formData(authForm);
  const candidate = registration && values.tipo === 'CANDIDATO';
  const body = registration
    ? {...values, aceite: form.aceite.checked}
    : {email: values.email, senha: values.senha};

  const controls = [...authForm.querySelectorAll('input, select, button'), $('#switchAuth')];
  controls.forEach(control => { control.disabled = true; });
  authForm.setAttribute('aria-busy', 'true');
  $('#authMsg').classList.remove('auth-error');
  $('#authMsg').textContent = candidate ? 'Buscando a cidade do seu CEP\u2026' : 'Aguarde\u2026';
  try {
    let address;
    if (candidate) {
      address = await lookupCep(body.cep);
      body.cidade = address.localidade;
      body.estado = address.uf;
      $('#authMsg').textContent = 'Criando sua conta\u2026';
    }
    const account = await api(registration ? 'register' : 'login', body);
    updateSession(account);
    authForm.reset();
    reg = true;
    updateAuthFields();
    if (address) {
      $('#cep').value = address.cep || body.cep;
      showJobsForAddress(address);
      location.hash = 'mapa';
      $('#mapa').scrollIntoView({block: 'start'});
    } else {
      location.hash = 'panel';
    }
    toast('Ol\u00e1, ' + account.nome);
  } catch (error) {
    $('#authMsg').textContent = error.message;
    $('#authMsg').classList.add('auth-error');
  } finally {
    controls.forEach(control => { control.disabled = false; });
    authForm.removeAttribute('aria-busy');
  }
};

api('session').then(account => {
  if (!user) updateSession(account);
}).catch(error => {
  if (error.status !== 403) $('#dashboard').textContent = error.message;
});
function detail(j){$('#detailBody').innerHTML=`<h2>${esc(j.titulo)}</h2><p>${esc(j.empresa)} · ${esc(j.verificacao)}</p><p>${esc(j.descricao)}</p><p>Requisitos: ${esc(j.requisitos||'Não informados')}</p><p>${money(j.salario_minimo)} · ${esc(j.remuneracao_tipo)}</p><label for="intro">Breve apresentação</label><textarea id="intro" maxlength="3000" placeholder="Conte um pouco sobre você"></textarea><label for="resumeUrl">Link do currículo (opcional)</label><input id="resumeUrl" type="url" maxlength="500" placeholder="https://"><p><button id="apply">Candidatar</button> <button id="save">Salvar</button> <button id="report">Denunciar</button></p>${j.latitude!=null&&j.longitude!=null?`<a class="btn" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${Number(j.latitude)}&mlon=${Number(j.longitude)}#map=16/${Number(j.latitude)}/${Number(j.longitude)}">Ver localização</a>`:''}`;const facts = [
  [j.cidade, j.estado].filter(Boolean).join(' / '), j.modalidade,
  j.quantidade_vagas && j.quantidade_vagas + ' vaga(s)',
  j.publicado_em && 'Publicada em ' + j.publicado_em.slice(0, 10).split('-').reverse().join('/'),
  j.tipo === 'FREELANCE' && j.data_servico && 'Servi\u00e7o em ' + j.data_servico.split('-').reverse().join('/'),
  j.tipo === 'FREELANCE' && [j.horario_inicio, j.horario_fim].filter(Boolean).join(' \u00e0s '),
  j.tipo === 'FREELANCE' && j.total_horas && j.total_horas + ' h'
].filter(Boolean);
const metadata = document.createElement('p');
metadata.textContent = facts.join(' \u00b7 ');
$('#detailBody').querySelector('h2').after(metadata);
$('#detail').showModal();for(let a of ['apply','save','report'])$('#'+a).onclick=async()=>{if(!user){$('#detail').close();auth();return}try{let b={id:j.id};if(a==='apply'){b.apresentacao=$('#intro').value;b.curriculo_url=$('#resumeUrl').value.trim()}if(a==='report'){b.motivo=prompt('Motivo da denúncia');if(!b.motivo)return}await api(a,b);toast('Operação registrada');panel()}catch(e){toast(e.message)}}}document.addEventListener('click',e=>{if(e.target.dataset.job)detail(jobs.find(j=>+j.id===+e.target.dataset.job))});async function panel(){let d=$('#dashboard');$('#panelLogin').hidden=!!user;if(!user){d.textContent='Entre para acompanhar suas oportunidades.';return}try{const account=user;let [p, profile]=await Promise.all([api('panel'), api('profile')]);if(user!==account)return;d.innerHTML=`<h3>Olá, ${esc(user.nome)}</h3>`+Object.entries(p).map(([k,a])=>`<h3>${({jobs:'Minhas vagas',saved:'Favoritos',applications:'Candidaturas'})[k]}</h3>`+(a.map(x=>`<div class="tile">${esc(x.titulo)} · ${esc(x.nome||'')} ${esc(x.status||'')}${k==='applications'&&x.apresentacao? `<p class="application-intro">${esc(x.apresentacao)}</p>`:''} ${k==='jobs'? `<button type="button" data-edit="${Number(x.id)}">Editar</button> ${x.status==='ATIVA'?`<button type="button" data-close-job="${Number(x.id)}">Encerrar</button>`:''}`:''} ${user.tipo==='EMPRESA'&&k==='applications'?`<select data-status="${Number(x.id)}"><option>Alterar status</option><option>EM_ANALISE</option><option>ENTREVISTA</option><option>APROVADA</option><option>NAO_SELECIONADA</option></select>`:''}</div>`).join('')||'<p>Sem registros.</p>')).join('');d.insertAdjacentHTML('afterbegin', '<details class="tile"><summary>Editar perfil</summary><form id="profileForm">' +
  '<label>Nome <input name="nome" required maxlength="150"></label>' +
  '<label>Telefone <input name="telefone" type="tel" maxlength="20"></label>' +
  '<label>Descri\u00e7\u00e3o <textarea name="descricao" maxlength="2000"></textarea></label>' +
  (user.tipo === 'CANDIDATO'
    ? '<label>Objetivo profissional <textarea name="objetivo" maxlength="1000"></textarea></label>'
    : '<label>URL do logotipo <input type="url" name="logo" maxlength="500"></label>') +
  '<button>Salvar perfil</button></form></details>');
const profileForm = d.querySelector('#profileForm');
for (const field of profileForm.elements) {
  if (field.name) field.value = profile?.[field.name] ?? '';
}
profileForm.onsubmit = async event => {
  event.preventDefault();
  const button = profileForm.querySelector('button');
  button.disabled = true;
  try {
    updateSession(await api('update_profile', formData(profileForm)));
    toast('Perfil atualizado.');
  } catch (error) {
    toast(error.message);
    button.disabled = false;
  }
};
d.querySelectorAll('[data-status]').forEach(s=>s.onchange=async()=>{try{await api('status',{id:s.dataset.status,status:s.value});panel()}catch(e){toast(e.message)}});if(user.tipo==='EMPRESA'){d.insertAdjacentHTML('beforeend',`<h3>Publicar oportunidade</h3><form id="publish"><input type="hidden" name="id"><label>Categoria <select name="categoria_id"><option value="">Sem categoria</option></select></label><input name="titulo" required placeholder="Título"><textarea name="descricao" required placeholder="Descrição"></textarea><textarea name="requisitos" placeholder="Requisitos"></textarea><input name="cidade" required placeholder="Cidade"><input name="estado" required maxlength="2" placeholder="UF"><input name="bairro" placeholder="Bairro"><input name="latitude" type="number" step="any" placeholder="Latitude (opcional)"><input name="longitude" type="number" step="any" placeholder="Longitude (opcional)"><select name="tipo"><option>CLT</option><option>PJ</option><option>FREELANCE</option><option>ESTAGIO</option><option>JOVEM_APRENDIZ</option><option>TEMPORARIO</option></select><select name="modalidade"><option>PRESENCIAL</option><option>REMOTO</option><option>HIBRIDO</option></select><input name="salario" type="number" min="0" step=".01" placeholder="Remuneração"><select name="remuneracao_tipo"><option>MENSAL</option><option>HORA</option><option>DIARIA</option><option>TOTAL</option></select><input name="quantidade" type="number" min="1" value="1"><label>Data do serviço (freelance) <input name="data_servico" type="date"></label><label>Início <input type="time" name="horario_inicio"></label><label>Fim <input type="time" name="horario_fim"></label><label>Duração (horas) <input type="number" min="0.01" step="0.01" name="total_horas"></label><label><input type="checkbox" name="urgente"> Urgente</label><label><input type="checkbox" name="experiencia"> Exige experiência</label><button>Publicar vaga</button></form>`);const publish = $('#publish');
api('categories').then(categories => {
  for (const category of categories) publish.elements.categoria_id.add(new Option(category.nome, category.id));
}).catch(error => toast(error.message));
for (const button of d.querySelectorAll('[data-edit]')) {
  button.onclick = async () => {
    const job = p.jobs.find(item => String(item.id) === button.dataset.edit);
    const values = {...job, salario: job.salario_minimo, quantidade: job.quantidade_vagas,
      experiencia: job.exige_experiencia};
    for (const field of publish.elements) {
      if (!field.name) continue;
      if (field.type === 'checkbox') field.checked = Boolean(values[field.name]);
      else field.value = values[field.name] ?? '';
    }
    publish.querySelector('button').textContent = 'Salvar altera\u00e7\u00f5es';
    publish.scrollIntoView({block: 'center'});
    publish.elements.titulo.focus({preventScroll: true});
  };
}
for (const button of d.querySelectorAll('[data-close-job]')) {
  button.onclick = async () => {
    if (!confirm('Encerrar esta oportunidade?')) return;
    button.disabled = true;
    try {
      await api('publish', {id: button.dataset.closeJob, encerrar: true});
      toast('Vaga encerrada.');
      load();
      panel();
    } catch (error) {
      toast(error.message);
      button.disabled = false;
    }
  };
}
$('#publish').onsubmit=async e=>{e.preventDefault();try{await api('publish',formData(e.target));toast(e.target.elements.id.value ? 'Vaga atualizada' : 'Vaga publicada');load();panel()}catch(e){toast(e.message)}}}}catch(e){if(user)d.textContent=e.message}}const modules=[['JobNow','Trabalhe hoje'],['JobRoute','Mobilidade inteligente'],['JobBalance','Compare remunerações'],['JobTime','Trabalhe no seu tempo'],['JobStart','Primeiro emprego'],['JobTrust','Segurança profissional'],['JobRadar','Inteligência regional']];$('#modules').innerHTML=modules.map(([n,d])=>`<article class="tile"><h3>${n}</h3><p>${d}</p><button data-module="${n}">Explorar ↗</button></article>`).join('');document.querySelectorAll('[data-module]').forEach(b=>b.onclick=()=>tool(b.dataset.module));function tool(n){let t=$('#toolbox');t.innerHTML='<h3>'+n+'</h3>';if(n==='JobNow'||n==='JobStart'){$('#mode').value=n==='JobNow'?'now':'start';render();location.hash='jobs'}else if(n==='JobBalance'){t.innerHTML+=`<form id="balance">${['Salário mensal','Benefícios monetários','Custos mensais','Dias trabalhados','Horas de trabalho por dia','Minutos de viagem por trecho'].map((x,i)=>`<label>${x} <input type="number" min="0" step="any" required name="v${i}"></label>`).join('')}<button>Calcular</button></form><p id="result"></p>`;$('#balance').onsubmit=e=>{e.preventDefault();let [s,b,c,d,h,m]=Object.values(formData(e.target)).map(Number),hours=d*(h+2*m/60);$('#result').textContent='Após custos: '+money(s+b-c)+' · Horas mensais: '+hours.toFixed(1)+' · Valor por hora: '+(hours?money((s+b-c)/hours):'indefinido')}}else if(n==='JobRoute'){t.innerHTML+='<p>Use Minha localização e selecione uma vaga no mapa. Distância em linha reta não equivale a rota.</p>';if(origin){t.innerHTML+=jobs.filter(j=>j.latitude!=null&&j.longitude!=null).map(j=>`<p>${esc(j.titulo)}: ${(distance(j)).toFixed(1)} km em linha reta</p>`).join('')}}else if(n==='JobTime'){t.innerHTML+='<p>Preferência de horário neste dispositivo (ainda não filtra vagas).</p><input id="startTime" type="time"> <input id="endTime" type="time"> <button id="timeSave">Salvar preferência</button>';$('#timeSave').onclick=()=>{localStorage.setItem('jobtime',JSON.stringify([$('#startTime').value,$('#endTime').value]));toast('Preferência salva')}}else if(n==='JobTrust')t.innerHTML+='<p>Nunca pague para participar de seleção. Confira os dados da empresa. Use Denunciar nos detalhes da vaga. Verificação pendente não é garantia de segurança.</p>';else{let counts={};jobs.forEach(j=>counts[j.cidade||'Sem cidade']=(counts[j.cidade||'Sem cidade']||0)+1);t.innerHTML+='<p>Vagas ativas cadastradas na plataforma (não representam todo o mercado).</p>'+Object.entries(counts).map(([k,v])=>`<p>${esc(k)}: ${v} <meter min="0" max="${jobs.length}" value="${v}"></meter></p>`).join('')}}load();
