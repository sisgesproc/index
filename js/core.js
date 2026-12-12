
/* ============================================================================
 * SISPROC — JSCore: comunicação com o servidor, construtor seguro de DOM,
 * formatação e componentes de interface. Nenhum dado é inserido via innerHTML.
 * ========================================================================== */
const App = { token: '', estado: null, meta: null, rota: null, ocupado: 0, refCache: {} };

/* ------------------------------ armazenamento ------------------------------ */
const Armazem = {
  ler: function (k) { try { return window.sessionStorage.getItem(k) || ''; } catch (e) { return ''; } },
  gravar: function (k, v) { try { if (v) window.sessionStorage.setItem(k, v); else window.sessionStorage.removeItem(k); } catch (e) { /* ignora */ } }
};

/* ------------------------------ servidor ----------------------------------- */
/** Nome exibido na barra inferior de licença. */
const LICENCIADO_PARA = 'Sebastião Torquato';
function ocupar(delta) {
  App.ocupado += delta;
  const b = document.getElementById('barra-progresso');
  if (b) b.hidden = App.ocupado <= 0;
  if (App.ocupado <= 0) Array.prototype.slice.call(document.querySelectorAll('.carga-pagina')).forEach(function (x) { if (x.parentNode) x.parentNode.removeChild(x); });
}
/** Círculo girando com 3 pontinhos, em linha, para páginas que ainda estão buscando os dados. */
function cargaPagina(texto) {
  return h('div', { class: 'carga-pagina', role: 'status', 'aria-live': 'polite', 'aria-label': texto || 'Carregando' }, h('div', { class: 'giro' }, h('div', { class: 'anel' }), h('div', { class: 'pontos' }, h('i'), h('i'), h('i')))); // só o círculo, sem texto
}
/** Chama o roteador do servidor. Rejeita com Error(mensagem segura). */
/** Dentro do Apps Script usa google.script.run; hospedado fora (ex.: GitHub Pages) usa fetch para a URL do Web App. */
function emAppsScript() { return typeof google !== 'undefined' && !!google.script && !!google.script.run; }

function tratarResposta(r, resolve, reject) {
  if (r && r.ok) return resolve(r.dados);
  if (r && r.sessaoInvalida && App.token) { App.token = ''; Armazem.gravar('sgp_tk', ''); Principal.mostrarLogin('Sessão expirada. Entre novamente.'); }
  reject(new Error(r && r.erro ? r.erro : 'Resposta inválida do servidor.'));
}

/** Rolagem infinita: listas carregam de 20 em 20. A tela pede a "página" N; o servidor devolve as N*20 primeiras linhas
 *  (a tela mostra tudo o que já foi carregado) e a paginação informada reflete páginas de 20. */
const TAMANHO_ROLAGEM = 100;
function api(acao, payload, opc) {
  const o = payload && payload.opcoes;
  if (!o || typeof o.page !== 'number') return apiBase(acao, payload, opc);
  const pedida = Math.max(1, o.page), p2 = Object.assign({}, payload, { opcoes: Object.assign({}, o, { page: 1, pageSize: TAMANHO_ROLAGEM * pedida }) });
  return apiBase(acao, p2).then(function (r) {
    if (r && r.pagination) { const t = r.pagination.total; r.pagination = { page: pedida, pageSize: TAMANHO_ROLAGEM, total: t, totalPages: Math.max(1, Math.ceil(t / TAMANHO_ROLAGEM)) }; }
    return r;
  });
}

window.ocuparGlobal = ocupar;
function apiBase(acao, payload, opc) {
  const silencioso = !!App.silencioso; // chamadas de pré-carga em segundo plano não acendem o carregamento da página
  const ocupar = silencioso ? function () {} : window.ocuparGlobal;
  return new Promise(function (resolve, reject) {
    ocupar(1);
    if (emAppsScript()) {
      google.script.run
        .withSuccessHandler(function (r) { ocupar(-1); tratarResposta(r, resolve, reject); })
        .withFailureHandler(function (e) { ocupar(-1); reject(new Error((e && e.message) || 'Falha de comunicação com o servidor.')); })
        .executarAcaoServidor(App.token, acao, payload || {});
      return;
    }
    const url = (window.SGP_CONFIG && window.SGP_CONFIG.apiUrl) || '';
    if (!url) { ocupar(-1); return reject(new Error('Endereço do servidor (apiUrl) não configurado.')); }
    if (opc && opc.progresso) { // envio com progresso real de bytes (XMLHttpRequest)
      const x = new XMLHttpRequest();
      x.open('POST', url); x.setRequestHeader('Content-Type', 'text/plain;charset=utf-8');
      x.upload.onprogress = function (ev) { if (ev.lengthComputable) opc.progresso(ev.loaded, ev.total); };
      x.onerror = x.ontimeout = function () { ocupar(-1); reject(new Error('Falha de comunicação com o servidor.')); };
      x.onload = function () {
        ocupar(-1);
        if (x.status < 200 || x.status >= 300) return reject(new Error('Servidor respondeu ' + x.status + '.'));
        let r; try { r = JSON.parse(x.responseText); } catch (e) { return reject(new Error('Resposta inválida do servidor.')); }
        tratarResposta(r, resolve, reject);
      };
      x.send(JSON.stringify({ token: App.token || '', acao: acao, payload: payload || {} }));
      return;
    }
    // text/plain evita o preflight de CORS; o corpo é o mesmo { token, acao, payload } do roteador do servidor
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ token: App.token || '', acao: acao, payload: payload || {} }), redirect: 'follow', credentials: 'omit' })
      .then(function (resp) { if (!resp.ok) throw new Error('Servidor respondeu ' + resp.status + '.'); return resp.json(); })
      .then(function (r) { ocupar(-1); tratarResposta(r, resolve, reject); })
      .catch(function (e) { ocupar(-1); reject(new Error(e && e.message ? 'Falha de comunicação com o servidor: ' + e.message : 'Falha de comunicação com o servidor.')); });
  });
}

/** Ícone SVG de traço (sem innerHTML). paths: lista de atributos "d". */
function svgIcone(paths, classe, tam) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', classe || 'ico'); svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
  if (tam) { svg.setAttribute('width', tam); svg.setAttribute('height', tam); }
  paths.forEach(function (d) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.appendChild(p); });
  return svg;
}

/* ------------------------------ DOM seguro --------------------------------- */
function h(tag, attrs) {
  const el = document.createElement(tag);
  if (attrs) Object.keys(attrs).forEach(function (k) {
    const v = attrs[k];
    if (v === undefined || v === null || v === false) return;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked' || k === 'disabled' || k === 'hidden' || k === 'selected' || k === 'multiple' || k === 'required') el[k] = !!v;
    else if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  });
  for (let i = 2; i < arguments.length; i++) anexar(el, arguments[i]);
  return el;
}
function anexar(el, f) {
  if (f === null || f === undefined || f === false) return;
  if (Array.isArray(f)) { f.forEach(function (x) { anexar(el, x); }); return; }
  el.appendChild(f instanceof Node ? f : document.createTextNode(String(f)));
}
function limpar(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
function montar(el, filhos) { limpar(el); anexar(el, filhos); return el; }

/* ------------------------------ formatação --------------------------------- */
const Fmt = {
  moeda: function (v) { const n = Number(v); if (v === '' || v === null || v === undefined || !isFinite(n)) return ''; return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); },
  numero: function (v) { const n = Number(v); return isFinite(n) ? n.toLocaleString('pt-BR') : ''; },
  data: function (v) { const s = String(v || '').substring(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split('-').reverse().join('/') : String(v || ''); },
  dataHora: function (v) { const s = String(v || ''); if (s.length < 16) return Fmt.data(s); const d = new Date(s); return isNaN(d) ? s : d.toLocaleString('pt-BR'); },
  cpfcnpj: function (v) { const d = String(v || '').replace(/\D/g, ''); if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4'); if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5'); return String(v || ''); },
  telefone: function (v) { const d = String(v || '').replace(/\D/g, ''); if (d.length === 11) return d.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3'); if (d.length === 10) return d.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3'); return String(v || ''); },
  cep: function (v) { const d = String(v || '').replace(/\D/g, ''); return d.length === 8 ? d.replace(/(\d{5})(\d{3})/, '$1-$2') : String(v || ''); },
  hoje: function () { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
  porTipo: function (t, v) {
    switch (t) {
      case 'moeda': return Fmt.moeda(v); case 'data': return Fmt.data(v); case 'cpf': case 'cnpj': case 'cpfcnpj': return Fmt.cpfcnpj(v);
      case 'telefone': return Fmt.telefone(v); case 'cep': return Fmt.cep(v); case 'percentual': return v === '' || v === undefined ? '' : Fmt.numero(v) + '%';
      case 'numero': return v === '' || v === undefined ? '' : Fmt.numero(v); default: return v === undefined || v === null ? '' : String(v);
    }
  }
};
const Mascaras = {
  cpf: function (v) { const d = v.replace(/\D/g, '').substring(0, 11); return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2'); },
  cnpj: function (v) { const d = v.replace(/\D/g, '').substring(0, 14); return d.replace(/(\d{2})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1/$2').replace(/(\d{4})(\d{1,2})$/, '$1-$2'); },
  cpfcnpj: function (v) { return v.replace(/\D/g, '').length > 11 ? Mascaras.cnpj(v) : Mascaras.cpf(v); },
  telefone: function (v) { const d = v.replace(/\D/g, '').substring(0, 11); return d.length > 10 ? d.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3') : d.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3').replace(/-$/, ''); },
  cep: function (v) { const d = v.replace(/\D/g, '').substring(0, 8); return d.length > 5 ? d.replace(/(\d{5})(\d{1,3})/, '$1-$2') : d; }
};
function selo(texto, cor) { return h('span', { class: 'selo' + (cor ? ' ' + cor : '') }, texto); }
function corStatus(s) {
  const t = String(s || '').toUpperCase();
  if (['ATIVO', 'PAGO', 'REALIZADA', 'CONCLUÍDO', 'CONCLUIDO', 'LIBERADA', 'ATIVA', 'FAVORAVEL_EMPRESA'].indexOf(t) >= 0) return 'verde';
  if (['INATIVO', 'CANCELADO', 'CANCELADA', 'VENCIDO', 'VENCIDA'].indexOf(t) >= 0) return 'verm';
  if (['PENDENTE', 'AGENDADA', 'HOJE', 'PROXIMA', 'PROXIMO_VENCIMENTO', 'PARCIALMENTE LIBERADA', 'ADIADA', 'A VENCER'].indexOf(t) >= 0) return 'ambar';
  return 'azul';
}
const ROTULOS_ALERTA = { VENCIDO: 'Vencido', PROXIMO_VENCIMENTO: 'Vence em breve', NO_PRAZO: 'No prazo', NENHUM: '', HOJE: 'Hoje', PROXIMA: 'Próxima', FUTURA: 'Futura', PASSADA: 'Passada' };

/* ------------------------------ componentes -------------------------------- */
function toast(msg, tipo) {
  const el = h('div', { class: 'toast ' + (tipo || '') }, msg);
  document.getElementById('toasts').appendChild(el);
  setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, tipo === 'erro' ? 7000 : 3500);
}
function erro(e) { toast((e && e.message) || String(e), 'erro'); }

/** Abre uma janela modal. Retorna { fechar, corpo }. */
/** Ícone do cabeçalho do modal: pelo tipo (incluir, editar, importar) deduzido do título, ou opc.icone. */
function iconeModal(opc) {
  const t = String(opc.titulo || '');
  if (opc.icone) return opc.icone;
  if (/^(Novo|Nova)\b/.test(t)) return ['M12 5v14', 'M5 12h14'];
  if (/^(Editar|Alterar)\b/.test(t)) return ['M12 20h9', 'M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z'];
  if (/^Importar\b/.test(t)) return ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M17 8l-5-5-5 5', 'M12 3v12'];
  return ['M12 16v-4', 'M12 8h.01', 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z'];
}

function modal(opc) {
  const anterior = document.activeElement;
  const corpo = h('div', { class: 'corpo' }, opc.corpo);
  const rodape = h('footer');
  const fundo = h('div', { class: 'fundo-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': opc.titulo });
  const caixa = h('div', { class: 'modal' + (opc.estreito ? ' estreito' : '') + (opc.largo ? ' largo' : '') }, h('header', { class: 'cab-modal' }, h('span', { class: 'ico-modal', 'aria-hidden': 'true' }, svgIcone(iconeModal(opc), 'ico-m', 20)), h('div', { class: 'tit-modal' }, h('h2', null, opc.titulo), opc.subtitulo ? h('small', null, opc.subtitulo) : null), h('button', { class: 'x', type: 'button', 'aria-label': 'Fechar', onclick: function () { fechar(); } }, '×')), corpo, rodape);
  fundo.appendChild(caixa);
  function fechar() { if (fundo.parentNode) fundo.parentNode.removeChild(fundo); document.removeEventListener('keydown', tecla); if (anterior && anterior.focus) try { anterior.focus(); } catch (e) { /* ignora */ } if (opc.aoFechar) opc.aoFechar(); }
  function tecla(ev) { if (ev.key === 'Escape') fechar(); }
  document.addEventListener('keydown', tecla);
  (opc.botoes || []).forEach(function (b) {
    const btn = h('button', { class: 'btn ' + (b.classe || ''), type: 'button' }, b.texto);
    btn.addEventListener('click', function () {
      const r = b.acao ? b.acao(btn, fechar) : null;
      if (b.fecha !== false && !(r && r.then)) fechar();
    });
    rodape.appendChild(btn);
  });
  if (!(opc.botoes || []).length) rodape.hidden = true;
  document.body.appendChild(fundo);
  const primeiro = caixa.querySelector('input,select,textarea,button.btn');
  if (primeiro) try { primeiro.focus(); } catch (e) { /* ignora */ }
  return { fechar: fechar, corpo: corpo };
}

/** Confirmação; com { justificativa:true } exige texto. Resolve com texto/true ou null (cancelado). */
function confirmar(mensagem, opc) {
  opc = opc || {};
  return new Promise(function (resolve) {
    const campo = opc.justificativa ? h('textarea', { 'aria-label': 'Justificativa', placeholder: opc.placeholder || 'Justificativa (mínimo ' + (opc.minimo || 5) + ' caracteres)' }) : null;
    let resolvido = false;
    const fim = function (v) { if (!resolvido) { resolvido = true; resolve(v); } };
    modal({
      titulo: opc.titulo || 'Confirmação', estreito: true, corpo: [h('p', null, mensagem), campo], aoFechar: function () { fim(null); },
      botoes: [
        { texto: 'Cancelar', fecha: true },
        { texto: opc.confirmarTexto || 'Confirmar', classe: opc.perigo ? 'perigo' : 'primario', acao: function (btn, fechar) {
          if (campo && campo.value.trim().length < (opc.minimo || 5)) { toast('Informe a justificativa (mínimo ' + (opc.minimo || 5) + ' caracteres).', 'erro'); return { then: true }; }
          fim(campo ? campo.value.trim() : true); fechar(); return { then: true };
        }, fecha: false }
      ]
    });
  });
}

function abas(itens, inicial, aoTrocar) {
  const barra = h('div', { class: 'abas', role: 'tablist' });
  const area = h('div');
  const botoes = {};
  function ir(id) {
    Object.keys(botoes).forEach(function (k) { botoes[k].classList.toggle('ativo', k === id); botoes[k].setAttribute('aria-selected', k === id ? 'true' : 'false'); });
    const item = itens.filter(function (i) { return i.id === id; })[0];
    Array.prototype.slice.call(document.querySelectorAll('.carga-pagina')).forEach(function (x) { if (x.parentNode) x.parentNode.removeChild(x); });
    montar(area, cargaPagina('Carregando…')); // círculo no centro da tela ao clicar na aba
    Promise.resolve(item.render()).then(function (c) {
      montar(area, c);
      // os dados da aba ainda estão sendo buscados: mantém o círculo no centro até terminar
      if (App.ocupado > 0 && !document.querySelector('.carga-pagina')) area.appendChild(cargaPagina('Carregando…'));
    }).catch(function (e) { montar(area, h('div', { class: 'aviso verm' }, e.message)); });
    if (aoTrocar) aoTrocar(id);
  }
  itens.forEach(function (i) { botoes[i.id] = h('button', { type: 'button', role: 'tab', onclick: function () { ir(i.id); } }, i.rotulo); barra.appendChild(botoes[i.id]); });
  setTimeout(function () { ir(inicial || itens[0].id); }, 0);
  return h('div', null, barra, area);
}

function paginacao(pg, aoMudar) {
  if (!pg) return h('div');
  const mais = pg.page < pg.totalPages;
  const mostrados = Math.min(pg.total, pg.page * TAMANHO_ROLAGEM);
  const sentinela = h('div', { class: 'sentinela', 'aria-hidden': 'true' });
  const rodape = h('div', { class: 'pag', role: 'status' }, h('span', null, Fmt.numero(mostrados) + ' de ' + Fmt.numero(pg.total) + ' registro(s)' + (mais ? ' — role para carregar mais' : '')));
  if (mais && typeof IntersectionObserver !== 'undefined') {
    let usado = false;
    const io = new IntersectionObserver(function (es) {
      if (usado || !es.some(function (e) { return e.isIntersecting; })) return;
      usado = true; io.disconnect(); aoMudar(pg.page + 1);
    }, { rootMargin: '200px' });
    setTimeout(function () { if (sentinela.isConnected) io.observe(sentinela); else io.disconnect(); }, 0);
  } else if (mais) { rodape.appendChild(h('button', { class: 'btn mini', type: 'button', onclick: function () { aoMudar(pg.page + 1); } }, 'Carregar mais')); }
  const bloco = h('div', null, sentinela);
  // o total fica acima da tabela, à direita
  setTimeout(function () { const pai = bloco.parentNode; if (pai) pai.insertBefore(rodape, pai.firstChild); else bloco.appendChild(rodape); }, 0);
  return bloco;
}

/** colunas: [{ k, r, t (tipo p/ formatar), fmt(valor, linha) → nó/string, num }]; acoes(linha) → botões. */
/** Coluna "Ações": botão ⋮ que abre um menu flutuante com as ações da linha (fora do overflow da tabela). */
let menuAcoesAberto = null;
function fecharMenuAcoes() {
  if (menuAcoesAberto) { const m = menuAcoesAberto; menuAcoesAberto = null; m.caixa.remove(); m.botao.setAttribute('aria-expanded', 'false'); }
}
document.addEventListener('click', function (ev) { if (menuAcoesAberto && !menuAcoesAberto.caixa.contains(ev.target) && ev.target !== menuAcoesAberto.botao) fecharMenuAcoes(); });
document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') fecharMenuAcoes(); });
window.addEventListener('resize', fecharMenuAcoes);
window.addEventListener('scroll', function (ev) { if (menuAcoesAberto && Date.now() - menuAcoesAberto.t < 300) return; /* rolagem de ajuste logo ao abrir não fecha */ if (ev.target && ev.target.closest && ev.target.closest('.lateral')) return; fecharMenuAcoes(); }, true); // a rolagem do menu lateral não fecha o menu ⋮
function menuAcoes(conteudo) {
  const itens = [].concat(conteudo === undefined ? [] : conteudo).reduce(function (a, x) { return a.concat(x); }, []).filter(function (x) { return x !== null && x !== undefined && x !== false; });
  if (!itens.length) return null;
  const botao = h('button', { type: 'button', class: 'btn-acoes', title: 'Ações', 'aria-label': 'Ações da linha', 'aria-haspopup': 'true', 'aria-expanded': 'false' });
  botao.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><circle cx="12" cy="5" r="2.1" fill="currentColor"/><circle cx="12" cy="12" r="2.1" fill="currentColor"/><circle cx="12" cy="19" r="2.1" fill="currentColor"/></svg>';
  botao.addEventListener('click', function (ev) {
    ev.stopPropagation();
    if (menuAcoesAberto && menuAcoesAberto.botao === botao) return fecharMenuAcoes();
    fecharMenuAcoes();
    const caixa = h('div', { class: 'menu-acoes', role: 'menu' }, itens);
    caixa.addEventListener('click', function () { setTimeout(fecharMenuAcoes, 0); });
    document.body.appendChild(caixa);
    const r = botao.getBoundingClientRect(), mh = caixa.offsetHeight, mw = caixa.offsetWidth;
    caixa.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, r.right - mw)) + 'px';
    caixa.style.top = (r.bottom + mh + 8 > window.innerHeight ? Math.max(8, r.top - mh - 4) : r.bottom + 4) + 'px';
    botao.setAttribute('aria-expanded', 'true');
    menuAcoesAberto = { caixa: caixa, botao: botao, t: Date.now() };
  });
  return botao;
}

/** Campo de busca com lupa e botão X (limpa o texto e refaz a busca). Recebe o <input> e devolve o contêiner. */
function campoBusca(input) {
  input.classList.add('busca-input');
  const x = h('button', { class: 'busca-x', type: 'button', 'aria-label': 'Limpar busca', title: 'Limpar', hidden: !input.value, onclick: function () {
    const tinha = input.value !== ''; input.value = ''; x.hidden = true; input.focus();
    if (tinha) input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  } }, '×');
  let espera = null;
  input.addEventListener('input', function () { // filtra enquanto digita (pequena espera para não consultar a cada letra)
    x.hidden = !input.value; clearTimeout(espera);
    espera = setTimeout(function () { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }, 350);
  });
  return h('div', { class: 'busca-wrap' }, svgIcone(['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.35-4.35'], 'busca-lupa', 16), input, x);
}

/** A coluna de situação/status vem sempre primeiro. */
function situacaoPrimeiro(colunas) {
  const ehSit = function (c) { return /^(STATUS|STATUS_EFETIVO|SITUACAO|STATUS_MOVIMENTACAO|STATUS_PRAZO|STATUS_PROCESSO)$/.test(c.k) || /^Situação/.test(c.r || ''); };
  const i = colunas.findIndex(ehSit);
  return i > 0 ? [colunas[i]].concat(colunas.slice(0, i), colunas.slice(i + 1)) : colunas;
}

/* ------------------------------ Impressão ------------------------------ */
const Imp = {
  /** Imprime um conteúdo (nó DOM) em folha própria; rel = true usa o estilo de relatório (fonte menor, tabela com bordas). */
  PAPEIS: { A4: 'A4', Letter: 'Letter', Legal: 'Legal' },
  folha: function (no, opc) {
    opc = opc || {};
    let est = document.getElementById('estilo-pagina');
    if (!est) { est = document.createElement('style'); est.id = 'estilo-pagina'; document.head.appendChild(est); }
    const m = function (x, d) { return (typeof x === 'number' ? x : d) + 'cm'; };
    est.textContent = '@page{size:' + (Imp.PAPEIS[opc.papel] ? opc.papel : 'A4') + ';margin:' + m(opc.sup, 1.8) + ' 0 ' + m(opc.inf, 1.8) + ' 0}';
    let f = document.getElementById('folha-impressao');
    if (!f) { f = h('div', { id: 'folha-impressao' }); document.body.appendChild(f); }
    f.className = opc.rel ? 'rel' : '';
    f.style.paddingLeft = opc.esq ? opc.esq + 'cm' : ''; f.style.paddingRight = opc.dir ? opc.dir + 'cm' : '';
    f.innerHTML = '';
    if (typeof no === 'string') f.innerHTML = no; else f.appendChild(no);
    document.body.classList.add('imprimindo');
    const limpar = function () { document.body.classList.remove('imprimindo'); window.removeEventListener('afterprint', limpar); };
    window.addEventListener('afterprint', limpar);
    try { window.print(); } finally { setTimeout(limpar, 1500); }
  },
  texto: function (c, l) {
    const v = l[c.k], x = c.fmt ? c.fmt(v, l) : Fmt.porTipo(c.t, v);
    return x instanceof Node ? x.textContent : (x === undefined || x === null ? '' : String(x));
  },
  /** Relatório em tabela com as colunas e linhas informadas. */
  /** Logotipo da empresa ativa (data URL), em cache; '' quando não há. */
  logotipo: function () {
    const id = App.todas ? '' : (App.estado && App.estado.idEmpresaAtiva);
    if (!id) return Promise.resolve('');
    if (Imp._logo && Imp._logo.id === id) return Promise.resolve(Imp._logo.src);
    return api('empresas.logotipo', { idEmpresa: id }).then(function (r) { Imp._logo = { id: id, src: r.logotipo || '' }; return Imp._logo.src; }).catch(function () { return ''; });
  },
  relatorio: function (titulo, colunas, linhas) {
    Imp.logotipo().then(function (src) { Imp.relatorioComLogo(titulo, colunas, linhas, src); });
  },
  relatorioComLogo: function (titulo, colunas, linhas, logo) {
    colunas = situacaoPrimeiro(colunas);
    const emp = (App.estado && App.estado.empresas || []).filter(function (e) { return e.ID_EMPRESA === App.estado.idEmpresaAtiva; })[0];
    const quem = App.todas ? 'Todas as empresas' : (emp ? (emp.NOME_FANTASIA || emp.RAZAO_SOCIAL) : '');
    const no = h('div', null, logo ? h('img', { class: 'rel-logo', src: logo, alt: '' }) : null, h('h1', null, titulo), h('p', { class: 'rel-sub' }, [quem, 'Emitido em ' + Fmt.dataHora(new Date().toISOString()), (App.estado && App.estado.usuario && App.estado.usuario.email) || '', Fmt.numero(linhas.length) + ' registro(s)'].filter(Boolean).join(' — ')),
      h('table', null, h('thead', null, h('tr', null, colunas.map(function (c) { return h('th', null, c.r); }))),
        h('tbody', null, linhas.map(function (l) { return h('tr', null, colunas.map(function (c) { return h('td', null, Imp.texto(c, l)); })); }))));
    const img = no.querySelector('img');
    if (img && !img.complete) { let feito = false; const ir = function () { if (!feito) { feito = true; Imp.folha(no, { rel: true }); } }; img.onload = ir; img.onerror = ir; setTimeout(ir, 1500); return; }
    Imp.folha(no, { rel: true });
  },
  /** Botão com ícone de impressora. buscar() devolve uma promessa de { colunas, linhas } com TODOS os registros da tela. */
  botao: function (titulo, buscar) {
    const b = h('button', { class: 'btn btn-icone', type: 'button', title: 'Imprimir', 'aria-label': 'Imprimir', onclick: function () {
      b.disabled = true;
      Promise.resolve(buscar()).then(function (r) { Imp.relatorio(titulo, r.colunas, r.linhas); }).catch(erro).then(function () { b.disabled = false; });
    } }, svgIcone(['M6 9V2h12v7', 'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2', 'M6 14h12v8H6z'], 'ico-btn', 20));
    return b;
  }
};

function tabela(colunas, linhas, acoes, vazio, ord) {
  colunas = situacaoPrimeiro(colunas);
  // sem ordenação no servidor: ordena aqui mesmo, entre as linhas já carregadas
  if (!ord && linhas && linhas.length > 1) {
    const wrap = h('div'); const est = { campo: '', dir: 'ASC' };
    const chaveLocal = function (c, l) {
      let v = l[c.k];
      if (c.fmt) { const x = c.fmt(v, l); v = x instanceof Node ? x.textContent : x; }
      return v === undefined || v === null ? '' : v;
    };
    const desenhar = function () {
      let ls = linhas;
      if (est.campo) {
        const c = colunas.filter(function (x) { return x.k === est.campo; })[0];
        const num = c && (c.t === 'moeda' || c.t === 'numero' || c.num);
        ls = linhas.slice().sort(function (a, b) {
          const va = chaveLocal(c, a), vb = chaveLocal(c, b);
          const r = num ? (Number(va) || 0) - (Number(vb) || 0) : String(va).localeCompare(String(vb), 'pt-BR', { sensitivity: 'base', numeric: true });
          return est.dir === 'DESC' ? -r : r;
        });
      }
      montar(wrap, tabela(colunas, ls, acoes, vazio, { campo: est.campo, dir: est.dir, aoOrdenar: function (k, d) { est.campo = k; est.dir = d; desenhar(); } }));
    };
    desenhar();
    return wrap;
  }
  if (!linhas || !linhas.length) return h('div', { class: 'tabela-wrap' }, h('div', { class: 'vazio' }, vazio || 'Nenhum registro encontrado.'));
  // cards do celular: sem layout próprio, a situação vira selo no topo e a 1ª coluna de texto vira o título
  const semCls = !colunas.some(function (c) { return c.cls; });
  const ehSt = function (c) { return /^(STATUS|STATUS_EFETIVO|SITUACAO|SITUACAO_PROCESSO)$/.test(c.k); };
  let iTit = -1;
  if (semCls) colunas.forEach(function (c, i) { if (iTit < 0 && !ehSt(c) && !c.num && c.k !== 'EMPRESA' && ['moeda', 'numero', 'data'].indexOf(c.t) < 0) iTit = i; });
  colunas = colunas.map(function (c, i) { return semCls && (ehSt(c) || i === iTit) ? Object.assign({}, c, { cls: ehSt(c) ? 'c-st' : 'c-tit' }) : c; });
  const cab = h('tr', null, colunas.map(function (c) {
    if (!ord || !ord.aoOrdenar || c.ord === false) return h('th', { scope: 'col', class: c.cls || null, style: c.w ? { width: c.w } : null }, c.r);
    const ativa = ord.campo === c.k;
    const alterna = function () { ord.aoOrdenar(c.k, ativa && ord.dir === 'ASC' ? 'DESC' : 'ASC'); };
    return h('th', { scope: 'col', style: c.w ? { width: c.w } : null, class: 'ord' + (ativa ? ' ord-ativa' : '') + (c.cls ? ' ' + c.cls : ''), tabindex: '0', role: 'button', title: 'Ordenar por ' + c.r, 'aria-sort': ativa ? (ord.dir === 'ASC' ? 'ascending' : 'descending') : 'none',
      onclick: alterna, onkeydown: function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); alterna(); } } },
      c.r, h('span', { class: 'seta', 'aria-hidden': 'true' }, ativa ? (ord.dir === 'ASC' ? ' ▲' : ' ▼') : ' ↕'));
  }), acoes ? h('th', null, 'Ações') : null);
  const corpo = linhas.map(function (l) {
    return h('tr', null, colunas.map(function (c) {
      const v = l[c.k];
      const conteudo = c.fmt ? c.fmt(v, l) : Fmt.porTipo(c.t, v);
      return h('td', { class: ((c.num || c.t === 'moeda' || c.t === 'numero') ? 'num ' : '') + (c.cls || ''), 'data-rotulo': c.rm || c.r }, conteudo);
    }), acoes ? h('td', { class: 'acoes', 'data-rotulo': '' }, menuAcoes(acoes(l))) : null);
  });
  return h('div', { class: 'tabela-wrap' }, h('table', null, h('thead', null, cab), h('tbody', null, corpo)));
}

/** Gráfico de barras horizontais (HTML/CSS). itens: [{rotulo, valor}] */
function graficoBarras(titulo, itens, formatar) {
  const max = Math.max.apply(null, [1].concat((itens || []).map(function (i) { return Number(i.valor) || 0; })));
  const f = formatar || Fmt.numero;
  return h('div', { class: 'cartao graf' }, h('h3', null, titulo),
    (itens && itens.length) ? itens.slice(0, 12).map(function (i) {
      return h('div', { class: 'barra-linha' }, h('span', { class: 'rot', title: i.rotulo }, i.rotulo), h('span', { class: 'trilho' }, h('span', { class: 'preench', style: { width: Math.max(2, (Number(i.valor) / max) * 100) + '%', display: 'block' } })), h('span', { class: 'val' }, f(i.valor)));
    }) : h('p', { class: 'vazio' }, 'Sem dados.'));
}
/** Gráfico de colunas em SVG para séries temporais. */
function graficoColunas(titulo, itens, formatar) {
  const NS = 'http://www.w3.org/2000/svg';
  const dados = (itens || []).slice(-18);
  const wrap = h('div', { class: 'cartao graf' }, h('h3', null, titulo));
  if (!dados.length) { wrap.appendChild(h('p', { class: 'vazio' }, 'Sem dados.')); return wrap; }
  const W = 520, H = 190, base = 150, max = Math.max.apply(null, [1].concat(dados.map(function (d) { return Number(d.valor) || 0; })));
  const larg = W / dados.length;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('class', 'col-svg'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', titulo); svg.style.width = '100%';
  dados.forEach(function (d, i) {
    const alt = Math.max(2, (Number(d.valor) / max) * (base - 14));
    const r = document.createElementNS(NS, 'rect');
    r.setAttribute('x', i * larg + larg * 0.15); r.setAttribute('y', base - alt); r.setAttribute('width', larg * 0.7); r.setAttribute('height', alt); r.setAttribute('rx', 2); r.setAttribute('fill', '#2d5a94');
    const t = document.createElementNS(NS, 'title'); t.textContent = d.rotulo + ': ' + (formatar || Fmt.numero)(d.valor); r.appendChild(t); svg.appendChild(r);
    const tx = document.createElementNS(NS, 'text'); tx.setAttribute('x', i * larg + larg / 2); tx.setAttribute('y', base + 14); tx.setAttribute('text-anchor', 'middle');
    tx.textContent = dados.length > 10 ? d.rotulo.substring(5) : d.rotulo; svg.appendChild(tx);
  });
  wrap.appendChild(svg);
  return wrap;
}

/* ------------------------------ download ----------------------------------- */
function baixarBase64(nome, mime, base64) {
  const bin = atob(base64), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: mime || 'application/octet-stream' }));
  const a = h('a', { href: url, download: nome });
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
}
/** Barra de progresso: definir(percentual, texto) ou indeterminada(texto) quando não há como medir. */
function barraProgresso() {
  const preench = h('div', { class: 'prog-preench' }), texto = h('div', { class: 'prog-texto' }, ''), el = h('div', { class: 'prog', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' }, h('div', { class: 'prog-trilho' }, preench), texto);
  el.style.display = 'none';
  return {
    el: el,
    definir: function (pct, t) { el.style.display = ''; el.classList.remove('indet'); const v = Math.max(0, Math.min(100, Math.round(pct))); preench.style.width = v + '%'; el.setAttribute('aria-valuenow', String(v)); texto.textContent = (t ? t + ' ' : '') + v + '%'; },
    indeterminada: function (t) { el.style.display = ''; el.classList.add('indet'); preench.style.width = '40%'; el.removeAttribute('aria-valuenow'); texto.textContent = t || ''; }
  };
}
function blobDeBase64(base64, mime) {
  const bin = atob(base64), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime || 'application/octet-stream' });
}
function lerArquivoBase64(arquivo, aoProgredir) {
  return new Promise(function (resolve, reject) {
    const r = new FileReader();
    if (aoProgredir) r.onprogress = function (ev) { if (ev.lengthComputable) aoProgredir(ev.loaded, ev.total); };
    r.onload = function () { resolve(String(r.result).split(',')[1] || ''); };
    r.onerror = function () { reject(new Error('Não foi possível ler o arquivo.')); };
    r.readAsDataURL(arquivo);
  });
}
function podeX(chave) { return !!(App.estado && App.estado.permissoes && App.estado.permissoes[chave]); }

