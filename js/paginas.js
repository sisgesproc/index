
/* ============================================================================
 * SISPROC — JSPaginas: dashboard, processos, movimentações, audiências,
 * financeiro, documentos, relatórios e auditoria.
 * ========================================================================== */
const Pg = {};

/* ------------------------------- Dashboard -------------------------------- */
Pg.dashboard = function () {
  const area = h('div');
  const f = { DATA_INICIAL: '', DATA_FINAL: '', ID_TIPO_PROCESSO: '', ID_SITUACAO: '', ID_ADVOGADO_RESPONSAVEL: '' };
  const filtrosEl = h('div', { class: 'filtros' });
  const corpo = h('div');
  const ctl = {};
  function campoSel(rotulo, chave, ref) {
    const s = h('select', { 'aria-label': rotulo, onchange: function () { f[chave] = s.value; carregar(); } }, h('option', { value: '' }, 'Todos'));
    Refs.carregar(ref).then(function (l) { l.forEach(function (i) { s.appendChild(h('option', { value: i.id }, i.rotulo)); }); });
    return h('div', { class: 'campo' }, h('label', null, rotulo), s);
  }
  const de = h('input', { type: 'date', onchange: function () { f.DATA_INICIAL = de.value; carregar(); } });
  const ate = h('input', { type: 'date', onchange: function () { f.DATA_FINAL = ate.value; carregar(); } });
  montar(filtrosEl, [h('div', { class: 'campo' }, h('label', null, 'Abertura de'), de), h('div', { class: 'campo' }, h('label', null, 'até'), ate),
    campoSel('Tipo', 'ID_TIPO_PROCESSO', 'TIPOS_PROCESSOS'), campoSel('Situação', 'ID_SITUACAO', 'SITUACOES_PROCESSO'), campoSel('Advogado', 'ID_ADVOGADO_RESPONSAVEL', 'ADVOGADOS')]);

  function kpi(r, v, alerta) { return h('div', { class: 'kpi' + (alerta ? ' alerta' : '') }, h('div', { class: 'v' }, v), h('div', { class: 'r' }, r)); }
  function carregar() {
    api('dash.obter', { filtros: f }).then(function (d) {
      const i = d.indicadores, g = d.graficos;
      const cards = [kpi('Processos', Fmt.numero(i.totalProcessos)), kpi('Em andamento', Fmt.numero(i.processosAbertos)), kpi('Encerrados', Fmt.numero(i.processosEncerrados)),
        kpi('Audiências futuras', Fmt.numero(i.audienciasFuturas)), kpi('Audiências próximas', Fmt.numero(i.audienciasProximas), i.audienciasProximas > 0),
        kpi('Prazos em aberto', Fmt.numero(i.prazosAbertos)), kpi('Prazos vencidos', Fmt.numero(i.prazosVencidos), i.prazosVencidos > 0), kpi('Valor das causas', Fmt.moeda(i.valorCausa))];
      if (i.valorPago !== undefined) cards.push(kpi('Condenação', Fmt.moeda(i.valorCondenacao)), kpi('Acordos', Fmt.moeda(i.valorAcordo)), kpi('Pago', Fmt.moeda(i.valorPago)), kpi('Pendente', Fmt.moeda(i.valorPendente)),
        kpi('Vencido', Fmt.moeda(i.valorVencido), i.valorVencido > 0), kpi('Custas', Fmt.moeda(i.custas)), kpi('Honorários', Fmt.moeda(i.honorarios)), kpi('Bloqueado em penhoras', Fmt.moeda(i.penhoraBloqueada)), kpi('Saldo remanescente (penhoras)', Fmt.moeda(i.penhoraRemanescente)));
      const graf = [graficoBarras('Processos por situação', g.porSituacao), graficoBarras('Processos por tipo', g.porTipo), graficoBarras('Processos por advogado', g.porAdvogado), graficoBarras('Processos por UF', g.porUF),
        graficoBarras('Desfechos', g.porDesfecho), graficoColunas('Aberturas por mês', g.porMes)];
      if (g.pagamentosPorMes) graf.push(graficoColunas('Pagamentos realizados por mês (R$)', g.pagamentosPorMes, Fmt.moeda));
      montar(corpo, [h('div', { class: 'grade-kpi' }, cards), h('div', { class: 'grade-graf' }, graf),
        h('div', { class: 'grade-graf' },
          h('div', { class: 'cartao' }, h('h3', null, 'Próximas audiências'), tabela([{ k: 'DATA_AUDIENCIA', r: 'Data', t: 'data' }, { k: 'HORA_AUDIENCIA', r: 'Hora' }, { k: 'TIPO_AUDIENCIA', r: 'Tipo' }, { k: 'NUMERO_PROCESSO', r: 'Processo' }], d.proximasAudiencias, null, 'Nenhuma audiência agendada.')),
          h('div', { class: 'cartao' }, h('h3', null, 'Prazos vencidos'), tabela([{ k: 'DATA_VENCIMENTO', r: 'Vencimento', t: 'data' }, { k: 'TIPO_PRAZO', r: 'Tipo' }, { k: 'NUMERO_PROCESSO', r: 'Processo' }], d.prazosVencidos, null, 'Nenhum prazo vencido.')))]);
    }).catch(function (e) { montar(corpo, h('div', { class: 'aviso verm' }, e.message)); });
  }
  montar(area, [h('div', { class: 'cab-pagina' }, h('h1', null, 'Painel'), h('span', { class: 'esp' })), h('div', { class: 'cartao' }, filtrosEl), corpo]);
  carregar();
  return area;
};

/* ------------------------------- Consolidado ------------------------------- */
Pg.consolidado = function () {
  const area = h('div', null, h('div', { class: 'cab-pagina' }, h('h1', null, 'Visão Geral')));
  api('consolidado.obter').then(function (r) {
    const t = r.totais;
    anexar(area, [h('div', { class: 'grade-kpi' }, [['Empresas', t.empresas], ['Processos', t.totalProcessos], ['Em andamento', t.processosAbertos], ['Encerrados', t.processosEncerrados], ['Audiências futuras', t.audienciasFuturas], ['Prazos vencidos', t.prazosVencidos]]
      .map(function (x) { return h('div', { class: 'kpi' }, h('div', { class: 'v' }, Fmt.numero(x[1])), h('div', { class: 'r' }, x[0])); }).concat(t.valorCausa ? [h('div', { class: 'kpi' }, h('div', { class: 'v' }, Fmt.moeda(t.valorCausa)), h('div', { class: 'r' }, 'Valor das causas')), h('div', { class: 'kpi' }, h('div', { class: 'v' }, Fmt.moeda(t.valorPago)), h('div', { class: 'r' }, 'Pago')), h('div', { class: 'kpi' }, h('div', { class: 'v' }, Fmt.moeda(t.valorPendente)), h('div', { class: 'r' }, 'Pendente'))] : [])),
      tabela([{ k: 'EMPRESA', r: 'Empresa', fmt: function (v, l) { return h('a', { href: '#', onclick: function (ev) { ev.preventDefault(); Principal.trocarEmpresa(l.ID_EMPRESA); } }, v); } }, { k: 'STATUS', r: 'Situação', fmt: function (v) { return selo(v, corStatus(v)); } }, { k: 'totalProcessos', r: 'Processos', t: 'numero' }, { k: 'processosAbertos', r: 'Em andamento', t: 'numero' }, { k: 'processosEncerrados', r: 'Encerrados', t: 'numero' },
        { k: 'audienciasFuturas', r: 'Audiências futuras', t: 'numero' }, { k: 'prazosVencidos', r: 'Prazos vencidos', t: 'numero' }, { k: 'valorCausa', r: 'Valor das causas', t: 'moeda' }, { k: 'valorPago', r: 'Pago', t: 'moeda' }, { k: 'valorPendente', r: 'Pendente', t: 'moeda' }], r.empresas)]);
  }).catch(function (e) { anexar(area, h('div', { class: 'aviso verm' }, e.message)); });
  return area;
};

/* -------------------------------- Processos -------------------------------- */
Pg.processos = function () {
  const area = h('div'), tab = h('div');
  const f = { ENCERRADO: 'NAO' }; let page = 1, termo = '', ordem = '', dir = 'ASC';
  const busca = h('input', { type: 'text', placeholder: 'Nº, causa, vara…', 'aria-label': 'Buscar', onkeydown: function (e) { if (e.key === 'Enter') { termo = busca.value; page = 1; carregar(); } } });
  function sel(rotulo, chave, ref) {
    const s = h('select', { 'aria-label': rotulo, onchange: function () { f[chave] = s.value; page = 1; carregar(); } }, h('option', { value: '' }, 'Todos'));
    Refs.carregar(ref).then(function (l) { l.forEach(function (i) { s.appendChild(h('option', { value: i.id }, i.rotulo)); }); });
    return h('div', { class: 'campo' }, h('label', null, rotulo), s);
  }
  const enc = h('select', { 'aria-label': 'Encerramento', onchange: function () { f.ENCERRADO = enc.value; page = 1; carregar(); } }, h('option', { value: 'NAO' }, 'Em andamento'), h('option', { value: 'SIM' }, 'Encerrados'), h('option', { value: '' }, 'Todos'));
  function colsProc(todas, texto) {
    return (todas ? [{ k: 'EMPRESA', r: 'Empresa' }] : []).concat([
      { k: 'NUMERO_PROCESSO', r: 'Nº do processo', cls: 'c-tit', fmt: function (v, l) { return todas || texto ? (v || l.ID_PROCESSO) : h('a', { href: '#/processo/' + l.ID_PROCESSO }, v || l.ID_PROCESSO); } },
      { k: 'TIPO_PROCESSO', r: 'Tipo', cls: 'c-tipo' }, { k: 'RECLAMANTE', r: 'Reclamante', cls: 'c-desc' }, { k: 'SITUACAO', r: 'Situação', cls: 'c-st', fmt: function (v, l) { return texto ? v : selo(v, l.ENCERRADO ? 'verm' : 'azul'); } },
      { k: 'ADVOGADO_RESPONSAVEL', r: 'Advogado', cls: 'c-outro' }, { k: 'DATA_ABERTURA', r: 'Abertura', t: 'data', cls: 'c-data' }, { k: 'DURACAO', r: 'Duração', ord: false, cls: 'c-outro' }, { k: 'VALOR_CAUSA', r: 'Valor da causa', t: 'moeda', cls: 'c-valor' }]);
  }
  function carregar() {
    if (!tab.firstChild && !document.querySelector('.carga-pagina')) montar(tab, cargaPagina());
    const todas = !!App.todas;
    api(todas ? 'processo.listarTodas' : 'processo.listar', { filtros: f, opcoes: ordem ? { page: page, pageSize: 25, termoBusca: termo, ordenarPor: ordem, direcao: dir } : { page: page, pageSize: 25, termoBusca: termo } }).then(function (r) {
      montar(tab, [tabela(colsProc(todas), r.data,
        todas ? null : function (l) { return Pg.acoesProcesso(l, function () { carregar(); }); }, 'Nenhum registro encontrado.', { campo: ordem, dir: dir, aoOrdenar: function (c, d) { ordem = c; dir = d; page = 1; carregar(); } }), paginacao(r.pagination, function (p) { page = p; carregar(); })]);
    }).catch(function (e) { montar(tab, h('div', { class: 'aviso verm' }, e.message)); });
  }
  montar(area, [h('div', { class: 'cab-pagina' }, h('h1', null, 'Processos'), h('span', { class: 'esp' }),
    podeX('INCLUIR') && !App.todas ? h('button', { class: 'btn primario', type: 'button', onclick: function () { Pg.formProcesso(null, function (p) { App.rota = '#/processo/' + p.ID_PROCESSO; Principal.rotear(); }); } }, '+ Novo') : null,
    Imp.botao('Processos', function () { const t = !!App.todas; return api(t ? 'processo.listarTodas' : 'processo.listar', { filtros: f, opcoes: { page: 1000, pageSize: 25, termoBusca: termo, ordenarPor: ordem || undefined, direcao: ordem ? dir : undefined } }).then(function (r) { return { colunas: colsProc(t, true), linhas: r.data }; }); })),
    h('div', { class: 'filtros' }, h('div', { class: 'campo' }, h('label', null, 'Pesquisar'), campoBusca(busca)), h('div', { class: 'campo' }, h('label', null, 'Situação do processo'), enc),
      App.todas ? null : sel('Tipo', 'ID_TIPO_PROCESSO', 'TIPOS_PROCESSOS'), App.todas ? null : sel('Situação', 'ID_SITUACAO', 'SITUACOES_PROCESSO'), App.todas ? null : sel('Reclamante', 'ID_RECLAMANTE', 'RECLAMANTES'), App.todas ? null : sel('Advogado', 'ID_ADVOGADO_RESPONSAVEL', 'ADVOGADOS')), tab]);
  carregar();
  return area;
};

/** Itens do menu ⋮ de um processo (lista de processos): Movimentações, Editar, Petição, Encerrar/Reabrir e Excluir. */
Pg.acoesProcesso = function (p, depois) {
  const it = [h('a', { href: '#/processo/' + p.ID_PROCESSO, role: 'menuitem' }, 'Movimentações')];
  if (!p.ENCERRADO && podeX('ALTERAR')) it.push(h('button', { type: 'button', role: 'menuitem', onclick: function () { Pg.formProcesso(p, depois); } }, 'Editar'));
  it.push(h('button', { type: 'button', role: 'menuitem', onclick: function () { Pg.peticao(p); } }, 'Petição'));
  if (!p.ENCERRADO && podeX('ENCERRAR_PROCESSO')) it.push(h('button', { type: 'button', role: 'menuitem', onclick: function () { Pg.encerrar(p, depois); } }, 'Encerrar processo'));
  if (p.ENCERRADO && podeX('REABRIR_PROCESSO')) it.push(h('button', { type: 'button', role: 'menuitem', onclick: function () { Pg.reabrir(p, depois); } }, 'Reabrir processo'));
  if (!p.ENCERRADO && podeX('EXCLUIR_LOGICO')) it.push(h('button', { type: 'button', role: 'menuitem', class: 'perigo', onclick: function () {
    confirmar('Excluir (inativar) este processo? Os dados são preservados no histórico; o registro some das listas.', { justificativa: true, perigo: true, confirmarTexto: 'Excluir' }).then(function (j) {
      if (j) api('processo.inativar', { idProcesso: p.ID_PROCESSO, justificativa: j }).then(function () { toast('Processo excluído.', 'ok'); Refs.limpar(); depois(); }).catch(erro);
    });
  } }, 'Excluir'));
  return it;
};

Pg.formProcesso = function (proc, depois) {
  const edicao = !!proc;
  const campos = App.meta.camposProcesso.map(function (c) { return edicao && c.n === 'ID_SITUACAO' ? c : c; });
  modalFormulario(edicao ? 'Editar processo' : 'Novo processo', campos, proc || { DATA_ABERTURA: Fmt.hoje() }, function (v) {
    if (edicao) v.ID_PROCESSO = proc.ID_PROCESSO;
    return api('processo.salvar', { dados: v }).then(function (r) { toast('Processo salvo.', 'ok'); Refs.limpar(); if (depois) depois(r.processo); });
  }, { edicao: edicao });
};

Pg.processo = function (id) {
  const area = h('div', null, h('p', { class: 'vazio' }, 'Carregando…'));
  function carregar(aba) {
    api('processo.obter', { idProcesso: id }).then(function (r) {
      const p = r.processo, c = r.contagens;
      const dl = function (rot, val) { return [h('dt', null, rot), h('dd', null, val === '' || val === undefined ? '—' : val)]; };
      const cab = h('div', { class: 'cartao' },
        h('div', { class: 'cab-pagina' }, h('h1', null, 'Processo ' + (p.NUMERO_PROCESSO || p.ID_PROCESSO)), selo(p.SITUACAO, p.ENCERRADO ? 'verm' : 'azul'), h('span', { class: 'esp' }),
          h('a', { class: 'btn', href: '#/processos' }, '‹ Processos')),
        p.ENCERRADO ? h('div', { class: 'aviso' }, 'Processo encerrado em ' + Fmt.data(p.DATA_FIM) + ' — registros bloqueados para edição. Desfecho: ' + (p.DESFECHO || '—') + '.') : null,
        h('dl', { class: 'resumo-grade' }, dl('Tipo', p.TIPO_PROCESSO), dl('Reclamante', p.RECLAMANTE), dl('Advogado responsável', p.ADVOGADO_RESPONSAVEL), dl('Abertura', Fmt.data(p.DATA_ABERTURA)), dl('Duração', p.DURACAO), dl('Instância', p.INSTANCIA_ATUAL),
          dl('Vara / Tribunal', [p.VARA_TRABALHISTA, p.TRIBUNAL].filter(Boolean).join(' — ')), dl('Valor da causa', Fmt.moeda(p.VALOR_CAUSA)), dl('Condenação', Fmt.moeda(p.VALOR_CONDENACAO)), dl('Acordo', Fmt.moeda(p.VALOR_ACORDO)),
          podeX('ACESSAR_FINANCEIRO') ? [dl('Pago', Fmt.moeda(p.VALOR_PAGO)), dl('Custas', Fmt.moeda(p.VALOR_CUSTAS)), dl('Total do processo', Fmt.moeda(p.VALOR_TOTAL_PROCESSO))] : null),
        h('p', null, h('strong', null, 'Causa: '), p.DESCRICAO_CAUSA));
      const opc = { idProcesso: id, semTitulo: true, aoAlterar: function () { /* mantém aba */ } };
      const itens = [
        { id: 'resumo', rotulo: 'Resumo', render: function () { return Pg.resumoProcesso(p, c); } },
        { id: 'mov', rotulo: 'Movimentações (' + c.movimentacoes + ')', render: function () { return Pg.movimentacoes(id, p.ENCERRADO); } },
        { id: 'aud', rotulo: 'Audiências (' + c.audiencias + ')', render: function () { return Cad.pagina('AUDIENCIAS', opc); } },
        { id: 'prz', rotulo: 'Prazos (' + c.prazosAbertos + ')', render: function () { return Cad.pagina('PRAZOS', opc); } },
        { id: 'part', rotulo: 'Participantes (' + c.participantes + ')', render: function () { return Cad.pagina('RESPONSAVEIS', opc); } },
        { id: 'causas', rotulo: 'Pedidos / verbas', render: function () { return Cad.pagina('CAUSAS', opc); } }
      ];
      if (podeX('ACESSAR_FINANCEIRO')) itens.push(
        { id: 'pag', rotulo: 'Pagamentos', render: function () { return Cad.pagina('PAGAMENTOS', opc); } },
        { id: 'cust', rotulo: 'Custas', render: function () { return Cad.pagina('CUSTAS_PROCESSUAIS', opc); } },
        { id: 'pen', rotulo: 'Penhoras', render: function () { return Cad.pagina('PENHORAS', opc); } },
        { id: 'rat', rotulo: 'Rateios', render: function () { return Pg.rateios(id, p.ENCERRADO); } });
      itens.push({ id: 'doc', rotulo: 'Documentos (' + c.documentos + ')', render: function () { return Pg.documentos(id, p.ENCERRADO); } });
      montar(area, [cab, abas(itens, aba || 'resumo')]);
    }).catch(function (e) { montar(area, h('div', { class: 'aviso verm' }, e.message)); });
  }
  carregar('resumo');
  return area;
};

Pg.resumoProcesso = function (p, c) {
  const kv = [['Movimentações', c.movimentacoes], ['Audiências', c.audiencias], ['Prazos em aberto', c.prazosAbertos], ['Documentos', c.documentos], ['Participantes', c.participantes]];
  return h('div', null, h('div', { class: 'grade-kpi' }, kv.map(function (x) { return h('div', { class: 'kpi' }, h('div', { class: 'v' }, x[1]), h('div', { class: 'r' }, x[0])); })),
    p.OBSERVACOES ? h('div', { class: 'cartao' }, h('h3', null, 'Observações'), h('p', null, p.OBSERVACOES)) : null);
};

/* --------------- Petição a partir de modelo (preenchida com os dados do processo) --------------- */
Pg.peticao = function (p) {
  const sel = h('select', { 'aria-label': 'Modelo de petição' }), aviso = h('div'), lista = h('details', { class: 'campos-modelo' });
  const ed = Editor.criar({ rotulo: 'Texto da petição' }), edBox = h('div', { class: 'cartao', hidden: true }, h('p', { class: 'dica' }, 'O texto abaixo pode ser corrigido e complementado antes de imprimir; use a barra para fonte, negrito, alinhamento e caixa alta.'), ed.el);
  ed.area.classList.add('folha-previa');
  const pend = h('div', { class: 'cartao', hidden: true });
  const btnGerar = h('button', { class: 'btn primario', type: 'button' }, 'Gerar'), btnImp = h('button', { class: 'btn btn-icone', type: 'button', disabled: true, title: 'Imprimir', 'aria-label': 'Imprimir' }, svgIcone(['M6 9V2h12v7', 'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2', 'M6 14h12v8H6z'], 'ico-btn', 20));
  const corpo = h('div', null, h('div', { class: 'msg-carregando' }, 'Carregando modelos…'));
  function conferir() {
    const faltam = (ed.area.textContent.match(/\{\{[A-Z0-9_]+\}\}/g) || []).filter(function (x, i, a) { return a.indexOf(x) === i; });
    montar(aviso, faltam.length ? h('div', { class: 'ambar-aviso' }, 'Ainda há campos sem preenchimento no texto: ' + faltam.join(', ') + '.') : null);
  }
  ed.area.addEventListener('input', conferir);
  function imprimir() { Imp.folha(Editor.limpar(ed.area.innerHTML), { esq: 3, dir: 2, sup: 2.5, inf: 2.5, papel: 'A4' }); }
  btnImp.onclick = imprimir;
  btnGerar.onclick = function () {
    if (!sel.value) return;
    btnGerar.disabled = true; aviso.textContent = '';
    api('modelo.gerar', { idProcesso: p.ID_PROCESSO, idModelo: sel.value }).then(function (r) {
      btnGerar.disabled = false; ed.set(r.html || r.texto); edBox.hidden = false; btnImp.disabled = false;
      if (r.pendentes && r.pendentes.length) {
        pend.hidden = false;
        montar(pend, [h('h3', null, 'Campos para completar'), h('p', { class: 'dica' }, 'Estes dados não constam no processo. Preencha o que for necessário; o texto é atualizado na hora (ou edite direto no texto).'),
          h('div', { class: 'grade-form' }, r.pendentes.map(function (x) {
            return h('div', { class: 'campo' }, h('label', null, x.rotulo), h('input', { type: 'text', 'aria-label': x.rotulo, placeholder: '{{' + x.campo + '}}', oninput: function (ev) {
              Array.prototype.forEach.call(ed.area.querySelectorAll('span[data-campo="' + x.campo + '"]'), function (sp) { let alvo = sp; while (alvo.firstElementChild) alvo = alvo.firstElementChild; alvo.textContent = ev.target.value || '{{' + x.campo + '}}'; });
              conferir();
            } }));
          }))]);
      } else { pend.hidden = true; montar(pend, []); }
      conferir();
    }).catch(function (e) { btnGerar.disabled = false; erro(e); });
  };
  api('modelo.listar', { idProcesso: p.ID_PROCESSO }).then(function (r) {
    if (!r.modelos.length) {
      montar(corpo, h('div', { class: 'aviso' }, 'Não há modelo de petição ativo para este tipo de processo (' + (p.TIPO_PROCESSO || '') + '). Cadastre em Tabelas auxiliares → Modelos de petição.'));
      return;
    }
    r.modelos.forEach(function (m) { sel.appendChild(h('option', { value: m.ID_MODELO }, m.TITULO + (m.doTipo ? '' : ' (modelo geral)'))); });
    lista.appendChild(h('summary', null, 'Campos disponíveis nos modelos'));
    lista.appendChild(h('ul', null, r.campos.map(function (c) { return h('li', null, h('code', null, '{{' + c.campo + '}}'), ' — ' + c.rotulo); })));
    montar(corpo, [h('p', { class: 'dica' }, 'O modelo é preenchido com os dados deste processo, do reclamante, do advogado e da empresa. Revise e, se precisar, edite o texto antes de imprimir.'),
      h('div', { class: 'campo' }, h('label', null, 'Modelo'), sel), h('div', { class: 'linha-botoes esq' }, btnGerar, btnImp), pend, aviso, edBox, lista]);
  }).catch(function (e) { montar(corpo, h('div', { class: 'aviso verm' }, e.message)); });
  modal({ titulo: 'Petição — processo ' + (p.NUMERO_PROCESSO || p.ID_PROCESSO), subtitulo: 'Escolha um modelo para preencher com os dados do processo.', icone: ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z', 'M14 2v6h6', 'M8 13h8', 'M8 17h8'], corpo: [corpo], largo: true, botoes: [{ texto: 'Fechar' }] });
};

Pg.encerrar = function (p, depois) {
  api('processo.conferencia', { idProcesso: p.ID_PROCESSO }).then(function (conf) {
    const ehAdmin = App.estado.adminGeral || podeX('GERENCIAR_USUARIOS');
    const desf = h('select', null, h('option', { value: '' }, '— selecione —'));
    Refs.carregar('DESFECHOS').then(function (l) { l.filter(function (i) { return i.ativo; }).forEach(function (i) { desf.appendChild(h('option', { value: i.id }, i.rotulo)); }); });
    const parecer = h('textarea', { placeholder: 'Parecer final (mínimo 10 caracteres)' });
    const exito = h('input', { type: 'number', min: 0, max: 100, step: '0.01' });
    const data = h('input', { type: 'date', value: Fmt.hoje() });
    const motivo = h('input', { type: 'text', maxlength: 300 });
    const forcar = h('input', { type: 'checkbox' }); const just = h('textarea', { placeholder: 'Justificativa do encerramento com pendências (mínimo 10 caracteres)' });
    const bloqueios = (conf.bloqueios || []).map(function (b) { return h('li', null, b); });
    const avisos = [].concat(conf.pendenciasFinanceiras || [], conf.pendenciasProcessuais || []).map(function (b) { return h('li', null, String(b)); });
    modal({
      titulo: 'Encerrar processo ' + (p.NUMERO_PROCESSO || p.ID_PROCESSO),
      corpo: [
        conf.podeEncerrar ? h('div', { class: 'aviso ok' }, 'Conferência concluída: nenhuma pendência bloqueante.') : h('div', { class: 'aviso verm' }, h('strong', null, 'Pendências que bloqueiam o encerramento:'), h('ul', null, bloqueios)),
        avisos.length ? h('div', { class: 'aviso' }, h('strong', null, 'Pendências informativas:'), h('ul', null, avisos)) : null,
        h('div', { class: 'grade-form' }, h('div', { class: 'campo' }, h('label', { class: 'req' }, 'Desfecho'), desf), h('div', { class: 'campo' }, h('label', null, 'Data do encerramento'), data), h('div', { class: 'campo' }, h('label', null, 'Percentual de êxito (%)'), exito), h('div', { class: 'campo' }, h('label', null, 'Motivo'), motivo)),
        h('div', { class: 'campo' }, h('label', { class: 'req' }, 'Parecer final'), parecer),
        !conf.podeEncerrar && ehAdmin ? h('div', null, h('label', { style: { fontWeight: 400 } }, forcar, ' Encerrar mesmo com pendências (somente administradores)'), just) : null],
      botoes: [{ texto: 'Cancelar' }, { texto: 'Encerrar processo', classe: 'primario', fecha: false, acao: function (btn, fechar) {
        btn.disabled = true;
        api('processo.encerrar', { dados: { ID_PROCESSO: p.ID_PROCESSO, ID_DESFECHO: desf.value, PARECER_FINAL: parecer.value, PERCENTUAL_EXITO: exito.value, DATA_ENCERRAMENTO: data.value, MOTIVO_ENCERRAMENTO: motivo.value, FORCAR: forcar.checked, JUSTIFICATIVA_FORCADA: just.value } })
          .then(function () { toast('Processo encerrado.', 'ok'); fechar(); if (depois) depois(); }).catch(function (e) { btn.disabled = false; erro(e); });
        return { then: true };
      } }]
    });
  }).catch(erro);
};

Pg.reabrir = function (p, depois) {
  const sit = h('select', null, h('option', { value: '' }, '— situação após reabertura —'));
  Refs.carregar('SITUACOES_PROCESSO').then(function (l) { l.filter(function (i) { return i.ativo && !/^(encerrado|arquivado definitivamente)$/i.test(i.rotulo); }).forEach(function (i) { sit.appendChild(h('option', { value: i.id }, i.rotulo)); }); });
  const just = h('textarea', { placeholder: 'Justificativa da reabertura (mínimo 5 caracteres)' });
  modal({ titulo: 'Reabrir processo', estreito: true, corpo: [h('div', { class: 'campo' }, h('label', { class: 'req' }, 'Nova situação'), sit), h('div', { class: 'campo' }, h('label', { class: 'req' }, 'Justificativa'), just)],
    botoes: [{ texto: 'Cancelar' }, { texto: 'Reabrir', classe: 'primario', fecha: false, acao: function (btn, fechar) {
      btn.disabled = true;
      api('processo.reabrir', { idProcesso: p.ID_PROCESSO, idSituacao: sit.value, justificativa: just.value }).then(function () { toast('Processo reaberto.', 'ok'); fechar(); if (depois) depois(); }).catch(function (e) { btn.disabled = false; erro(e); });
      return { then: true };
    } }] });
};

/* ------------------------------ Movimentações ------------------------------ */
Pg.movimentacoes = function (idProcesso, encerrado) {
  const area = h('div'), tab = h('div'); let page = 1, termo = '';
  const busca = h('input', { type: 'text', placeholder: 'Buscar na descrição…', 'aria-label': 'Buscar', onkeydown: function (e) { if (e.key === 'Enter') { termo = busca.value; page = 1; carregar(); } } });
  function carregar() {
    if (!tab.firstChild && !document.querySelector('.carga-pagina')) montar(tab, cargaPagina());
    api('mov.listar', { filtros: idProcesso ? { ID_PROCESSO: idProcesso } : {}, opcoes: { page: page, pageSize: 25, termoBusca: termo } }).then(function (r) {
      const cols = [{ k: 'DATA_MOVIMENTACAO', r: 'Data', t: 'data', cls: 'c-data' }].concat(idProcesso ? [] : [{ k: 'NUMERO_PROCESSO', r: 'Processo', cls: 'c-tipo', fmt: function (v, l) { return h('a', { href: '#/processo/' + l.ID_PROCESSO }, v); } }]).concat([
        { k: 'TIPO_MOVIMENTACAO', r: 'Tipo', cls: 'c-tit' }, { k: 'DESCRICAO', r: 'Descrição', cls: 'c-desc' }, { k: 'RESPONSAVEL', r: 'Responsável', cls: 'c-outro' }, { k: 'PRAZO', r: 'Prazo', t: 'data', cls: 'c-outro' },
        { k: 'STATUS_MOVIMENTACAO', r: 'Situação', fmt: function (v) { return selo(v, v === 'CANCELADA' ? 'verm' : 'azul'); } }]);
      montar(tab, [tabela(cols, r.data, function (l) {
        const livre = !encerrado && l.STATUS_MOVIMENTACAO !== 'CANCELADA' && ['Abertura', 'Encerramento'].indexOf(l.TIPO_MOVIMENTACAO) < 0;
        const bEditar = podeX('ALTERAR') && livre ? h('button', { class: 'btn mini', type: 'button', onclick: function () { editar(l); } }, 'Editar') : null;
        const bCancelar = podeX('EXCLUIR_LOGICO') && !encerrado && l.STATUS_MOVIMENTACAO !== 'CANCELADA' && ['Abertura', 'Encerramento'].indexOf(l.TIPO_MOVIMENTACAO) < 0
          ? h('button', { class: 'btn mini perigo', type: 'button', onclick: function () { confirmar('Cancelar esta movimentação? Ela permanece no histórico como cancelada.', { justificativa: true, perigo: true }).then(function (j) { if (j) api('mov.cancelar', { id: l.ID_MOVIMENTACAO, justificativa: j }).then(function () { toast('Movimentação cancelada.', 'ok'); carregar(); }).catch(erro); }); } }, 'Cancelar') : null;
        return [bEditar, bCancelar].filter(Boolean);
      }), paginacao(r.pagination, function (p) { page = p; carregar(); })]);
    }).catch(function (e) { montar(tab, h('div', { class: 'aviso verm' }, e.message)); });
  }
  function editar(l) {
    const campos = [
      { n: 'TIPO_MOVIMENTACAO', r: 'Tipo', t: 'lista', obrig: true, opcoes: App.meta.listas.TIPO_MOVIMENTACAO.filter(function (t) { return t !== 'Abertura' && t !== 'Encerramento'; }) },
      { n: 'DATA_MOVIMENTACAO', r: 'Data', t: 'data' }, { n: 'DESCRICAO', r: 'Descrição', t: 'textolongo', obrig: true }, { n: 'PARECER', r: 'Parecer', t: 'textolongo' },
      { n: 'PROVIDENCIA_NECESSARIA', r: 'Providência necessária', t: 'texto', max: 300 }, { n: 'DATA_PROXIMA_ACAO', r: 'Próxima ação', t: 'data' }, { n: 'PRAZO', r: 'Prazo', t: 'data' },
      { n: 'RESPONSAVEL', r: 'Responsável', t: 'texto', max: 150 }];
    modalFormulario('Editar movimentação', campos, l, function (v) {
      return api('mov.editar', { id: l.ID_MOVIMENTACAO, dados: v }).then(function () { toast('Movimentação atualizada.', 'ok'); carregar(); });
    }, {});
  }
  function colsMov(texto) {
    return [{ k: 'DATA_MOVIMENTACAO', r: 'Data', t: 'data' }].concat(idProcesso ? [] : [{ k: 'NUMERO_PROCESSO', r: 'Processo' }]).concat([
      { k: 'TIPO_MOVIMENTACAO', r: 'Tipo' }, { k: 'DESCRICAO', r: 'Descrição' }, { k: 'RESPONSAVEL', r: 'Responsável' }, { k: 'PRAZO', r: 'Prazo', t: 'data' }, { k: 'STATUS_MOVIMENTACAO', r: 'Situação' }]);
  }
  function novo() {
    const campos = [
      idProcesso ? null : { n: 'ID_PROCESSO', r: 'Processo', t: 'ref', ref: 'PROCESSOS', obrig: true },
      { n: 'TIPO_MOVIMENTACAO', r: 'Tipo', t: 'lista', obrig: true, opcoes: App.meta.listas.TIPO_MOVIMENTACAO.filter(function (t) { return t !== 'Abertura' && t !== 'Encerramento'; }) },
      { n: 'DATA_MOVIMENTACAO', r: 'Data', t: 'data', def: Fmt.hoje() }, { n: 'DESCRICAO', r: 'Descrição', t: 'textolongo', obrig: true }, { n: 'PARECER', r: 'Parecer', t: 'textolongo' },
      { n: 'PROVIDENCIA_NECESSARIA', r: 'Providência necessária', t: 'texto', max: 300 }, { n: 'DATA_PROXIMA_ACAO', r: 'Próxima ação', t: 'data' }, { n: 'PRAZO', r: 'Prazo', t: 'data' },
      { n: 'RESPONSAVEL', r: 'Responsável', t: 'texto', max: 150 },
      podeX('ALTERAR') ? { n: 'NOVA_SITUACAO', r: 'Alterar situação do processo para', t: 'ref', ref: 'SITUACOES_PROCESSO' } : null
    ].filter(Boolean);
    modalFormulario('Registrar movimentação', campos, {}, function (v) {
      if (idProcesso) v.ID_PROCESSO = idProcesso;
      return api('mov.registrar', { dados: v }).then(function () { toast('Movimentação registrada.', 'ok'); carregar(); });
    }, {});
  }
  montar(area, [h('div', { class: 'cab-pagina' }, idProcesso ? null : h('h1', null, 'Movimentações'), h('span', { class: 'esp' }), podeX('INCLUIR') && !encerrado ? h('button', { class: 'btn primario', type: 'button', onclick: novo }, '+ Novo') : null, Imp.botao('Movimentações', function () { return api('mov.listar', { filtros: idProcesso ? { ID_PROCESSO: idProcesso } : {}, opcoes: { page: 1000, pageSize: 25, termoBusca: termo } }).then(function (r) { return { colunas: colsMov(), linhas: r.data }; }); })),
    h('div', { class: 'filtros' }, h('div', { class: 'campo' }, campoBusca(busca))), tab]);
  carregar();
  return area;
};

/* ------------------------------- Audiências -------------------------------- */
Pg.audiencias = function () {
  const area = h('div'), alvo = h('div');
  let modo = 'lista'; let ref = new Date(); ref.setDate(1);
  function lista() { return Cad.pagina('AUDIENCIAS', { titulo: 'Audiências', extras: botaoModo() }); }
  function botaoModo() { return h('button', { class: 'btn btn-icone', type: 'button', 'aria-label': modo === 'lista' ? 'Ver calendário' : 'Ver lista', title: modo === 'lista' ? 'Ver calendário' : 'Ver lista', onclick: function () { modo = modo === 'lista' ? 'cal' : 'lista'; render(); } },
    svgIcone(modo === 'lista' ? ['M19 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z', 'M16 2v4', 'M8 2v4', 'M3 10h18'] : ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'], 'ico-btn', 20)); }
  function calendario() {
    const cont = h('div'); const ano = ref.getFullYear(), mes = ref.getMonth();
    const ini = Fmt.hoje().substring(0, 0) + ano + '-' + String(mes + 1).padStart(2, '0') + '-01';
    const fim = ano + '-' + String(mes + 1).padStart(2, '0') + '-' + String(new Date(ano, mes + 1, 0).getDate()).padStart(2, '0');
    api('cadastro.listar', { entidade: 'AUDIENCIAS', filtros: { DATA_INICIAL: ini, DATA_FINAL: fim }, opcoes: { pageSize: 200 } }).then(function (r) {
      const grade = h('div', { class: 'cal' });
      ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].forEach(function (d) { grade.appendChild(h('div', { class: 'dh' }, d)); });
      const primeiro = new Date(ano, mes, 1).getDay(), dias = new Date(ano, mes + 1, 0).getDate(), hoje = Fmt.hoje();
      for (let i = 0; i < primeiro; i++) grade.appendChild(h('div', { class: 'dia fora' }));
      for (let d = 1; d <= dias; d++) {
        const iso = ano + '-' + String(mes + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        const evs = r.data.filter(function (a) { return String(a.DATA_AUDIENCIA).substring(0, 10) === iso; });
        grade.appendChild(h('div', { class: 'dia' + (iso === hoje ? ' hoje' : '') }, h('strong', null, d), evs.map(function (a) {
          return h('a', { class: 'ev' + (a.STATUS === 'REALIZADA' ? ' real' : a.STATUS === 'CANCELADA' ? ' canc' : ''), href: '#/processo/' + a.ID_PROCESSO, title: a.TIPO_AUDIENCIA + ' — ' + (a.NUMERO_PROCESSO || '') }, (a.HORA_AUDIENCIA || '') + ' ' + a.TIPO_AUDIENCIA);
        })));
      }
      montar(cont, [h('div', { class: 'cab-pagina' }, h('button', { class: 'btn', type: 'button', onclick: function () { ref = new Date(ano, mes - 1, 1); render(); } }, '‹'), h('h2', { style: { margin: 0 } }, ref.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })), h('button', { class: 'btn', type: 'button', onclick: function () { ref = new Date(ano, mes + 1, 1); render(); } }, '›'), h('span', { class: 'esp' }), botaoModo()), grade]);
    }).catch(function (e) { montar(cont, h('div', { class: 'aviso verm' }, e.message)); });
    return cont;
  }
  function render() { montar(alvo, modo === 'lista' ? lista() : calendario()); }
  montar(area, alvo); render();
  return area;
};

/* -------------------------------- Financeiro ------------------------------- */
Pg.financeiro = function () {
  const area = h('div', null, h('div', { class: 'cab-pagina' }, h('h1', null, 'Financeiro')));
  const resumo = h('div', { class: 'grade-kpi' });
  api('fin.resumo', {}).then(function (r) {
    const k = [['Total pago', r.totalPago], ['Pendente', r.totalPendente], ['Vencido', r.totalVencido], ['Custas', r.totalCustas], ['Bloqueado (penhoras)', r.totalBloqueado], ['Liberado', r.totalLiberado], ['Transferido', r.totalTransferido], ['Saldo remanescente', r.totalRemanescente]];
    montar(resumo, k.map(function (x) { return h('div', { class: 'kpi' + (x[0] === 'Vencido' && x[1] > 0 ? ' alerta' : '') }, h('div', { class: 'v' }, Fmt.moeda(x[1])), h('div', { class: 'r' }, x[0])); }));
  }).catch(function (e) { montar(resumo, h('div', { class: 'aviso verm' }, e.message)); });
  anexar(area, [resumo, abas([
    { id: 'pag', rotulo: 'Pagamentos', render: function () { return Cad.pagina('PAGAMENTOS', { semTitulo: true }); } },
    { id: 'cust', rotulo: 'Custas processuais', render: function () { return Cad.pagina('CUSTAS_PROCESSUAIS', { semTitulo: true }); } },
    { id: 'pen', rotulo: 'Penhoras e bloqueios', render: function () { return Cad.pagina('PENHORAS', { semTitulo: true }); } }], 'pag')]);
  return area;
};

/* ---------------------------------- Rateios --------------------------------- */
Pg.rateios = function (idProcesso, encerrado) {
  const area = h('div'), lista = h('div');
  function carregar() {
    api('rateio.listar', { idProcesso: idProcesso }).then(function (r) {
      montar(lista, r.grupos.length ? r.grupos.map(function (g) {
        const soma = g.itens.reduce(function (a, i) { return a + Number(i.VALOR); }, 0), pct = g.itens.reduce(function (a, i) { return a + Number(i.PERCENTUAL); }, 0);
        const temPago = g.itens.some(function (i) { return i.STATUS_PAGAMENTO === 'Pago'; });
        return h('div', { class: 'cartao' }, h('div', { class: 'cab-pagina' }, h('h3', { style: { margin: 0 } }, 'Rateio ' + g.tipo + ' — base ' + Fmt.moeda(g.valorBase)), selo(pct.toFixed(2) + '% • ' + Fmt.moeda(soma), Math.abs(pct - 100) < 0.005 ? 'verde' : 'ambar'), h('span', { class: 'esp' }),
          !encerrado && !temPago && podeX('ALTERAR') ? h('button', { class: 'btn mini', type: 'button', onclick: function () { Pg.formRateio(idProcesso, g, carregar); } }, 'Refazer') : null,
          !encerrado && !temPago && podeX('EXCLUIR_LOGICO') ? h('button', { class: 'btn mini perigo', type: 'button', onclick: function () { confirmar('Cancelar este rateio?', { justificativa: true, perigo: true }).then(function (j) { if (j) api('rateio.cancelar', { idProcesso: idProcesso, grupo: g.grupo, justificativa: j }).then(function () { toast('Rateio cancelado.', 'ok'); carregar(); }).catch(erro); }); } }, 'Cancelar') : null),
          tabela([{ k: 'BENEFICIARIO', r: 'Beneficiário' }, { k: 'TIPO_BENEFICIARIO', r: 'Tipo' }, { k: 'PERCENTUAL', r: '%', t: 'numero' }, { k: 'VALOR', r: 'Valor', t: 'moeda' }, { k: 'STATUS_PAGAMENTO', r: 'Pagamento', fmt: function (v) { return selo(v, corStatus(v)); } }, { k: 'DATA_PAGAMENTO', r: 'Pago em', t: 'data' }], g.itens,
            function (i) { return i.STATUS_PAGAMENTO === 'Pendente' && !encerrado && podeX('ALTERAR') ? h('button', { class: 'btn mini', type: 'button', onclick: function () { api('rateio.baixar', { id: i.ID_RATEIO }).then(function () { toast('Pagamento registrado.', 'ok'); carregar(); }).catch(erro); } }, 'Baixar') : null; }));
      }) : h('p', { class: 'vazio' }, 'Nenhum rateio cadastrado.'));
    }).catch(function (e) { montar(lista, h('div', { class: 'aviso verm' }, e.message)); });
  }
  montar(area, [h('div', { class: 'cab-pagina' }, h('span', { class: 'esp' }), !encerrado && podeX('INCLUIR') ? h('button', { class: 'btn primario', type: 'button', onclick: function () { Pg.formRateio(idProcesso, null, carregar); } }, '+ Novo') : null), lista]);
  carregar();
  return area;
};

Pg.formRateio = function (idProcesso, grupo, depois) {
  const tipo = h('select', null, h('option', { value: 'Integral' }, 'Integral (100%)'), h('option', { value: 'Parcial' }, 'Parcial'));
  const base = h('input', { type: 'number', step: '0.01', value: grupo ? grupo.valorBase : '' });
  const linhas = h('div'); const resumo = h('div', { class: 'aviso' });
  const itens = [];
  if (grupo) tipo.value = grupo.tipo;
  function addLinha(i) {
    const r = { nome: h('input', { type: 'text', placeholder: 'Beneficiário', maxlength: 150, value: i ? i.BENEFICIARIO : '' }), tb: h('select', null, App.meta.listas.TIPO_BENEFICIARIO.map(function (t) { return h('option', { value: t }, t); })), pct: h('input', { type: 'number', step: '0.01', placeholder: '%', value: i ? i.PERCENTUAL : '' }) };
    if (i) r.tb.value = i.TIPO_BENEFICIARIO;
    r.pct.addEventListener('input', total);
    const linha = h('div', { class: 'grade-form' }, h('div', { class: 'campo' }, r.nome), h('div', { class: 'campo' }, r.tb), h('div', { class: 'campo' }, r.pct), h('div', { class: 'campo' }, h('button', { class: 'btn mini perigo', type: 'button', onclick: function () { linhas.removeChild(linha); itens.splice(itens.indexOf(r), 1); total(); } }, 'Remover')));
    itens.push(r); linhas.appendChild(linha); total();
  }
  function total() {
    const s = itens.reduce(function (a, r) { return a + (Number(r.pct.value) || 0); }, 0);
    resumo.className = 'aviso' + (Math.abs(s - 100) < 0.005 ? ' ok' : tipo.value === 'Integral' || s > 100 ? ' verm' : '');
    resumo.textContent = 'Soma dos percentuais: ' + s.toFixed(2) + '%' + (tipo.value === 'Integral' ? ' (deve ser 100%)' : ' (máximo 100%)');
  }
  tipo.addEventListener('change', total);
  if (grupo) grupo.itens.forEach(addLinha); else { addLinha(); addLinha(); }
  modal({ titulo: grupo ? 'Refazer rateio' : 'Novo rateio',
    corpo: [h('div', { class: 'grade-form' }, h('div', { class: 'campo' }, h('label', null, 'Tipo'), tipo), h('div', { class: 'campo' }, h('label', { class: 'req' }, 'Valor base (R$)'), base)), h('h3', null, 'Beneficiários'), linhas, h('button', { class: 'btn mini', type: 'button', onclick: function () { addLinha(); } }, '+ Beneficiário'), resumo],
    botoes: [{ texto: 'Cancelar' }, { texto: 'Salvar rateio', classe: 'primario', fecha: false, acao: function (btn, fechar) {
      btn.disabled = true;
      const d = { ID_PROCESSO: idProcesso, TIPO_RATEIO: tipo.value, VALOR_BASE: base.value, itens: itens.map(function (r) { return { BENEFICIARIO: r.nome.value, TIPO_BENEFICIARIO: r.tb.value, PERCENTUAL: r.pct.value }; }) };
      if (grupo) d.GRUPO_RATEIO = grupo.grupo;
      api('rateio.salvar', { dados: d }).then(function () { toast('Rateio salvo.', 'ok'); fechar(); depois(); }).catch(function (e) { btn.disabled = false; erro(e); });
      return { then: true };
    } }] });
};

/* -------------------------------- Documentos -------------------------------- */
Pg.documentos = function (idProcesso, encerrado) {
  const area = h('div'), tab = h('div'); let page = 1, termo = '';
  const busca = h('input', { type: 'text', placeholder: 'Buscar por nome…', 'aria-label': 'Buscar', onkeydown: function (e) { if (e.key === 'Enter') { termo = busca.value; page = 1; carregar(); } } });
  function carregar() {
    if (!tab.firstChild && !document.querySelector('.carga-pagina')) montar(tab, cargaPagina());
    api('doc.listar', { filtros: idProcesso ? { ID_PROCESSO: idProcesso } : {}, opcoes: { page: page, pageSize: 25, termoBusca: termo } }).then(function (r) {
      montar(tab, [tabela([{ k: 'NOME_DOCUMENTO', r: 'Documento' }, { k: 'TIPO_DOCUMENTO', r: 'Tipo' }, { k: 'DATA_UPLOAD', r: 'Enviado em', fmt: function (v) { return Fmt.dataHora(v); } }, { k: 'USUARIO_UPLOAD', r: 'Enviado por' }, { k: 'OBSERVACOES', r: 'Observações' }], r.data, function (d) {
        return [h('button', { class: 'btn mini', type: 'button', onclick: function () { document.body.appendChild(cargaPagina()); api('doc.baixar', { id: d.ID_DOCUMENTO }).then(function (x) { visualizarDocumento(x); }).catch(erro); } }, 'Visualizar'),
          h('button', { class: 'btn mini', type: 'button', onclick: function () { document.body.appendChild(cargaPagina()); api('doc.baixar', { id: d.ID_DOCUMENTO }).then(function (x) { baixarBase64(x.nome, x.mimeType, x.base64); }).catch(erro); } }, 'Baixar'),
          podeX('EXCLUIR_LOGICO') && !encerrado ? h('button', { class: 'btn mini perigo', type: 'button', onclick: function () { confirmar('Inativar este documento? O arquivo é mantido no Drive.', { justificativa: true, perigo: true }).then(function (j) { if (j) api('doc.inativar', { id: d.ID_DOCUMENTO, justificativa: j }).then(function () { toast('Documento inativado.', 'ok'); carregar(); }).catch(erro); }); } }, 'Inativar') : null];
      }), paginacao(r.pagination, function (p) { page = p; carregar(); })]);
    }).catch(function (e) { montar(tab, h('div', { class: 'aviso verm' }, e.message)); });
  }
    /** PDF desenhado com pdf.js (o visualizador nativo do navegador é bloqueado dentro do Apps Script). */
  function visorPdf(x) {
    const giro = cargaPagina(); document.body.appendChild(giro);
    const tirar = function () { if (giro.parentNode) giro.parentNode.removeChild(giro); };
    const caixa = h('div', { class: 'visor-pdf' });
    const falha = function () { tirar(); caixa.replaceChildren(h('p', { class: 'vazio' }, 'Não foi possível exibir este PDF aqui. Use "Baixar" para abri-lo no seu aparelho.')); };
    const base = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
    const carregar = window.pdfjsLib ? Promise.resolve() : new Promise(function (ok, no) {
      const sc = document.createElement('script'); sc.src = base + 'pdf.min.js'; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc);
    });
    carregar.then(function () {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js';
      const bin = atob(x.base64), dados = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) dados[i] = bin.charCodeAt(i);
      return window.pdfjsLib.getDocument({ data: dados }).promise;
    }).then(function (pdf) {
      caixa.replaceChildren();
      const largura = Math.max(280, (caixa.clientWidth || 700) - 16), total = Math.min(pdf.numPages, 40);
      let seq = Promise.resolve();
      for (let n = 1; n <= total; n++) seq = seq.then(function () { return pdf.getPage(n).then(function (pg) {
        const v1 = pg.getViewport({ scale: 1 }), esc = largura / v1.width, vp = pg.getViewport({ scale: esc * (window.devicePixelRatio || 1) });
        const cv = h('canvas', { class: 'visor-pag' }); cv.width = vp.width; cv.height = vp.height; cv.style.width = largura + 'px';
        caixa.appendChild(cv);
        return pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
      }); });
      seq = seq.then(tirar);
      if (pdf.numPages > total) seq = seq.then(function () { caixa.appendChild(h('p', { class: 'vazio' }, 'Exibindo as primeiras ' + total + ' páginas. Use "Baixar" para ver o restante.')); });
      return seq;
    }).catch(falha);
    return caixa;
  }
  /** Imprime só o conteúdo da pré-visualização (copia para uma área própria de impressão). */
  function imprimirVisor(corpo) {
    const area = h('div', { class: 'print-visor' });
    corpo.querySelectorAll('canvas').forEach(function (c) { const i = h('img', { src: c.toDataURL('image/png') }); area.appendChild(i); });
    corpo.querySelectorAll('img').forEach(function (i) { area.appendChild(i.cloneNode(true)); });
    corpo.querySelectorAll('pre').forEach(function (p) { area.appendChild(p.cloneNode(true)); });
    if (!area.childNodes.length) { toast('Nada para imprimir neste tipo de arquivo. Use "Baixar".', 'erro'); return; }
    document.body.appendChild(area); document.body.classList.add('imp-visor');
    const fim = function () { document.body.classList.remove('imp-visor'); if (area.parentNode) area.parentNode.removeChild(area); window.removeEventListener('afterprint', fim); };
    window.addEventListener('afterprint', fim);
    setTimeout(function () { window.print(); }, 100);
  }
  /** Pré-visualização do documento (PDF, imagem e texto); outros tipos oferecem só o download. */
  function visualizarDocumento(x) {
    const mime = String(x.mimeType || '').toLowerCase(), blob = blobDeBase64(x.base64, x.mimeType), url = URL.createObjectURL(blob);
    let corpo;
    if (mime === 'application/pdf') corpo = visorPdf(x);
    else if (mime.indexOf('image/') === 0) corpo = h('div', { class: 'visor-img' }, h('img', { src: url, alt: x.nome }));
    else if (mime.indexOf('text/') === 0) { const pre = h('pre', { class: 'visor-texto' }, ''); blob.text().then(function (t) { pre.textContent = t; }); corpo = pre; }
    else corpo = h('p', { class: 'vazio' }, 'Este tipo de arquivo não tem pré-visualização. Use "Baixar" para abri-lo no seu aparelho.');
    modal({ titulo: x.nome, subtitulo: 'Pré-visualização', largo: true, corpo: corpo, aoFechar: function () { URL.revokeObjectURL(url); },
      botoes: [{ texto: 'Imprimir', fecha: false, acao: function () { imprimirVisor(corpo); return { then: true }; } }, { texto: 'Baixar', classe: 'primario', fecha: false, acao: function () { baixarBase64(x.nome, x.mimeType, x.base64); return { then: true }; } }, { texto: 'Fechar' }] });
  }
  function enviar() {
    const campos = [idProcesso ? null : { n: 'ID_PROCESSO', r: 'Processo', t: 'ref', ref: 'PROCESSOS', obrig: true },
      { n: 'TIPO_DOCUMENTO', r: 'Tipo de documento', t: 'lista', obrig: true, opcoes: App.meta.listas.TIPO_DOCUMENTO }, { n: 'OBSERVACOES', r: 'Observações', t: 'textolongo' }].filter(Boolean);
    const f = formulario(campos, {}, {});
    const arq = h('input', { type: 'file', 'aria-label': 'Arquivo' });
    const barra = barraProgresso();
    modal({ titulo: 'Enviar documento', corpo: [f.el, h('div', { class: 'campo' }, h('label', { class: 'req' }, 'Arquivo (máx. 7 MB)'), arq, h('div', { class: 'dica' }, 'PDF, imagens, Office, texto, CSV e ZIP. Os arquivos ficam privados no Google Drive da empresa.'), barra.el)],
      botoes: [{ texto: 'Cancelar' }, { texto: 'Enviar', classe: 'primario', fecha: false, acao: function (btn, fechar) {
        const msg = f.validar(); if (msg) { toast(msg, 'erro'); return { then: true }; }
        if (!arq.files.length) { toast('Selecione um arquivo.', 'erro'); return { then: true }; }
        if (arq.files[0].size > 7 * 1024 * 1024) { toast('Arquivo maior que 7 MB.', 'erro'); return { then: true }; }
        btn.disabled = true; arq.disabled = true;
        const pr = barra, tam = arq.files[0].size;
        let est = null;
        const parar = function () { if (est) { clearInterval(est); est = null; } };
        pr.definir(0, 'Lendo o arquivo…');
        lerArquivoBase64(arq.files[0], function (c, t) { pr.definir(c / t * 15, 'Lendo o arquivo…'); }).then(function (b64) {
          const d = f.valores(); if (idProcesso) d.ID_PROCESSO = idProcesso; d.NOME_DOCUMENTO = arq.files[0].name; d.base64 = b64;
          pr.definir(15, 'Enviando para o Google Drive…');
          let medido = false;
          // fora do Apps Script o envio informa os bytes reais; dentro dele o navegador não informa, então a barra avança por estimativa
          if (emAppsScript()) { let pct = 15; est = setInterval(function () { pct += (92 - pct) * (tam > 2e6 ? 0.03 : 0.06); pr.definir(pct, 'Enviando para o Google Drive…'); }, 400); }
          const antes = App.silencioso; App.silencioso = true; // a barra substitui o círculo global
          try {
            return api('doc.enviar', { dados: d }, { progresso: function (c, t) { medido = true; const p = 15 + c / t * 75; if (c >= t) pr.definir(92, 'Salvando no Google Drive…'); else pr.definir(p, 'Enviando para o Google Drive…'); } });
          } finally { App.silencioso = antes; }
        }).then(function () { parar(); pr.definir(100, 'Concluído'); toast('Documento enviado.', 'ok'); setTimeout(function () { fechar(); carregar(); }, 350); }).catch(function (e) { parar(); btn.disabled = false; arq.disabled = false; barra.el.style.display = 'none'; erro(e); });
        return { then: true };
      } }] });
  }
  montar(area, [h('div', { class: 'cab-pagina' }, idProcesso ? null : h('h1', null, 'Documentos'), h('span', { class: 'esp' }), podeX('INCLUIR') && !encerrado ? h('button', { class: 'btn primario', type: 'button', onclick: enviar }, '+ Novo') : null,
    Imp.botao('Documentos', function () { return api('doc.listar', { filtros: idProcesso ? { ID_PROCESSO: idProcesso } : {}, opcoes: { page: 1000, pageSize: 25, termoBusca: termo } }).then(function (r) { return { colunas: [{ k: 'NOME_DOCUMENTO', r: 'Documento' }, { k: 'TIPO_DOCUMENTO', r: 'Tipo' }, { k: 'DATA_UPLOAD', r: 'Enviado em', fmt: function (v) { return Fmt.dataHora(v); } }, { k: 'USUARIO_UPLOAD', r: 'Enviado por' }, { k: 'OBSERVACOES', r: 'Observações' }], linhas: r.data }; }); })),
    h('div', { class: 'filtros' }, h('div', { class: 'campo' }, campoBusca(busca))), tab]);
  carregar();
  return area;
};

/* -------------------------------- Relatórios -------------------------------- */
Pg.relatorios = function () {
  const area = h('div', null, h('div', { class: 'cab-pagina' }, h('h1', null, 'Relatórios')));
  const sel = h('select', { 'aria-label': 'Relatório' }); const de = h('input', { type: 'date' }); const ate = h('input', { type: 'date' });
  const alvo = h('div'); let page = 1;
  function filtros() { return { DATA_INICIAL: de.value, DATA_FINAL: ate.value }; }
  function gerar() {
    api('rel.gerar', { id: sel.value, filtros: filtros(), opcoes: { page: page, pageSize: 50 } }).then(function (r) {
      montar(alvo, [h('div', { class: 'cab-pagina' }, h('h2', { style: { margin: 0 } }, r.nome), h('span', { class: 'esp' }),
        h('button', { class: 'btn', type: 'button', onclick: function () { exportar('PDF'); } }, 'Exportar PDF'), h('button', { class: 'btn', type: 'button', onclick: function () { exportar('EXCEL'); } }, 'Exportar Excel'), h('button', { class: 'btn', type: 'button', onclick: function () { window.print(); } }, 'Imprimir')),
        tabela(r.colunas.map(function (c) { return { k: c.k, r: c.r, t: c.t }; }), r.data), paginacao(r.pagination, function (p) { page = p; gerar(); })]);
    }).catch(function (e) { montar(alvo, h('div', { class: 'aviso verm' }, e.message)); });
  }
  function exportar(fmt) { api('rel.exportar', { id: sel.value, filtros: filtros(), formato: fmt }).then(function (x) { baixarBase64(x.nome, x.mimeType, x.base64); toast('Arquivo gerado.', 'ok'); }).catch(erro); }
  api('rel.catalogo').then(function (r) {
    r.relatorios.forEach(function (x, i) { sel.appendChild(h('option', { value: x.id }, (i + 1) + '. ' + x.nome)); });
    anexar(area, [h('div', { class: 'filtros' }, h('div', { class: 'campo', style: { maxWidth: '380px', flex: '2 1 280px' } }, h('label', null, 'Relatório'), sel), h('div', { class: 'campo' }, h('label', null, 'Período de'), de), h('div', { class: 'campo' }, h('label', null, 'até'), ate),
      h('button', { class: 'btn primario', type: 'button', onclick: function () { page = 1; gerar(); } }, 'Gerar')), alvo]);
  }).catch(function (e) { anexar(area, h('div', { class: 'aviso verm' }, e.message)); });
  return area;
};

/* --------------------------------- Auditoria -------------------------------- */
Pg.auditoria = function () {
  const area = h('div'), tab = h('div'); let page = 1;
  const ao = function () { let t = null; return function () { clearTimeout(t); t = setTimeout(function () { page = 1; carregar(); }, 350); }; }();
  const mod = h('input', { type: 'text', placeholder: 'Ex.: PROCESSOS', oninput: ao }), usr = h('input', { type: 'text', placeholder: 'e-mail', oninput: ao }), reg = h('input', { type: 'text', placeholder: 'ID do registro', oninput: ao });
  function carregar() {
    if (!tab.firstChild && !document.querySelector('.carga-pagina')) montar(tab, cargaPagina());
    api('auditoria.listar', { filtros: { MODULO: mod.value.trim(), USUARIO: usr.value.trim(), ID_REGISTRO: reg.value.trim() }, opcoes: { page: page, pageSize: 30 } }).then(function (r) {
      montar(tab, [tabela([{ k: 'DATA_HORA', r: 'Data/hora', fmt: Fmt.dataHora }, { k: 'MODULO', r: 'Módulo' }, { k: 'ID_REGISTRO', r: 'Registro' }, { k: 'ACAO', r: 'Ação', fmt: function (v) { return selo(String(v).replace(/_/g, ' '), 'azul'); } }, { k: 'USUARIO', r: 'Usuário' }, { k: 'JUSTIFICATIVA', r: 'Justificativa' }], r.data), paginacao(r.pagination, function (p) { page = p; carregar(); })]);
    }).catch(function (e) { montar(tab, h('div', { class: 'aviso verm' }, e.message)); });
  }
  montar(area, [h('div', { class: 'cab-pagina' }, h('h1', null, 'Histórico e auditoria')), h('div', { class: 'filtros' }, h('div', { class: 'campo' }, h('label', null, 'Módulo'), mod), h('div', { class: 'campo' }, h('label', null, 'Usuário'), usr), h('div', { class: 'campo' }, h('label', null, 'Registro'), reg)), tab]);
  carregar();
  return area;
};

