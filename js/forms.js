
/* ============================================================================
 * SISPROC — JSForms: campos, formulários e telas de cadastro dirigidos pelos
 * metadados (App.meta.entidades), iguais aos usados na validação do servidor.
 * ========================================================================== */
const Refs = {
  limpar: function () { App.refCache = {}; App.refOk = {}; App.refDados = {}; },
  dados: function (entidade) { return (App.refDados || {})[(App.estado ? App.estado.idEmpresaAtiva : '') + '|' + entidade]; },
  pronto: function (entidade) { return !!(App.refOk && App.refOk[(App.estado ? App.estado.idEmpresaAtiva : '') + '|' + entidade]); },
  carregar: function (entidade) {
    const chave = (App.estado ? App.estado.idEmpresaAtiva : '') + '|' + entidade;
    if (App.refCache[chave]) return App.refCache[chave];
    let p;
    if (entidade === 'PROCESSOS') {
      p = api('processo.listar', { filtros: {}, opcoes: { pageSize: 500, ordenarPor: 'DATA_ABERTURA' } }).then(function (r) {
        return r.data.map(function (x) { return { id: x.ID_PROCESSO, rotulo: (x.NUMERO_PROCESSO || x.ID_PROCESSO) + (x.RECLAMANTE ? ' — ' + x.RECLAMANTE : ''), ativo: !x.ENCERRADO }; });
      });
    } else {
      const e = App.meta.entidades[entidade];
      p = api('cadastro.listar', { entidade: entidade, filtros: {}, opcoes: { pageSize: 500 } }).then(function (r) {
        return r.data.map(function (x) {
          return { id: x[e.id], rotulo: x.NOME || x.CARGO || x.DEPARTAMENTO || x.TIPO_PROCESSO || x.DESCRICAO || x[e.id], ativo: String(x.STATUS || 'ATIVO').toUpperCase() === 'ATIVO' };
        });
      });
    }
    App.refCache[chave] = p;
    p.then(function (l) { App.refOk = App.refOk || {}; App.refOk[chave] = true; App.refDados = App.refDados || {}; App.refDados[chave] = l; }, function () { /* tratado por quem usa */ });
    p.catch(function () { delete App.refCache[chave]; });
    return p;
  },
  /** Pré-carrega, em segundo plano e uma de cada vez, as listas usadas pelos formulários (abrem sem espera). */
  aquecer: function () {
    if (!App.meta || !App.estado || !App.estado.idEmpresaAtiva) return;
    const chaveEmp = App.estado.idEmpresaAtiva;
    if (App._aquecida === chaveEmp) return; App._aquecida = chaveEmp;
    const alvo = ['PROCESSOS'];
    Object.keys(App.meta.entidades).forEach(function (k) { App.meta.entidades[k].campos.forEach(function (c) { if (c.t === 'ref' && c.ref && alvo.indexOf(c.ref) < 0) alvo.push(c.ref); }); });
    (function prox(i) {
      if (i >= alvo.length || !App.estado || App.estado.idEmpresaAtiva !== chaveEmp) return;
      App.silencioso = true; let pr; try { pr = Refs.carregar(alvo[i]); } finally { App.silencioso = false; }
      pr.then(function () { setTimeout(function () { prox(i + 1); }, 150); }, function () { prox(i + 1); });
    })(0);
  },
  rotulo: function (lista, id) { const x = (lista || []).filter(function (i) { return i.id === id; })[0]; return x ? x.rotulo : (id || ''); }
};

/* ---------------------------------------------------------------------------
 * Editor de texto formatado (modelos de petição e petição gerada).
 * Barra: fonte, negrito, itálico, sublinhado, alinhamento (inclui justificado) e CAIXA ALTA.
 * O conteúdo é HTML restrito: tudo que sai do editor passa por Editor.limpar() (lista de tags/estilos permitidos).
 * ------------------------------------------------------------------------- */
const Editor = {
  FONTES: ['Times New Roman', 'Arial', 'Calibri', 'Cambria', 'Georgia', 'Verdana', 'Tahoma', 'Courier New'],
  TAGS: { P: 1, DIV: 1, BR: 1, SPAN: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, UL: 1, OL: 1, LI: 1, H1: 1, H2: 1, H3: 1 },
  ehHtml: function (t) { return /<\/?(p|div|br|span|b|strong|i|em|u|ul|ol|li|h1|h2|h3)\b/i.test(String(t || '')); },
  /** Texto simples (modelos antigos / importados) → HTML de parágrafos. */
  deTexto: function (t) {
    t = String(t || '');
    if (Editor.ehHtml(t)) return Editor.limpar(t);
    return t.split(/\r?\n/).map(function (l) { return '<p>' + (l.trim() ? l.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : '<br>') + '</p>'; }).join('');
  },
  estiloSeguro: function (st) {
    const ok = [];
    String(st || '').split(';').forEach(function (d) {
      const i = d.indexOf(':'); if (i < 0) return;
      const k = d.slice(0, i).trim().toLowerCase(), v = d.slice(i + 1).trim();
      if (k === 'font-family' && Editor.FONTES.some(function (f) { return v.toLowerCase().indexOf(f.toLowerCase()) >= 0; })) {
        const f = Editor.FONTES.filter(function (x) { return v.toLowerCase().indexOf(x.toLowerCase()) >= 0; })[0]; ok.push("font-family:'" + f + "'");
      } else if (k === 'font-weight' && /^(bold|normal|[1-9]00)$/i.test(v)) ok.push('font-weight:' + v.toLowerCase());
      else if (k === 'font-style' && /^(italic|normal)$/i.test(v)) ok.push('font-style:' + v.toLowerCase());
      else if (k === 'text-decoration' && /^(underline|none|line-through)( solid)?$/i.test(v)) ok.push('text-decoration:' + v.toLowerCase().replace(' solid', ''));
      else if (k === 'text-align' && /^(left|right|center|justify|start|end)$/i.test(v)) ok.push('text-align:' + v.toLowerCase());
      else if (k === 'text-transform' && /^(uppercase|none)$/i.test(v)) ok.push('text-transform:' + v.toLowerCase());
      else if (k === 'font-size' && /^\d{1,2}(\.\d)?pt$/i.test(v) && parseFloat(v) >= 6 && parseFloat(v) <= 48) ok.push('font-size:' + v.toLowerCase());
    });
    return ok.join(';');
  },
  /** Sanitiza HTML usando um DOM inerte; devolve HTML só com tags e estilos permitidos. */
  limpar: function (html) {
    const doc = new DOMParser().parseFromString('<body>' + String(html || '') + '</body>', 'text/html');
    const saida = document.createElement('div');
    (function copiar(de, para) {
      Array.prototype.forEach.call(de.childNodes, function (n) {
        if (n.nodeType === 3) { para.appendChild(document.createTextNode(n.nodeValue)); return; }
        if (n.nodeType !== 1) return;
        const tag = n.tagName.toUpperCase();
        if (!Editor.TAGS[tag]) { copiar(n, para); return; } // tag não permitida: mantém só o texto interno
        const novo = document.createElement(tag.toLowerCase());
        const st = Editor.estiloSeguro(n.getAttribute('style')); if (st) novo.setAttribute('style', st);
        if (tag === 'SPAN' && n.getAttribute('data-campo') && /^[A-Z0-9_]+$/.test(n.getAttribute('data-campo'))) { novo.setAttribute('data-campo', n.getAttribute('data-campo')); novo.setAttribute('class', 'pend'); }
        if (tag !== 'BR') copiar(n, novo);
        para.appendChild(novo);
      });
    })(doc.body, saida);
    return saida.innerHTML;
  },
  /**
   * CAIXA ALTA como formatação (text-transform), não como troca de letras: assim vale também para os dados que
   * substituem os campos {{...}} ao gerar a petição e na impressão. Alterna: se tudo já está em caixa alta, remove.
   */
  caixaAlta: function (area) {
    const sel = window.getSelection();
    const dentro = sel && sel.rangeCount && !sel.isCollapsed && area.contains(sel.anchorNode) && area.contains(sel.focusNode);
    const r = document.createRange();
    if (dentro) { const o = sel.getRangeAt(0); r.setStart(o.startContainer, o.startOffset); r.setEnd(o.endContainer, o.endOffset); } else r.selectNodeContents(area);
    // separa os nós de texto nas pontas da seleção
    if (r.endContainer.nodeType === 3 && r.endOffset < r.endContainer.nodeValue.length && r.endOffset > 0) r.endContainer.splitText(r.endOffset);
    if (r.startContainer.nodeType === 3 && r.startOffset > 0 && r.startOffset < r.startContainer.nodeValue.length) { const novo = r.startContainer.splitText(r.startOffset); r.setStart(novo, 0); }
    const w = document.createTreeWalker(area, NodeFilter.SHOW_TEXT), nos = [];
    while (w.nextNode()) { const n = w.currentNode; if (n.nodeValue.trim() !== '' && r.intersectsNode(n) && !(n === r.endContainer && r.endOffset === 0)) nos.push(n); }
    if (!nos.length) return;
    const maiusc = function (n) { let e = n.parentNode; while (e && e !== area) { if (e.style && /uppercase/.test(e.style.textTransform)) return e; e = e.parentNode; } return null; };
    if (nos.every(maiusc)) {
      nos.forEach(function (n) {
        const e = maiusc(n); if (!e) return;
        e.style.textTransform = '';
        if (!e.getAttribute('style') && e.tagName === 'SPAN' && !e.getAttribute('data-campo')) { while (e.firstChild) e.parentNode.insertBefore(e.firstChild, e); e.remove(); }
        else if (!e.getAttribute('style')) e.removeAttribute('style');
      });
    } else {
      nos.forEach(function (n) {
        if (maiusc(n)) return;
        const sp = document.createElement('span'); sp.style.textTransform = 'uppercase';
        n.parentNode.insertBefore(sp, n); sp.appendChild(n);
      });
    }
    area.dispatchEvent(new Event('input', { bubbles: true }));
  },
  /** Tamanho da fonte (pt) no texto selecionado ou em todo o texto: envolve os nós de texto em span com font-size. */
  tamanho: function (area, pt) {
    const sel = window.getSelection();
    const dentro = sel && sel.rangeCount && !sel.isCollapsed && area.contains(sel.anchorNode) && area.contains(sel.focusNode);
    const r = document.createRange();
    if (dentro) { const o = sel.getRangeAt(0); r.setStart(o.startContainer, o.startOffset); r.setEnd(o.endContainer, o.endOffset); } else r.selectNodeContents(area);
    if (r.endContainer.nodeType === 3 && r.endOffset < r.endContainer.nodeValue.length && r.endOffset > 0) r.endContainer.splitText(r.endOffset);
    if (r.startContainer.nodeType === 3 && r.startOffset > 0 && r.startOffset < r.startContainer.nodeValue.length) { const novo = r.startContainer.splitText(r.startOffset); r.setStart(novo, 0); }
    const w = document.createTreeWalker(area, NodeFilter.SHOW_TEXT), nos = [];
    while (w.nextNode()) { const n = w.currentNode; if (n.nodeValue.trim() !== '' && r.intersectsNode(n) && !(n === r.endContainer && r.endOffset === 0)) nos.push(n); }
    nos.forEach(function (n) {
      const p = n.parentNode;
      if (p !== area && p.tagName === 'SPAN' && p.childNodes.length === 1 && !p.getAttribute('data-campo')) { p.style.fontSize = pt + 'pt'; return; }
      const sp = document.createElement('span'); sp.style.fontSize = pt + 'pt';
      p.insertBefore(sp, n); sp.appendChild(n);
    });
    area.dispatchEvent(new Event('input', { bubbles: true }));
  },
  /** Cria o editor: { el (barra + área), area, get(), set(html) }. */
  criar: function (opc) {
    opc = opc || {};
    const area = h('div', { class: 'editor-area', contenteditable: opc.desabilitado ? 'false' : 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': opc.rotulo || 'Texto', spellcheck: 'true' });
    area.innerHTML = Editor.deTexto(opc.html || '');
    const cmd = function (c, v) { area.focus(); try { document.execCommand('styleWithCSS', false, true); } catch (e) { /* ignora */ } document.execCommand(c, false, v || null); area.dispatchEvent(new Event('input', { bubbles: true })); };
    const bt = function (rot, titulo, fn, cls) { return h('button', { type: 'button', class: 'ed-bt' + (cls ? ' ' + cls : ''), title: titulo, 'aria-label': titulo, onmousedown: function (ev) { ev.preventDefault(); }, onclick: fn }, rot); };
    const fonte = h('select', { class: 'ed-fonte', title: 'Fonte', 'aria-label': 'Fonte', onchange: function () { if (fonte.value) cmd('fontName', fonte.value); mostrarEstado(); } },
      h('option', { value: '' }, 'Fonte'), Editor.FONTES.map(function (f) { return h('option', { value: f, style: 'font-family:' + f }, f); }));
    const tam = h('select', { class: 'ed-tam', title: 'Tamanho da fonte', 'aria-label': 'Tamanho da fonte', onchange: function () { if (tam.value) Editor.tamanho(area, tam.value); mostrarEstado(); } },
      h('option', { value: '' }, 'Tam.'), [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36].map(function (n) { return h('option', { value: String(n) }, n + ' pt'); }));
    const barra = h('div', { class: 'editor-barra', role: 'toolbar', 'aria-label': 'Formatação' },
      fonte, tam,
      bt('N', 'Negrito', function () { cmd('bold'); }, 'ed-n'), bt('I', 'Itálico', function () { cmd('italic'); }, 'ed-i'), bt('S', 'Sublinhado', function () { cmd('underline'); }, 'ed-s'),
      bt('☰', 'Alinhar à esquerda', function () { cmd('justifyLeft'); }, 'ed-esq'), bt('≡', 'Centralizar', function () { cmd('justifyCenter'); }), bt('☷', 'Alinhar à direita', function () { cmd('justifyRight'); }, 'ed-dir'),
      bt('Justificar', 'Justificado', function () { cmd('justifyFull'); }, 'ed-just'), bt('AA', 'Caixa alta (texto selecionado ou todo o texto)', function () { Editor.caixaAlta(area); }, 'ed-caixa'));
    if (opc.desabilitado) barra.hidden = true;
    /** Mostra na barra a fonte e o tamanho do ponto onde está o cursor / a seleção. */
    function mostrarEstado() {
      const sel = window.getSelection();
      let no = sel && sel.rangeCount && area.contains(sel.anchorNode) ? sel.anchorNode : area;
      if (no.nodeType === 3) no = no.parentNode;
      const cs = window.getComputedStyle(no);
      const fam = String(cs.fontFamily || '').split(',')[0].replace(/["']/g, '').trim().toLowerCase();
      const f = Editor.FONTES.filter(function (x) { return x.toLowerCase() === fam; })[0];
      fonte.value = f || '';
      const pt = Math.round(parseFloat(cs.fontSize) * 0.75 * 2) / 2;
      if (isFinite(pt) && pt > 0) {
        const v = String(pt);
        if (!Array.prototype.some.call(tam.options, function (o) { return o.value === v; })) {
          const op = h('option', { value: v }, v.replace('.', ',') + ' pt'); let ins = null;
          Array.prototype.forEach.call(tam.options, function (o) { if (o.value && !ins && parseFloat(o.value) > pt) ins = o; });
          tam.insertBefore(op, ins);
        }
        tam.value = v;
      } else tam.value = '';
    }
    document.addEventListener('selectionchange', function () { if (area.isConnected && area.contains(window.getSelection().anchorNode)) mostrarEstado(); });
    ['keyup', 'mouseup', 'focus', 'input'].forEach(function (ev) { area.addEventListener(ev, mostrarEstado); });
    setTimeout(mostrarEstado, 0);
    area.addEventListener('paste', function (ev) { // cola sempre como texto simples (sem HTML externo)
      ev.preventDefault();
      const t = (ev.clipboardData || window.clipboardData).getData('text/plain');
      document.execCommand('insertText', false, t);
    });
    const el = h('div', { class: 'editor' }, barra, area);
    return {
      el: el, area: area,
      get: function () { const t = area.textContent.trim(); return t ? Editor.limpar(area.innerHTML) : ''; },
      set: function (html) { area.innerHTML = Editor.deTexto(html || ''); }
    };
  }
};

/** Cria um controle de formulário. Retorna { el, get, set, ctl }. */
function criarCampo(c, valor, ctx) {
  ctx = ctx || {};
  const id = 'f_' + c.n + '_' + Math.random().toString(36).slice(2, 7);
  let ctl;
  const mascara = Mascaras[c.t];
  const inicial = valor === undefined || valor === null ? (c.def !== undefined && !ctx.edicao ? c.def : '') : valor;
  if (c.editor) {
    const ed = Editor.criar({ html: inicial, desabilitado: ctx.desabilitado, rotulo: c.r });
    const elEd = h('div', { class: 'campo larga' }, h('label', { class: c.obrig ? 'req' : '' }, c.r), ed.el, c.dica ? h('div', { class: 'dica' }, c.dica) : null);
    ed.area.id = id;
    return { el: elEd, get: ed.get, set: ed.set, ctl: ed.area, def: c };
  }
  if (c.t === 'textolongo') {
    ctl = h('textarea', { id: id, maxlength: 5000 }); ctl.value = inicial;
  } else if (c.t === 'uf') {
    ctl = h('select', { id: id }, h('option', { value: '' }, '—'), (App.meta.ufs || []).map(function (u) { return h('option', { value: u }, u); })); ctl.value = inicial || '';
  } else if (c.t === 'lista') {
    const semVazio = c.obrig || (c.opcoes || []).indexOf('') >= 0;
    ctl = h('select', { id: id }, semVazio ? null : h('option', { value: '' }, '—'), (c.opcoesRot ? c.opcoesRot.map(function (o) { return h('option', { value: o[0] }, o[1]); }) : (c.opcoes || []).map(function (o) { return h('option', { value: o }, o === '' ? '—' : String(o).replace(/_/g, ' ')); })));
    ctl.value = inicial || '';
  } else if (c.t === 'ref') {
    ctl = h('select', { id: id }, h('option', { value: '' }, 'Carregando…'));
    ctl.dataset.valor = inicial || '';
    Refs.carregar(c.ref).then(function (lista) {
      montar(ctl, [h('option', { value: '' }, '— selecione —')].concat(lista.filter(function (i) { return i.ativo || i.id === ctl.dataset.valor; }).map(function (i) { return h('option', { value: i.id }, i.rotulo); })));
      ctl.value = ctl.dataset.valor;
    }).catch(function () { montar(ctl, h('option', { value: '' }, 'Falha ao carregar')); });
  } else if (c.t === 'data') { ctl = h('input', { id: id, type: 'date' }); ctl.value = String(inicial || '').substring(0, 10);
  } else if (c.t === 'hora') { ctl = h('input', { id: id, type: 'time' }); ctl.value = inicial || '';
  } else if (c.t === 'moeda' || c.t === 'numero' || c.t === 'percentual') {
    ctl = h('input', { id: id, type: 'number', step: c.t === 'numero' && c.inteiro ? '1' : '0.01', inputmode: 'decimal' }); ctl.value = inicial === '' ? '' : String(inicial);
  } else {
    ctl = h('input', { id: id, type: 'text', maxlength: c.max || 200, autocomplete: 'off' });
    ctl.value = mascara ? mascara(String(inicial || '')) : String(inicial || '');
    if (mascara) ctl.addEventListener('input', function () { ctl.value = mascara(ctl.value); });
  }
  if (ctx.desabilitado) ctl.disabled = true;
  const get = function () { return String(ctl.value).trim(); };
  const set = function (v) { ctl.value = v; if (ctl.dataset && ctl.dataset.valor !== undefined) ctl.dataset.valor = v; };
  const el = h('div', { class: 'campo' + (c.t === 'textolongo' ? ' larga' : '') },
    h('label', { for: id, class: c.obrig ? 'req' : '' }, c.r), ctl, c.dica ? h('div', { class: 'dica' }, c.dica) : null);
  return { el: el, get: get, set: set, ctl: ctl, def: c };
}

/** Constrói um formulário agrupado. Campos somente-servidor (ro) são omitidos. */
function formulario(campos, valores, ctx) {
  valores = valores || {};
  ctx = ctx || {};
  const grupos = {}, ordem = [], ctrls = {};
  campos.forEach(function (c) {
    if (c.ro || c.sis) return;
    const g = c.g || 'Dados';
    if (!grupos[g]) { grupos[g] = []; ordem.push(g); }
    const ctl = criarCampo(c, valores[c.n], ctx);
    ctrls[c.n] = ctl; grupos[g].push(ctl.el);
  });
  if (ctrls.CEP) {
    ctrls.CEP.ctl.addEventListener('blur', function () {
      const d = ctrls.CEP.get().replace(/\D/g, '');
      if (d.length !== 8) return;
      api('cep.consultar', { cep: d }).then(function (e) {
        [['LOGRADOURO', 'logradouro'], ['BAIRRO', 'bairro'], ['CIDADE', 'cidade'], ['UF', 'uf']].forEach(function (p) {
          if (ctrls[p[0]] && e[p[1]]) ctrls[p[0]].set(e[p[1]]);
        });
        toast('Endereço preenchido pelo CEP.', 'ok');
      }).catch(function (er) { toast(er.message, 'erro'); });
    });
  }
  const el = h('div', null, ordem.map(function (g) { return h('fieldset', null, ordem.length > 1 ? h('legend', null, g) : null, h('div', { class: 'grade-form' }, grupos[g])); }));
  return {
    el: el, ctrls: ctrls,
    valores: function () { const o = {}; Object.keys(ctrls).forEach(function (k) { o[k] = ctrls[k].get(); }); return o; },
    validar: function () {
      for (let i = 0; i < campos.length; i++) {
        const c = campos[i];
        if (c.obrig && ctrls[c.n] && !ctrls[c.n].get()) { ctrls[c.n].ctl.focus(); return 'Preencha o campo obrigatório: ' + c.r + '.'; }
      }
      return '';
    }
  };
}

/** Abre modal com formulário; onSalvar(valores) deve retornar Promise. */
function modalFormulario(titulo, campos, valores, onSalvar, ctx) {
  // formulários com listas vinculadas: mostra o círculo girando (3 pontinhos) enquanto as informações carregam
  const pend = []; (campos || []).forEach(function (c) { if (c.t === 'ref' && c.ref && !Refs.pronto(c.ref) && pend.indexOf(c.ref) < 0) pend.push(c.ref); });
  if (pend.length && App.meta) {
    const fim = Adm.carregando('Carregando…');
    const abrir = function () { fim(); abrirModalFormulario(titulo, campos, valores, onSalvar, ctx); };
    Promise.all(pend.map(function (r) { return Refs.carregar(r); })).then(abrir, abrir);
    return;
  }
  abrirModalFormulario(titulo, campos, valores, onSalvar, ctx);
}
function abrirModalFormulario(titulo, campos, valores, onSalvar, ctx) {
  const f = formulario(campos, valores, ctx);
  if (ctx && ctx.aposCampos) f.el.appendChild(ctx.aposCampos);
  modal({
    largo: !!(ctx && ctx.largo),
    titulo: titulo, corpo: f.el, subtitulo: (ctx && ctx.edicao) || /^Editar/.test(titulo) ? 'Altere os dados necessários e clique em Salvar.' : 'Preencha os campos e clique em Salvar. Campos com * são obrigatórios.',
    botoes: [{ texto: 'Cancelar' }, { texto: 'Salvar', classe: 'primario', fecha: false, acao: function (btn, fechar) {
      const msg = f.validar(); if (msg) { toast(msg, 'erro'); return { then: true }; }
      btn.disabled = true;
      onSalvar(f.valores()).then(function () { fechar(); }).catch(function (e) { btn.disabled = false; erro(e); });
      return { then: true };
    } }]
  });
}

/* ============================================================================
 * Telas de cadastro genéricas
 * ========================================================================== */
const ROTULOS_EXTRA = { NUMERO_PROCESSO: 'Processo', STATUS_PROXIMIDADE: 'Proximidade', ALERTA_PRAZO: 'Alerta', STATUS_EFETIVO: 'Situação', STATUS: 'Situação' };

const Cad = {
  def: function (e) { return App.meta.entidades[e]; },
  campo: function (e, k) { return Cad.def(e).campos.filter(function (c) { return c.n === k; })[0]; },

  colunas: function (entidade, refs) {
    const e = Cad.def(entidade);
    const lista = (App.todas && !e.global ? ['EMPRESA'] : []).concat(e.colunasLista);
    const extra = entidade === 'TIPOS_PROCESSOS' ? ['DATA_ALTERACAO'] : []; // só aparece no card do celular
    return lista.concat(extra).map(function (k) {
      const c = Cad.campo(entidade, k);
      const col = { k: k, r: k === 'EMPRESA' ? 'Empresa' : (c ? c.r : (ROTULOS_EXTRA[k] || k)), t: c ? c.t : '' };
      // classes dos cards do celular (Tipos de processo e Modelos de petição)
      if (entidade === 'TIPOS_PROCESSOS') {
        col.cls = { CODIGO: 'c-cod', TIPO_PROCESSO: 'c-tit', INSTANCIA: 'c-chip', CATEGORIA: 'c-chip', NATUREZA: 'c-chip', STATUS: 'c-st', DATA_ALTERACAO: 'c-atual so-cartao' }[k] || '';
        if (k === 'DATA_ALTERACAO') { col.r = 'Atualizado em'; col.ord = false; col.fmt = function (v) { return Fmt.data ? Fmt.data(v) : String(v || '').slice(0, 10); }; }
      } else if (entidade === 'PAGAMENTOS' || entidade === 'CUSTAS_PROCESSUAIS' || entidade === 'PENHORAS') {
        const mapa = { PAGAMENTOS: { DATA_VENCIMENTO: 'c-data', BENEFICIARIO: 'c-tit', DESCRICAO: 'c-desc', NUMERO_PARCELA: 'c-tipo', VALOR: 'c-valor', STATUS_EFETIVO: 'c-st', NUMERO_PROCESSO: 'c-tipo' },
          CUSTAS_PROCESSUAIS: { DATA: 'c-data', TIPO_CUSTA: 'c-tit', DESCRICAO: 'c-desc', VALOR: 'c-valor', NUMERO_PROCESSO: 'c-tipo' },
          PENHORAS: { DATA: 'c-data', TIPO_PENHORA: 'c-tit', INSTITUICAO: 'c-desc', VALOR_BLOQUEADO: 'c-valor', STATUS: 'c-st', NUMERO_PROCESSO: 'c-tipo' } }[entidade];
        col.cls = mapa[k] || 'c-outro';
        if (k === 'NUMERO_PARCELA') col.rm = 'Parcela';
        if (k === 'NUMERO_PROCESSO') col.rm = 'Processo';
      } else if (entidade === 'MODELOS_PETICAO') {
        col.cls = { TITULO: 'c-tit', ID_TIPO_PROCESSO: 'c-tipo', DESCRICAO: 'c-desc', STATUS: 'c-st' }[k] || '';
        if (k === 'ID_TIPO_PROCESSO') col.rm = 'Tipo';
      }
      if (k === 'ORDEM' && lista.indexOf('DESCRICAO') >= 0) col.w = '90px';
      if (k === 'DESCRICAO' && lista.indexOf('ORDEM') >= 0) col.w = '75%';
      if (k === 'STATUS' || k === 'STATUS_EFETIVO') col.fmt = function (v) { return v ? selo(v, corStatus(v)) : ''; };
      else if (k === 'STATUS_PROXIMIDADE' || k === 'ALERTA_PRAZO') col.fmt = function (v) { return ROTULOS_ALERTA[v] ? selo(ROTULOS_ALERTA[v], corStatus(v)) : ''; };
      else if (entidade === 'MODELOS_PETICAO' && k === 'ID_TIPO_PROCESSO') col.fmt = function (v) { const lst = Refs.pronto('TIPOS_PROCESSOS') ? Refs.dados('TIPOS_PROCESSOS') : null; const ach = lst ? lst.filter(function (i) { return i.id === v; })[0] : null; if (v && lst && !ach) return h('span', { class: 'dica' }, '(tipo não encontrado)'); const t = ach ? ach.rotulo : (v || ''); return v ? h('a', { href: '#/cadastro/TIPOS_PROCESSOS', title: 'Ver tipo de processo', onclick: function () { App.filtroInicial = { entidade: 'TIPOS_PROCESSOS', termo: String(t), voltar: '#/cadastro/MODELOS_PETICAO' }; } }, t) : ''; };
      else if (c && c.t === 'ref' && c.ref !== 'PROCESSOS') col.fmt = function (v) { return refs[c.ref] ? Refs.rotulo(refs[c.ref], v) : (v || ''); };
      else if (c && c.t === 'lista') col.fmt = function (v) { return String(v || '').replace(/_/g, ' '); };
      else if (k === 'NUMERO_PARCELA') col.fmt = function (v, l) { return v ? v + '/' + l.TOTAL_PARCELAS : ''; };
      return col;
    });
  },

  inativo: function (entidade, l) { return String(l.STATUS || '').toLowerCase() === String(Cad.def(entidade).statusInativo).toLowerCase(); },

  /** Lista de um cadastro. opc: { idProcesso, titulo, semTitulo, aoAlterar, extras, pageSize } */
  pagina: function (entidade, opc) {
    opc = opc || {};
    const e = Cad.def(entidade);
    const estado = { page: 1, termo: '', inativos: false, de: '', ate: '', processo: opc.idProcesso || '', ordem: '', dir: 'ASC' };
    if (e.ordem && !e.ordemNumerica && e.colunasLista.indexOf(e.ordem) >= 0) { estado.ordem = e.ordem; estado.dir = e.ordemDesc ? 'DESC' : 'ASC'; }
    const cacheLista = Cad._cacheLista || (Cad._cacheLista = {});
    const area = h('div');
    const tab = h('div');
    const busca = h('input', { type: 'text', placeholder: 'Buscar…', 'aria-label': 'Buscar', onkeydown: function (ev) { if (ev.key === 'Enter') { estado.termo = busca.value; estado.page = 1; carregar(); } } });
    // filtros por coluna (lista de opções vinda do próprio cadastro) — filtram assim que a opção é escolhida
    const inicial = (App.filtroInicial && App.filtroInicial.entidade === entidade) ? App.filtroInicial : null; App.filtroInicial = null;
    const colFiltros = {};
    const selCols = (e.filtrosLista || []).map(function (k) {
      const c = Cad.campo(entidade, k); if (!c) return null;
      const sel = h('select', { 'aria-label': c.r, onchange: function () { colFiltros[k] = sel.value; estado.page = 1; carregar(); } }, h('option', { value: '' }, 'Todos'));
      if (k === 'STATUS') { sel.appendChild(h('option', { value: 'ATIVO' }, 'Ativo')); sel.appendChild(h('option', { value: Cad.def(entidade).statusInativo || 'INATIVO' }, 'Inativo')); }
      else if (c.t === 'ref') Refs.carregar(c.ref).then(function (l) { l.forEach(function (i) { sel.appendChild(h('option', { value: i.id }, i.rotulo)); }); if (inicial && inicial.filtros && inicial.filtros[k]) { sel.value = inicial.filtros[k]; } });
      else if (c.t === 'lista' && c.opcoes) c.opcoes.forEach(function (o) { if (o) sel.appendChild(h('option', { value: o }, o)); });
      else api('cadastro.distintos', { entidade: entidade, campo: k }).then(function (vs) { vs.forEach(function (o) { sel.appendChild(h('option', { value: o }, o)); }); }).catch(function () { /* filtro opcional */ });
      if (inicial && inicial.filtros && inicial.filtros[k]) { colFiltros[k] = inicial.filtros[k]; sel.value = inicial.filtros[k]; }
      return h('div', { class: 'campo' }, h('label', null, k === 'STATUS' ? 'Situação' : c.r), sel);
    }).filter(Boolean);
    if (inicial && inicial.termo) { estado.termo = inicial.termo; busca.value = inicial.termo; }
    const de = e.campoData ? h('input', { type: 'date', 'aria-label': 'De', onchange: function () { estado.de = de.value; estado.page = 1; carregar(); } }) : null;
    const ate = e.campoData ? h('input', { type: 'date', 'aria-label': 'Até', onchange: function () { estado.ate = ate.value; estado.page = 1; carregar(); } }) : null;
    const selProc = e.porProcesso && !opc.idProcesso ? h('select', { 'aria-label': 'Processo', onchange: function () { estado.processo = selProc.value; estado.page = 1; carregar(); } }, h('option', { value: '' }, 'Todos os processos')) : null;
    if (selProc) Refs.carregar('PROCESSOS').then(function (l) { l.forEach(function (i) { selProc.appendChild(h('option', { value: i.id }, i.rotulo)); }); });

    function filtrosAtuais() {
      const filtros = { incluirInativos: true };
      if (estado.processo) filtros.ID_PROCESSO = estado.processo;
      Object.keys(colFiltros).forEach(function (k) { if (colFiltros[k]) filtros[k] = colFiltros[k]; });
      if (estado.de) filtros.DATA_INICIAL = estado.de;
      if (estado.ate) filtros.DATA_FINAL = estado.ate;
      const opcoes = { pageSize: opc.pageSize || 25, termoBusca: estado.termo };
      if (estado.ordem) { opcoes.ordenarPor = estado.ordem; opcoes.direcao = estado.dir; }
      return { filtros: filtros, opcoes: opcoes };
    }
    function carregar() {
      const filtros = { incluirInativos: true };
      if (estado.processo) filtros.ID_PROCESSO = estado.processo;
      Object.keys(colFiltros).forEach(function (k) { if (colFiltros[k]) filtros[k] = colFiltros[k]; });
      if (estado.de) filtros.DATA_INICIAL = estado.de;
      if (estado.ate) filtros.DATA_FINAL = estado.ate;
      const todas = !!App.todas && !e.global;
      const refsNec = todas ? [] : e.campos.filter(function (c) { return c.t === 'ref' && c.ref !== 'PROCESSOS' && e.colunasLista.indexOf(c.n) >= 0; }).map(function (c) { return c.ref; });
      const refs = {};
      const opcoesApi = { page: estado.page, pageSize: opc.pageSize || 25, termoBusca: estado.termo };
      if (estado.ordem) { opcoesApi.ordenarPor = estado.ordem; opcoesApi.direcao = estado.dir; }
      const chave = (todas ? 'TODAS' : (App.estado ? App.estado.idEmpresaAtiva : '')) + '|' + entidade + '|' + JSON.stringify([filtros, opcoesApi]);
      const ord = { campo: estado.ordem, dir: estado.dir, aoOrdenar: function (c, d) { estado.ordem = c; estado.dir = d; estado.page = 1; carregar(); } };
      const desenhar = function (r) {
        montar(tab, [tabela(Cad.colunas(entidade, refs), r.data, todas ? null : function (l) { return Cad.acoes(entidade, l, opc, carregar); }, 'Nenhum registro encontrado.', ord), paginacao(r.pagination, function (p) { estado.page = p; carregar(); })]);
      };
      // mostra de imediato o que já foi visto nesta sessão e atualiza em seguida com os dados do servidor
      const antigo = cacheLista[chave];
      if (antigo && refsNec.every(function (r) { return Refs.pronto(r); })) { refsNec.forEach(function (r) { refs[r] = Refs.dados(r); }); desenhar(antigo); }
      return Promise.all([api(todas ? 'cadastro.listarTodas' : 'cadastro.listar', { entidade: entidade, filtros: filtros, opcoes: opcoesApi })].concat(refsNec.map(function (r) { return Refs.carregar(r).then(function (l) { refs[r] = l; }); })))
        .then(function (res) { cacheLista[chave] = res[0]; desenhar(res[0]); })
        .catch(function (er) { montar(tab, h('div', { class: 'aviso verm' }, er.message)); });
    }
    const todasLista = !!App.todas && !e.global;
    const podeEscrever = function (k) { return podeX(k) && (!e.soAdminGeral || !!(App.estado && App.estado.adminGeral)); };
    const podeNovo = podeEscrever('INCLUIR') && !e.semCriacaoGenerica && !todasLista;
    const topo = h('div', { class: 'cab-pagina' },
      inicial && inicial.voltar ? h('button', { class: 'btn btn-icone voltar', type: 'button', title: 'Voltar', 'aria-label': 'Voltar', onclick: function () { location.hash = inicial.voltar; } }, svgIcone(['M19 12H5', 'M12 19l-7-7 7-7'], 'ico-btn', 20)) : null,
      opc.semTitulo ? null : h('h1', null, opc.titulo || e.plural), h('span', { class: 'esp' }),
      podeNovo ? h('button', { class: 'btn primario', type: 'button', onclick: function () { Cad.formulario(entidade, null, opc, carregar); } }, '+ Novo') : null,
      entidade === 'PAGAMENTOS' && podeX('INCLUIR') && !todasLista ? h('button', { class: 'btn primario', type: 'button', onclick: function () { Fin.novoPagamento(opc.idProcesso, carregar); } }, '+ Novo') : null,
      (e.auxiliar || e.importavel) && podeEscrever('INCLUIR') && !todasLista ? h('button', { class: 'btn btn-icone', type: 'button', title: 'Importar', 'aria-label': 'Importar', onclick: function () { Cad.importar(entidade, carregar); } }, svgIcone(['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M7 10l5 5 5-5', 'M12 15V3'], 'ico-btn', 20)) : null,
      Imp.botao(opc.titulo || e.plural, function () {
        const fl = Object.assign({}, filtrosAtuais());
        const refsNec2 = e.campos.filter(function (c) { return c.t === 'ref' && c.ref !== 'PROCESSOS' && e.colunasLista.indexOf(c.n) >= 0; }).map(function (c) { return c.ref; });
        const refs2 = {};
        return Promise.all([api(todasLista ? 'cadastro.listarTodas' : 'cadastro.listar', { entidade: entidade, filtros: fl.filtros, opcoes: Object.assign({}, fl.opcoes, { page: 1000 }) })].concat(todasLista ? [] : refsNec2.map(function (r) { return Refs.carregar(r).then(function (l) { refs2[r] = l; }); })))
          .then(function (res) { return { colunas: Cad.colunas(entidade, refs2), linhas: res[0].data }; });
      }),
      opc.extras || null);
    const maisDeUm = !!(selProc || de || selCols.length);
    const filtros = h('div', { class: 'filtros' },
      h('div', { class: 'campo' }, maisDeUm ? h('label', null, 'Pesquisar') : null, campoBusca(busca)), selCols, selProc ? h('div', { class: 'campo' }, h('label', null, 'Processo'), selProc) : null,
      de ? h('div', { class: 'campo' }, h('label', null, 'De'), de) : null, ate ? h('div', { class: 'campo' }, h('label', null, 'Até'), ate) : null);
    montar(area, [topo, filtros, tab]);
    carregar();
    area.recarregar = carregar;
    return area;
  },

  acoes: function (entidade, l, opc, recarregar) {
    const e = Cad.def(entidade);
    const botoes = [];
    const inativo = Cad.inativo(entidade, l);
    const depois = function () { recarregar(); if (opc.aoAlterar) opc.aoAlterar(); };
    const podeX = function (k) { return window.podeX(k) && (!e.soAdminGeral || !!(App.estado && App.estado.adminGeral)); };
    if (podeX('ALTERAR') && !inativo) botoes.push(h('button', { class: 'btn mini', type: 'button', onclick: function () { Cad.formulario(entidade, l, opc, depois); } }, 'Editar'));
    if (entidade === 'TIPOS_PROCESSOS' && window.podeX('VISUALIZAR')) botoes.push(h('button', { class: 'btn mini', type: 'button', onclick: function () { App.filtroInicial = { entidade: 'MODELOS_PETICAO', filtros: { ID_TIPO_PROCESSO: l.ID_TIPO_PROCESSO }, voltar: '#/cadastro/TIPOS_PROCESSOS' }; location.hash = '#/cadastro/MODELOS_PETICAO'; } }, 'Modelo'));
    if (e.processosVinculados) botoes.push(h('button', { class: 'btn mini', type: 'button', onclick: function () { Cad.verProcessos(entidade, l); } }, 'Processos'));
    if (entidade === 'PENHORAS' && podeX('ALTERAR') && !inativo && Number(l.VALOR_REMANESCENTE) > 0) botoes.push(h('button', { class: 'btn mini', type: 'button', onclick: function () { Fin.movimentoPenhora(l, depois); } }, 'Movimento'));
    if (entidade === 'PAGAMENTOS' && l.STATUS === 'Pendente' && podeX('ALTERAR')) botoes.push(h('button', { class: 'btn mini', type: 'button', onclick: function () { Fin.baixar(l, depois); } }, 'Baixar'));
    if (podeX('EXCLUIR_LOGICO')) {
      if (entidade === 'PAGAMENTOS') {
        if (l.STATUS !== 'Cancelado') botoes.push(h('button', { class: 'btn mini perigo', type: 'button', onclick: function () { confirmar('Cancelar esta parcela?', { justificativa: true, perigo: true, confirmarTexto: 'Cancelar parcela' }).then(function (j) { if (j) api('fin.cancelar', { id: l[e.id], justificativa: j }).then(function () { toast('Parcela cancelada.', 'ok'); depois(); }).catch(erro); }); } }, 'Cancelar'));
      } else if (!inativo) {
        botoes.push(h('button', { class: 'btn mini perigo', type: 'button', onclick: function () { confirmar('Inativar este registro? Ele permanece no histórico.', { justificativa: true, perigo: true, confirmarTexto: 'Inativar' }).then(function (j) { if (j) api('cadastro.status', { entidade: entidade, id: l[e.id], ativar: false, justificativa: j }).then(function () { toast('Registro inativado.', 'ok'); depois(); }).catch(erro); }); } }, 'Inativar'));
      } else if (entidade !== 'PENHORAS') {
        botoes.push(h('button', { class: 'btn mini', type: 'button', onclick: function () { api('cadastro.status', { entidade: entidade, id: l[e.id], ativar: true }).then(function () { toast('Registro reativado.', 'ok'); depois(); }).catch(erro); } }, 'Reativar'));
      }
    }
    return botoes;
  },

  formulario: function (entidade, registro, opc, depois) {
    const e = Cad.def(entidade);
    const edicao = !!registro;
    let campos = e.campos.slice();
    if (e.porProcesso && !opc.idProcesso && !edicao) campos = campos.map(function (c) { return c.n === 'ID_PROCESSO' ? Object.assign({}, c, { ro: false, g: 'Processo' }) : c; });
    // novo tipo de processo: permite já incluir o modelo de petição nesta mesma tela
    const mTit = h('input', { type: 'text', 'aria-label': 'Título do modelo', maxlength: 150, placeholder: 'Título do modelo' });
    const mTxt = h('textarea', { rows: 6, 'aria-label': 'Texto do modelo', placeholder: 'Texto do modelo (use os campos disponíveis, ex.: {{RECLAMANTE_NOME}})' });
    const blocoModelo = entidade === 'TIPOS_PROCESSOS' && !edicao && window.podeX('INCLUIR') ? h('details', { class: 'campos-modelo' }, h('summary', null, 'Incluir modelo de petição para este tipo (opcional)'),
      h('p', { class: 'dica' }, 'Preencha para já criar um modelo vinculado a este tipo ao salvar.'), h('label', null, 'Título do modelo', mTit), h('label', null, 'Texto do modelo', mTxt), Cad.camposModelo()) : null;
    modalFormulario((edicao ? 'Editar ' : 'Novo ') + e.singular.toLowerCase(), campos, registro || {}, function (v) {
      const dados = Object.assign({}, v);
      if (edicao) dados[e.id] = registro[e.id];
      if (e.porProcesso && opc.idProcesso) dados.ID_PROCESSO = opc.idProcesso;
      if (e.porProcesso && edicao) dados.ID_PROCESSO = registro.ID_PROCESSO;
      const temModelo = !!(blocoModelo && (mTit.value.trim() || mTxt.value.trim()));
      if (temModelo && !(mTit.value.trim() && mTxt.value.trim())) return Promise.reject(new Error('Para incluir o modelo, informe o título e o texto do modelo.'));
      return api('cadastro.salvar', { entidade: entidade, dados: dados }).then(function (r) {
        const fim = function (msg, tipo) { toast(msg, tipo || 'ok'); Refs.limpar(); if (depois) depois(); if (opc && opc.aoAlterar) opc.aoAlterar(); };
        if (!temModelo) return fim('Registro salvo.');
        const idTipo = r && r.registro ? r.registro[e.id] : null;
        return api('cadastro.salvar', { entidade: 'MODELOS_PETICAO', dados: { TITULO: mTit.value.trim(), CONTEUDO: mTxt.value, ID_TIPO_PROCESSO: idTipo } })
          .then(function () { fim('Tipo de processo e modelo salvos.'); })
          .catch(function (er) { fim('Tipo salvo, mas o modelo não foi criado: ' + er.message, 'erro'); });
      });
    }, { edicao: edicao, largo: entidade === 'MODELOS_PETICAO', aposCampos: entidade === 'MODELOS_PETICAO' ? Cad.camposModelo() : blocoModelo });
  },

  /** Lista dos campos que podem ser usados no texto do modelo (igual à da tela de gerar petição). */
  camposModelo: function () {
    const det = h('details', { class: 'campos-modelo' }, h('summary', null, 'Campos disponíveis nos modelos'), h('p', { class: 'dica' }, 'Carregando…'));
    api('modelo.campos', {}).then(function (r) {
      montar(det, [h('summary', null, 'Campos disponíveis nos modelos'), h('ul', null, r.campos.map(function (c) { return h('li', null, h('code', null, '{{' + c.campo + '}}'), ' — ' + c.rotulo); }))]);
    }).catch(function () { montar(det, [h('summary', null, 'Campos disponíveis nos modelos')]); });
    return det;
  },

  verProcessos: function (entidade, l) {
    const e = Cad.def(entidade);
    api('cadastro.processosVinculados', { entidade: entidade, id: l[e.id] }).then(function (res) {
      const lista = Array.isArray(res) ? res : (res.processos || res.data || []);
      modal({ titulo: 'Processos de ' + (l.NOME || ''), corpo: tabela([
        { k: 'NUMERO_PROCESSO', r: 'Nº', fmt: function (v, x) { return h('a', { href: '#/processo/' + x.ID_PROCESSO }, v || x.ID_PROCESSO); } },
        { k: 'DESCRICAO_CAUSA', r: 'Causa' }, { k: 'SITUACAO', r: 'Situação' }, { k: 'DATA_ABERTURA', r: 'Abertura', t: 'data' }, { k: 'VALOR_CAUSA', r: 'Valor', t: 'moeda' }], lista, null, 'Nenhum processo vinculado.'), botoes: [{ texto: 'Fechar' }] });
    }).catch(erro);
  }
};

/* ============================================================================
 * Operações financeiras com formulários próprios
 * ========================================================================== */
const Fin = {
  novoPagamento: function (idProcesso, depois) {
    const campos = [
      idProcesso ? null : { n: 'ID_PROCESSO', r: 'Processo', t: 'ref', ref: 'PROCESSOS', obrig: true },
      { n: 'TIPO_PAGAMENTO', r: 'Tipo de pagamento', t: 'ref', ref: 'TIPOS_PAGAMENTO' },
      { n: 'BENEFICIARIO', r: 'Beneficiário', t: 'texto', max: 150 },
      { n: 'DESCRICAO', r: 'Descrição', t: 'texto', max: 300 },
      { n: 'VALOR_TOTAL', r: 'Valor total (R$)', t: 'moeda', obrig: true },
      { n: 'TOTAL_PARCELAS', r: 'Nº de parcelas', t: 'numero', inteiro: true, def: 1, obrig: true },
      { n: 'DATA_VENCIMENTO', r: 'Vencimento (1ª parcela)', t: 'data', obrig: true, def: Fmt.hoje() }
    ].filter(Boolean);
    const f = formulario(campos, {}, {});
    const pago = h('input', { type: 'checkbox' });
    const dataPag = h('input', { type: 'date', value: Fmt.hoje() });
    modal({
      titulo: 'Novo pagamento / parcelamento',
      corpo: [f.el, h('p', { class: 'dica' }, 'Com mais de uma parcela, o valor é dividido em centavos exatos (a última absorve a diferença) e os vencimentos são mensais.'),
        h('label', { style: { fontWeight: 400 } }, pago, ' Pagamento à vista já realizado (somente 1 parcela)'), h('div', { class: 'campo' }, h('label', null, 'Data do pagamento'), dataPag)],
      botoes: [{ texto: 'Cancelar' }, { texto: 'Lançar', classe: 'primario', fecha: false, acao: function (btn, fechar) {
        const msg = f.validar(); if (msg) { toast(msg, 'erro'); return { then: true }; }
        const d = f.valores(); if (idProcesso) d.ID_PROCESSO = idProcesso; d.PAGO = pago.checked; d.DATA_PAGAMENTO = dataPag.value;
        btn.disabled = true;
        api('fin.criarPagamentos', { dados: d }).then(function (r) { toast(r.pagamentos.length + ' parcela(s) lançada(s).', 'ok'); fechar(); if (depois) depois(); }).catch(function (e) { btn.disabled = false; erro(e); });
        return { then: true };
      } }]
    });
  },
  baixar: function (p, depois) {
    const data = h('input', { type: 'date', value: Fmt.hoje(), max: Fmt.hoje() });
    const sel = h('select', null, h('option', { value: '' }, 'Sem comprovante'));
    api('doc.listar', { filtros: { ID_PROCESSO: p.ID_PROCESSO }, opcoes: { pageSize: 200 } }).then(function (r) { r.data.forEach(function (d) { sel.appendChild(h('option', { value: d.ID_DOCUMENTO }, d.NOME_DOCUMENTO)); }); }).catch(function () { /* opcional */ });
    modal({ titulo: 'Baixar parcela ' + p.NUMERO_PARCELA + '/' + p.TOTAL_PARCELAS + ' — ' + Fmt.moeda(p.VALOR), estreito: true,
      corpo: [h('div', { class: 'campo' }, h('label', null, 'Data do pagamento'), data), h('div', { class: 'campo' }, h('label', null, 'Comprovante (documento do processo)'), sel)],
      botoes: [{ texto: 'Cancelar' }, { texto: 'Confirmar baixa', classe: 'primario', fecha: false, acao: function (btn, fechar) {
        btn.disabled = true;
        api('fin.baixar', { id: p.ID_PAGAMENTO, data: data.value, idComprovante: sel.value }).then(function () { toast('Parcela baixada.', 'ok'); fechar(); if (depois) depois(); }).catch(function (e) { btn.disabled = false; erro(e); });
        return { then: true };
      } }] });
  },
  movimentoPenhora: function (p, depois) {
    const tipo = h('select', null, h('option', { value: 'LIBERACAO' }, 'Liberação'), h('option', { value: 'TRANSFERENCIA' }, 'Transferência'));
    const valor = h('input', { type: 'number', step: '0.01', max: p.VALOR_REMANESCENTE }); const data = h('input', { type: 'date', value: Fmt.hoje() }); const obs = h('textarea');
    modal({ titulo: 'Movimento de penhora — saldo ' + Fmt.moeda(p.VALOR_REMANESCENTE), estreito: true,
      corpo: [h('div', { class: 'campo' }, h('label', null, 'Tipo'), tipo), h('div', { class: 'campo' }, h('label', { class: 'req' }, 'Valor (R$)'), valor), h('div', { class: 'campo' }, h('label', null, 'Data'), data), h('div', { class: 'campo' }, h('label', null, 'Observação'), obs)],
      botoes: [{ texto: 'Cancelar' }, { texto: 'Registrar', classe: 'primario', fecha: false, acao: function (btn, fechar) {
        btn.disabled = true;
        api('penhora.movimento', { id: p.ID_PENHORA, tipo: tipo.value, valor: valor.value, data: data.value, observacao: obs.value }).then(function () { toast('Movimento registrado.', 'ok'); fechar(); if (depois) depois(); }).catch(function (e) { btn.disabled = false; erro(e); });
        return { then: true };
      } }] });
  }
};

/** Importação de dados para tabelas auxiliares: arquivo CSV/TXT ou texto colado (separador ; , ou tabulação). */
Cad.importar = function (entidade, aoConcluir) {
  const e = App.meta.entidades[entidade];
  const campos0 = e.campos.filter(function (c) { return !c.ro; }), campos = campos0;
  const norm = function (t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
  function analisar(texto, camposX) {
    const campos = camposX || campos0;
    texto = String(texto || '').replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n').filter(function (l) { return l.trim().charAt(0) !== '#'; }).join('\n').trim(); // linhas iniciadas por # são comentários
    if (!texto) return [];
    const prim = texto.split('\n')[0];
    const sep = [';', '\t', ','].map(function (s) { return [s, prim.split(s).length]; }).sort(function (a, b) { return b[1] - a[1]; })[0][0];
    const linhas = []; let lin = [], cel = '', asp = false;
    for (let i = 0; i < texto.length; i++) {
      const ch = texto.charAt(i);
      if (asp) { if (ch === '"') { if (texto.charAt(i + 1) === '"') { cel += '"'; i++; } else asp = false; } else cel += ch; }
      else if (ch === '"') asp = true;
      else if (ch === sep) { lin.push(cel); cel = ''; }
      else if (ch === '\n') { lin.push(cel); linhas.push(lin); lin = []; cel = ''; }
      else cel += ch;
    }
    lin.push(cel); linhas.push(lin);
    const mapa = {}; campos.forEach(function (c) { mapa[norm(c.n)] = c.n; mapa[norm(c.r)] = c.n; (c.alias || []).forEach(function (a) { mapa[norm(a)] = c.n; }); });
    const cab = linhas[0].map(function (x) { return mapa[norm(x)]; });
    const temCab = cab.some(Boolean);
    const cols = temCab ? cab : campos.map(function (c) { return c.n; });
    return (temCab ? linhas.slice(1) : linhas).filter(function (l) { return l.some(function (x) { return String(x).trim(); }); }).map(function (l) {
      const o = {}; cols.forEach(function (k, j) { if (k && l[j] !== undefined) o[k] = l[j]; }); return o;
    });
  }
  const area = h('textarea', { rows: 8, placeholder: 'Cole aqui os dados (uma linha por registro) ou escolha um arquivo .csv/.txt', 'aria-label': 'Dados para importar' });
  const arq = h('input', { type: 'file', accept: '.csv,.txt,text/csv,text/plain', 'aria-label': 'Arquivo CSV' });
  const info = h('p', { class: 'dica' });
  const res = h('div');
  arq.addEventListener('change', function () { const f = arq.files[0]; if (!f) return; const r = new FileReader(); r.onload = function () { area.value = String(r.result); atualizar(); }; r.readAsText(f, 'utf-8'); });
  function atualizar() { const n = analisar(area.value).length; info.textContent = n ? n + ' linha(s) reconhecida(s).' : 'Nenhuma linha reconhecida ainda.'; }
  area.addEventListener('input', atualizar); atualizar();
  const modelo = campos.map(function (c) { return c.r; }).join(';') + '\n' + campos.map(function (c) { return ({ data: '31/12/2020', moeda: '2500,00', numero: '1', email: 'nome@exemplo.com', telefone: '11999990000', cep: '01001000', uf: 'SP', cpf: '', cnpj: '', cpfcnpj: '' })[c.t] !== undefined ? ({ data: '31/12/2020', moeda: '2500,00', numero: '1', email: 'nome@exemplo.com', telefone: '11999990000', cep: '01001000', uf: 'SP', cpf: '', cnpj: '', cpfcnpj: '' })[c.t] : (c.def !== undefined ? c.def : (c.t === 'lista' && c.opcoes ? c.opcoes[0] : 'Exemplo')); }).join(';') + '\n';
  modal({ titulo: 'Importar — ' + e.plural, subtitulo: 'Cole os dados ou escolha um arquivo CSV/TXT (linhas iniciadas por # são ignoradas).', corpo: [
    h('p', null, 'Colunas aceitas: ', h('strong', null, campos.map(function (c) { return c.r; }).join(' ; ')), '. A primeira linha pode ser o cabeçalho; sem cabeçalho, usa-se esta ordem. Registros já existentes são listados no relatório final, e você escolhe se deseja atualizá-los.'),
    h('p', null, h('button', { class: 'btn mini', type: 'button', onclick: function () {
      const url = URL.createObjectURL(new Blob(['﻿' + modelo], { type: 'text/csv;charset=utf-8' }));
      const a = h('a', { href: url, download: 'modelo-' + entidade.toLowerCase() + '.csv' }); document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    } }, 'Baixar modelo CSV')), arq, area, info, res],
    botoes: [{ texto: 'Fechar' }, { texto: 'Importar', classe: 'primario', fecha: false, acao: function (btn) {
      const linhas = analisar(area.value);
      if (!linhas.length) { toast('Informe os dados a importar.', 'erro'); return { then: true }; }
      btn.disabled = true;
      previaEEnviar(linhas, btn);
      return { then: true };
    } }] });


  /** Quando o arquivo cita cadastros de referência inexistentes (ex.: tipos de processo), pede os dados deles na hora e os importa antes. */
  function pedirReferencias(ausentes, depois, btn) {
    const ref = ausentes[0].ref, ee = App.meta.entidades[ref];
    if (!ee || !ee.auxiliar) { btn.disabled = false; return toast('Cadastre "' + ausentes[0].valor + '" em ' + ausentes[0].plural + ' antes de importar.', 'erro'); }
    const cps = ee.campos.filter(function (c) { return !c.ro; });
    const area2 = h('textarea', { rows: 6, placeholder: 'Cole aqui os dados de ' + ee.plural + ' ou escolha o arquivo', 'aria-label': 'Dados de ' + ee.plural });
    const arq2 = h('input', { type: 'file', accept: '.csv,.txt,text/csv,text/plain', 'aria-label': 'Arquivo de ' + ee.plural });
    arq2.addEventListener('change', function () { const f = arq2.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = function () { area2.value = String(rd.result); }; rd.readAsText(f, 'utf-8'); });
    const st = h('p', { class: 'dica' });
    modal({ titulo: ee.plural + ' não cadastrados', subtitulo: ausentes.length + ' valor(es) do arquivo não foram encontrados.', largo: false,
      corpo: [h('p', null, 'Para importar ' + e.plural + ', informe também os dados de ' + ee.plural + ' (arquivo ou texto). Eles serão importados primeiro e a vinculação é feita pela descrição (ou pelo código).'),
        h('p', { class: 'dica' }, 'Não encontrados: ' + ausentes.slice(0, 8).map(function (x) { return x.valor; }).join(', ') + (ausentes.length > 8 ? ' … (+' + (ausentes.length - 8) + ')' : '')),
        arq2, area2, st],
      aoFechar: function () { btn.disabled = false; },
      botoes: [{ texto: 'Cancelar' }, { texto: 'Importar ' + ee.plural + ' e continuar', classe: 'primario', fecha: false, acao: function (b2, fechar) {
        const ls = analisar(area2.value, cps);
        if (!ls.length) { toast('Informe os dados de ' + ee.plural + '.', 'erro'); return { then: true }; }
        b2.disabled = true; let erros = 0, i = 0;
        (function passo() {
          if (i >= ls.length) { Refs.limpar(); toast(ee.plural + ' importados' + (erros ? ' (' + erros + ' linha(s) com erro)' : '') + '.', erros ? 'erro' : 'ok'); fechar(); return setTimeout(depois, 150); }
          st.textContent = 'Importando ' + ee.plural + '… ' + i + '/' + ls.length;
          api('cadastro.importar', { entidade: ref, linhas: ls.slice(i, i + 10), modo: 'atualizar' }).then(function (r) { erros += r.erros.length; i += 10; passo(); }).catch(function (er) { b2.disabled = false; erro(er); });
        })();
        return { then: true };
      } }] });
  }

  /** Antes de importar, verifica se já há dados; se houver, pergunta se atualiza os existentes ou exclui tudo e importa novamente. */
  function previaEEnviar(linhas, btn) {
    const tot = { novos: 0, iguais: 0, comNovidades: 0, existentesTotal: 0, ausentes: [] };
    function lote(ini) {
      if (ini >= linhas.length) return decidir();
      api('cadastro.importarPrevia', { entidade: entidade, linhas: linhas.slice(ini, ini + 100) }).then(function (r) {
        tot.novos += r.novos; tot.iguais += r.iguais; tot.comNovidades += r.comNovidades; tot.existentesTotal = r.existentesTotal; (r.ausentes || []).forEach(function (x) { if (!tot.ausentes.some(function (y) { return y.ref === x.ref && y.valor === x.valor; })) tot.ausentes.push(x); }); lote(ini + 100);
      }).catch(function (er) { btn.disabled = false; erro(er); });
    }
    function decidir() {
      if (tot.ausentes.length) return pedirReferencias(tot.ausentes, function () { previaEEnviar(linhas, btn); }, btn);
      if (!tot.existentesTotal && !tot.comNovidades && !tot.iguais) return enviar(linhas, 'novos', btn);
      const msg = 'Já existem ' + tot.existentesTotal + ' registro(s) ativo(s) em ' + e.plural + '. Nas ' + linhas.length + ' linha(s) do arquivo: ' + tot.novos + ' nova(s), ' + tot.comNovidades + ' já cadastrada(s) com informações novas e ' + tot.iguais + ' idêntica(s) às existentes.';
      modal({ titulo: 'Já existem dados cadastrados', subtitulo: 'Escolha como importar.', estreito: true,
        corpo: [h('p', null, msg), h('p', null, h('strong', null, 'Atualizar: '), 'inclui os novos e altera apenas os campos com informação nova nos existentes.'),
          h('p', null, h('strong', null, 'Excluir e importar novamente: '), 'inativa os registros atuais (os vínculos com processos e modelos são preservados) e importa o arquivo; registros do arquivo que já existiam são reativados e atualizados.')],
        aoFechar: function () { btn.disabled = false; },
        botoes: [{ texto: 'Cancelar' },
          { texto: 'Excluir e importar novamente', classe: 'perigo', acao: function () { setTimeout(function () { enviar(linhas, 'substituir', btn); }, 150); } },
          { texto: 'Atualizar existentes', classe: 'primario', acao: function () { setTimeout(function () { enviar(linhas, 'atualizar', btn); }, 150); } }] });
    }
    lote(0);
  }

  /** Envia as linhas em lotes de 10, com barra de progresso, e ao final mostra o relatório (com a opção de atualizar os já existentes). */
  function enviar(linhas, modo, btn) {
    if (modo === true) modo = 'atualizar'; else if (modo === false) modo = 'novos';
    const atualizar = modo !== 'novos';
    const LOTE = 10, tot = { criados: 0, atualizados: 0, semAlteracao: 0, ignorados: 0, erros: [] }, exist = [];
    const preench = h('div', { class: 'preench' }), txt = h('span', { class: 'val' }, '0%');
    const barra = h('div', { class: 'barra-linha import-progresso', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' },
      h('span', { class: 'rot' }, atualizar ? 'Atualizando…' : 'Importando…'), h('div', { class: 'trilho' }, preench), txt);
    montar(res, barra);
    function progresso(feitas) {
      const pc = Math.round(feitas * 100 / linhas.length);
      preench.style.width = pc + '%'; txt.textContent = pc + '% (' + feitas + '/' + linhas.length + ')'; barra.setAttribute('aria-valuenow', String(pc));
    }
    function passo(ini) {
      if (ini >= linhas.length) return void setTimeout(fim, 500); // deixa o 100% visível antes do relatório
      const lote = linhas.slice(ini, ini + LOTE);
      api('cadastro.importar', { entidade: entidade, linhas: lote, atualizar: atualizar, modo: modo }).then(function (r) {
        tot.criados += r.criados; tot.atualizados += (r.atualizados || 0); tot.semAlteracao += (r.semAlteracao || 0); tot.ignorados += r.ignorados;
        r.erros.forEach(function (x) { tot.erros.push({ linha: ini + x.linha, mensagem: x.mensagem }); });
        (r.existentes || []).forEach(function (x) { exist.push({ linha: ini + x.linha, mensagem: x.mensagem, dados: lote[x.linha - 1] }); });
        progresso(Math.min(ini + LOTE, linhas.length)); passo(ini + LOTE);
      }).catch(function (er) { btn.disabled = false; Refs.limpar(); erro(er); if (aoConcluir) aoConcluir(); });
    }
    function fim() {
      btn.disabled = false; Refs.limpar();
      const resumo = tot.criados + ' importado(s)' + (atualizar ? ', ' + tot.atualizados + ' atualizado(s), ' + tot.semAlteracao + ' sem alteração' : '') + ', ' + tot.erros.length + ' com erro.';
      const partes = [h('div', { class: 'aviso' + (tot.erros.length ? '' : ' ok') }, resumo,
        tot.erros.length ? h('ul', null, tot.erros.slice(0, 20).map(function (x) { return h('li', null, 'Linha ' + x.linha + ': ' + x.mensagem); })) : null)];
      if (exist.length) {
        partes.push(h('div', { class: 'aviso' }, h('strong', null, exist.length + ' registro(s) já existem e não foram importados.'),
          h('ul', null, exist.slice(0, 20).map(function (x) { return h('li', null, 'Linha ' + x.linha + ': ' + x.mensagem); })),
          exist.length > 20 ? h('p', null, '… e mais ' + (exist.length - 20) + '.') : null,
          h('p', null, 'Deseja atualizar os registros existentes com os dados do arquivo?'),
          h('button', { class: 'btn primario', type: 'button', onclick: function (ev) { ev.target.disabled = true; btn.disabled = true; enviar(exist.map(function (x) { return x.dados; }), true, btn); } }, 'Atualizar existentes'),
          ' ', h('button', { class: 'btn', type: 'button', onclick: function () { montar(res, h('p', { class: 'dica' }, 'Registros existentes mantidos sem alteração.')); } }, 'Manter como estão')));
      }
      montar(res, h('div', null, partes));
      if (aoConcluir) aoConcluir();
    }
    progresso(0);
    if (modo === 'substituir') api('cadastro.inativarParaSubstituir', { entidade: entidade }).then(function () { passo(0); }).catch(function (er) { btn.disabled = false; erro(er); }); else passo(0);
  }
};

