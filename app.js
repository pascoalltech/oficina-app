'use strict';
const $ = s => document.querySelector(s);
const CAMPOS = {
  filamento: [
    ['material', 'Tipo', ['PLA', 'PETG', 'PLA Silk', 'ABS', 'ASA', 'TPU', 'Outro']],
    ['marca', 'Marca', 'text'],
    ['cor', 'Nome da cor', 'text', 'd'], ['hex', 'Cor', 'color', 'd'],
    ['bicoMin', 'Bico na etiqueta, de (°C)', 'number', 'd'], ['bicoMax', 'até (°C)', 'number', 'd'],
    ['mesaMin', 'Mesa na etiqueta, de (°C)', 'number', 'd'], ['mesaMax', 'até (°C)', 'number', 'd'],
    ['ams', 'Onde está', ['Guardado', 'AMS espaço 1', 'AMS espaço 2', 'AMS espaço 3', 'AMS espaço 4', 'Rolo externo', 'Acabou']],
    ['gramas', 'Quanto resta (g)', 'number', 'd'], ['aberto', 'Aberto em', 'date', 'd'],
    ['preco', 'Valor pago (R$)', 'dinheiro', 'd'], ['comprado', 'Comprado em', 'date', 'd'], ['loja', 'Loja', 'text'],
    ['obs', 'Observações', 'area']],
  material: [
    ['nome', 'Produto', 'text'],
    ['categoria', 'Para que serve', ['Bico ou peça da impressora', 'Mesa de impressão', 'Cola ou adesivo', 'Limpeza', 'Pintura e acabamento', 'Ferramenta', 'Secagem e armazenamento', 'Ímã, parafuso ou encaixe', 'Outro']],
    ['marca', 'Marca', 'text'], ['medida', 'Tamanho ou modelo', 'text'],
    ['qtd', 'Quantidade', 'text'],
    ['preco', 'Valor total pago (R$)', 'dinheiro', 'd'], ['comprado', 'Comprado em', 'date', 'd'], ['loja', 'Loja', 'text'], ['obs', 'Observações', 'area']],
  gasto: [
    ['nome', 'Com o que gastou', 'text'],
    ['preco', 'Valor (R$)', 'dinheiro', 'd'], ['comprado', 'Data', 'date', 'd'],
    ['categoria', 'Categoria', ['Peça que comprei', 'Impressora e manutenção', 'Embalagem', 'Frete e entrega', 'Energia', 'Anúncio', 'Programa ou assinatura', 'Outro']],
    ['loja', 'Loja', 'text'], ['obs', 'Observações', 'area']]
};
const LIMITES = { bicoMin: [150, 350], bicoMax: [150, 350], mesaMin: [0, 130], mesaMax: [0, 130], gramas: [0, 10000] };
const le = (k, p) => { try { return JSON.parse(localStorage.getItem(k)) ?? p; } catch { return p; } };
let itens = le('oficina.itens', {}), pend = le('oficina.pend', {}), con = le('oficina.con', null);
let aba = 'filamento', editando = null, ocupado = false, denovo = false, erro = '';

function grava() {
  localStorage.setItem('oficina.itens', JSON.stringify(itens));
  localStorage.setItem('oficina.pend', JSON.stringify(pend));
}
function el(tag, props, ...filhos) { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; }
const reais = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const hoje = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
let mes = hoje().slice(0, 7);
// aceita 89,90 | 89.90 | 1.234,56 | 1.234 e devolve centavos
function centavos(t) {
  t = t.replace(/[R$\s]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : NaN;
}
const grupo = i => i.tipo === 'filamento' ? 'Filamento' : i.categoria || 'Outro';
function desenhaMes() {
  const soma = l => l.reduce((s, i) => s + i.preco, 0), pagos = Object.values(itens).filter(i => !i.apagado && i.preco > 0 && i.comprado);
  const m = pagos.filter(i => i.comprado.startsWith(mes)), cat = {};
  for (const i of m) cat[grupo(i)] = (cat[grupo(i)] || 0) + i.preco;
  $('#mes-nome').textContent = new Date(mes + '-15T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  $('#mes-total').textContent = reais(soma(m));
  $('#mes-ano').textContent = `Em ${mes.slice(0, 4)}: ${reais(soma(pagos.filter(i => i.comprado.startsWith(mes.slice(0, 4)))))}`;
  $('#mes-cat').replaceChildren(...Object.entries(cat).sort((a, b) => b[1] - a[1]).flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: reais(v) })]));
}
function mudaMes(n) { const [a, m] = mes.split('-').map(Number), d = new Date(a, m - 1 + n, 15); mes = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); desenha(); }
function faixa(a, b) { return a && b ? `${a} a ${b} °C` : a || b ? `${a || b} °C` : ''; }

function desenha() {
  document.querySelectorAll('[data-aba]').forEach(b => b.setAttribute('aria-selected', b.dataset.aba === aba));
  const q = $('#busca').value.trim().toLowerCase();
  const vivos = Object.values(itens).filter(i => !i.apagado && (aba === 'gasto' ? i.preco > 0 && i.comprado?.startsWith(mes) : i.tipo === aba));
  $('#mes').hidden = aba !== 'gasto'; if (aba === 'gasto') desenhaMes();
  const vis = vivos.filter(i => !q || Object.values(i).join(' ').toLowerCase().includes(q))
    .sort((a, b) => aba === 'gasto' ? b.comprado.localeCompare(a.comprado) || b.criado - a.criado : (a.ams || '').localeCompare(b.ams || '') || (a.nome || a.marca || '').localeCompare(b.nome || b.marca || ''));
  $('#lista').replaceChildren(...(vis.length ? vis.map(i => {
    const cor = el('span', { className: 'cor' }); if (i.tipo === 'filamento') cor.style.background = i.hex || '#888'; else cor.style.width = '0';
    const titulo = i.tipo === 'filamento' ? [i.material, i.cor, i.marca].filter(Boolean).join(' · ') : i.nome;
    const det = aba === 'gasto' ? [i.comprado.split('-').reverse().slice(0, 2).join('/'), grupo(i), i.loja] : i.tipo === 'filamento' ? [i.ams, faixa(i.bicoMin, i.bicoMax), i.gramas && i.gramas + ' g'] : [i.categoria, i.medida, i.qtd && 'Qtd: ' + i.qtd];
    const b = el('button', { type: 'button', className: 'item', onclick: () => abre(i) }, cor,
      el('span', { className: 'txt' }, el('strong', { textContent: titulo }), el('small', { textContent: det.filter(Boolean).join(' · ') }),
        ...(pend[i.id] ? [el('small', { textContent: 'Só no celular, ainda não enviado' })] : [])),
      ...(aba === 'gasto' ? [el('span', { className: 'valor', textContent: reais(i.preco) })] : []));
    return b;
  }) : [el('p', { className: 'vazio', textContent: q ? 'Nada encontrado com esse nome.' : aba === 'gasto' ? 'Nenhum gasto neste mês. O preço dos filamentos e produtos entra aqui sozinho.' : aba === 'filamento' ? 'Cadastre seu primeiro rolo. Tenha a etiqueta por perto.' : 'Cadastre bicos, cola, tinta, ferramentas e o que mais você usa.' })]));
  const n = Object.keys(pend).length, e = $('#estado');
  e.className = erro ? 'ruim' : n || !con ? 'falta' : '';
  e.textContent = ocupado ? 'Enviando…' : erro ? 'Não enviou' : !con ? 'Conectar' : !navigator.onLine ? (n ? `Sem internet · ${n} guardado${n > 1 ? 's' : ''}` : 'Sem internet') : n ? `${n} para enviar` : 'Tudo enviado';
}

function abre(item) {
  editando = item || { id: crypto.randomUUID(), tipo: aba, criado: Date.now() };
  $('#ficha-titulo').textContent = item ? 'Editar' : aba === 'filamento' ? 'Novo filamento' : aba === 'gasto' ? 'Novo gasto' : 'Novo produto';
  $('#apagar').hidden = !item; $('#ficha-erro').textContent = '';
  const nos = []; let dupla = null;
  for (const [k, rot, tipo, d] of CAMPOS[editando.tipo]) {
    let c;
    if (Array.isArray(tipo)) { c = el('select', {}); const v = editando[k]; for (const o of (v && !tipo.includes(v) ? [v, ...tipo] : tipo)) c.append(el('option', { textContent: o, value: o })); }
    else if (tipo === 'area') c = el('textarea', { maxLength: 1000 });
    else { c = el('input', { type: tipo === 'dinheiro' ? 'text' : tipo, maxLength: 80 }); if (tipo === 'number') c.inputMode = 'numeric'; if (tipo === 'dinheiro') { c.inputMode = 'decimal'; c.placeholder = '0,00'; } }
    c.name = k; if (editando[k] != null) c.value = tipo === 'dinheiro' ? (editando[k] / 100).toFixed(2).replace('.', ',') : editando[k]; else if (k === 'comprado' && !item) c.value = hoje(); else if (tipo === 'color') c.value = '#ffffff';
    const l = el('label', {}, rot, c);
    if (d) { if (!dupla) { dupla = el('div', { className: 'dupla' }); nos.push(dupla); } dupla.append(l); if (dupla.children.length === 2) dupla = null; } else nos.push(l);
  }
  $('#campos').replaceChildren(...nos); $('#ficha').showModal();
}

$('#ficha form').addEventListener('submit', ev => {
  ev.preventDefault();
  const novo = { ...editando }, falha = t => { $('#ficha-erro').textContent = t; };
  for (const [k, rot, tipo] of CAMPOS[novo.tipo]) {
    const c = ev.target.elements[k], v = c.value.trim();
    if (tipo === 'number') {
      if (c.validity.badInput) return falha(`Escreva só números em "${rot}".`);
      if (v === '') { delete novo[k]; continue; }
      const n = Number(v), [a, b] = LIMITES[k]; if (!(n >= a && n <= b)) return falha(`"${rot}" precisa ficar entre ${a} e ${b}. Confira a etiqueta.`);
      novo[k] = n;
    } else if (tipo === 'dinheiro') {
      if (v === '') { delete novo[k]; continue; }
      novo[k] = centavos(v); if (!(novo[k] >= 0 && novo[k] <= 1e8)) return falha('Escreva o valor assim: 89,90.');
    } else if (v) novo[k] = v; else delete novo[k];
  }
  if (novo.tipo === 'material' && !novo.nome) return falha('Escreva o nome do produto.');
  if (novo.tipo === 'gasto' && !novo.nome) return falha('Escreva com o que você gastou.');
  if (novo.tipo === 'gasto' && !novo.preco) return falha('Escreva o valor.');
  if (novo.preco && !novo.comprado) return falha('Escolha a data da compra, para o valor entrar no mês certo.');
  if (novo.tipo === 'filamento' && !novo.marca) return falha('Escreva a marca do filamento.');
  for (const p of ['bico', 'mesa']) if (novo[p + 'Min'] > novo[p + 'Max']) return falha('A temperatura "de" está maior que a "até".');
  const outro = /^AMS|externo/.test(novo.ams || '') && Object.values(itens).find(i => !i.apagado && i.id !== novo.id && i.ams === novo.ams);
  if (outro) { if (!confirm(`Já existe um rolo em "${novo.ams}": ${[outro.material, outro.cor, outro.marca].filter(Boolean).join(' ')}. Mudar aquele para "Guardado"?`)) return; guarda({ ...outro, ams: 'Guardado' }); }
  guarda(novo); $('#ficha').close(); sinc();
});
function guarda(i) { i.mudou = Math.max(Date.now(), (itens[i.id]?.mudou || 0) + 1); itens[i.id] = i; pend[i.id] = i.mudou; grava(); desenha(); }
$('#apagar').onclick = () => { if (confirm('Apagar este cadastro?')) { guarda({ ...editando, apagado: true }); $('#ficha').close(); sinc(); } };

async function gh(caminho, op = {}) {
  const r = await fetch('https://api.github.com/repos/' + con.repo + caminho, { ...op, cache: 'no-store', signal: AbortSignal.timeout(25000), headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + con.chave } });
  if (r.status === 401) throw Error('A chave não foi aceita ou venceu. Crie outra e conecte de novo.');
  if (r.status === 403) throw Error('A chave não tem permissão para gravar nesse projeto.');
  return r;
}
const b64 = t => { let s = ''; for (const b of new TextEncoder().encode(t)) s += String.fromCharCode(b); return btoa(s); };
const deB64 = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g, '')), c => c.charCodeAt(0)));

async function sinc() {
  if (ocupado) { denovo = true; return; }
  if (!con || !navigator.onLine) return desenha();
  ocupado = true; erro = ''; desenha();
  try {
    let ok = false;
    for (let t = 0; t < 4 && !ok; t++) {
      const r = await gh('/contents/dados.json'); let sha, longe = {};
      if (r.status === 404) { if (!(await gh('')).ok) throw Error('Projeto não encontrado. Confira o nome e se a chave vale para ele.'); }
      else if (!r.ok) throw Error('O GitHub não respondeu direito. Tento de novo depois.');
      else { const j = await r.json(); sha = j.sha; try { longe = JSON.parse(deB64(j.content)).itens; } catch { longe = null; } if (!longe || typeof longe !== 'object') throw Error('O arquivo de dados está com problema. Nada foi alterado.'); }
      for (const [id, i] of Object.entries(longe)) if (i && CAMPOS[i.tipo] && i.id === id && !(itens[id]?.mudou >= i.mudou)) { itens[id] = i; delete pend[id]; }
      grava();
      const foto = { ...pend };
      if (!Object.keys(foto).length) { ok = true; break; }
      const p = await gh('/contents/dados.json', { method: 'PUT', body: JSON.stringify({ message: 'Cadastro pelo celular', content: b64(JSON.stringify({ versao: 1, itens: { ...longe, ...itens } }, null, 1)), sha }) });
      if (p.status === 409 || p.status === 422) continue;
      if (!p.ok) throw Error('O GitHub não aceitou o envio. Seus dados continuam no celular.');
      for (const id in foto) if (pend[id] === foto[id]) delete pend[id];
      grava(); ok = true;
    }
    if (!ok) throw Error('Outro aparelho está enviando agora. Tento de novo depois.');
  } catch (e) { erro = navigator.onLine ? (e instanceof TypeError || e.name === 'TimeoutError' ? 'Não consegui falar com o GitHub. Seus dados continuam no celular.' : e.message) : ''; }
  ocupado = false; desenha(); if ($('#conexao').open) mostraCon();
  if (denovo) { denovo = false; sinc(); }
}
function mostraCon() {
  const n = Object.keys(pend).length;
  $('#con-estado').textContent = ocupado ? 'Enviando…' : !con ? 'Ainda não conectado. O que você cadastrar fica guardado neste celular.' : n ? `${n} cadastro(s) esperando envio.` : 'Conectado. Tudo enviado.';
  $('#con-erro').textContent = erro;
}
$('#conexao form').addEventListener('submit', ev => {
  ev.preventDefault();
  const repo = $('#con-repo').value.trim(), chave = $('#con-chave').value.trim() || con?.chave;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { $('#con-erro').textContent = 'Escreva no formato conta/projeto.'; return; }
  if (!chave) { $('#con-erro').textContent = 'Cole a chave de acesso.'; return; }
  if (!navigator.onLine) { $('#con-erro').textContent = 'Você está sem internet. Conecte e tente de novo.'; return; }
  con = { repo, chave }; localStorage.setItem('oficina.con', JSON.stringify(con)); $('#con-chave').value = ''; sinc(); mostraCon();
});
$('#copia').onclick = () => { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ versao: 1, itens }, null, 1)], { type: 'application/json' })), download: 'oficina-3d-copia.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
$('#estado').onclick = () => { $('#con-repo').value = con?.repo || 'pascoalltech/oficina-dados'; mostraCon(); $('#conexao').showModal(); if (con) sinc(); };
document.querySelectorAll('.fechar').forEach(b => b.onclick = () => b.closest('dialog').close());
document.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { aba = b.dataset.aba; desenha(); });
$('#novo').onclick = () => abre(); $('#busca').oninput = desenha;
$('#mes-antes').onclick = () => mudaMes(-1); $('#mes-depois').onclick = () => mudaMes(1);
addEventListener('online', sinc); addEventListener('offline', desenha);
document.addEventListener('visibilitychange', () => { if (!document.hidden) sinc(); });
navigator.storage?.persist?.();
navigator.serviceWorker?.register('sw.js');
desenha(); sinc();
