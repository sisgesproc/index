/**
 * SISPROC — JSLgpd: interface da LGPD (Lei 13.709/2018)
 * Política de Privacidade + aceite, painel do Encarregado (solicitações dos titulares,
 * consulta/exportação/anonimização, retenção, incidentes e aceites).
 * Todas as regras são validadas no servidor; aqui apenas a apresentação.
 */
const Lgpd = {
  corpoPolitica: function (pol) {
    const nos = [h('p', { class: 'dica' }, 'Versão ' + pol.versao + ' — atualizada em ' + Fmt.data(pol.atualizadaEm) + '.')];
    pol.secoes.forEach(function (s) {
      nos.push(h('h3', null, s.titulo));
      s.paragrafos.forEach(function (p) { nos.push(h('p', null, p)); });
    });
    return h('div', { class: 'politica' }, nos);
  },

  modalPolitica: function () {
    api('lgpd.politica').then(function (pol) {
      modal({ titulo: 'Política de Privacidade (LGPD)', corpo: Lgpd.corpoPolitica(pol), botoes: [{ texto: 'Fechar', classe: 'primario' }] });
    }).catch(erro);
  },

  /** Tela exibida após o login enquanto a política vigente não for aceita. */
  telaAceite: function () {
    const alvo = document.getElementById('app');
    montar(alvo, h('div', { class: 'login-wrap' }, h('div', { class: 'login-card larga' }, h('p', { class: 'dica' }, 'Carregando…'))));
    api('lgpd.politica').then(function (pol) {
      const marca = h('input', { type: 'checkbox', id: 'lgpd-ok' });
      const entrar = h('button', { class: 'btn primario', type: 'button', disabled: true, onclick: function () {
        entrar.disabled = true;
        api('lgpd.aceitar').then(function () { App.estado.usuario.lgpdPendente = false; return Principal.carregarSessao(); }).catch(function (e) { entrar.disabled = false; erro(e); });
      } }, 'Aceitar e continuar');
      marca.addEventListener('change', function () { entrar.disabled = !marca.checked; });
      montar(alvo, h('div', { class: 'login-wrap' }, h('div', { class: 'login-card larga' },
        h('div', { class: 'login-topo compacto' }, svgIcone(Principal.ICONE_BALANCA, 'logo-ico', 28), h('div', null, h('strong', null, 'Privacidade e proteção de dados'), h('small', null, 'Leia antes de continuar'))),
        h('div', { class: 'login-corpo' },
          h('div', { class: 'politica-rolagem' }, Lgpd.corpoPolitica(pol)),
          h('label', { class: 'aceite', for: 'lgpd-ok' }, marca, h('span', null, 'Li e estou ciente da Política de Privacidade (versão ' + pol.versao + ').')),
          h('div', { class: 'linha-botoes' }, h('button', { class: 'btn', type: 'button', onclick: function () { Principal.sair(); } }, 'Sair'), entrar)))));
    }).catch(function (e) { montar(alvo, h('div', { class: 'login-wrap' }, h('div', { class: 'login-card' }, h('div', { class: 'aviso verm' }, e.message), h('button', { class: 'btn', type: 'button', onclick: function () { Principal.sair(); } }, 'Sair')))); });
  },

  /* ------------------------------ página do Encarregado ------------------------------ */
  pagina: function () {
    const area = h('div', null, h('div', { class: 'cab-pagina' }, h('h1', null, 'LGPD — Proteção de dados pessoais')));
    api('lgpd.painel').then(function (pn) {
      Lgpd.meta = pn;
      anexar(area, abas([
        { id: 'resumo', rotulo: 'Resumo', render: function () { return Lgpd.abaResumo(pn); } },
        { id: 'solic', rotulo: 'Solicitações de titulares', render: Lgpd.abaSolicitacoes },
        { id: 'titular', rotulo: 'Consultar titular', render: Lgpd.abaTitular },
        { id: 'ret', rotulo: 'Retenção', render: Lgpd.abaRetencao },
        { id: 'inc', rotulo: 'Incidentes', render: Lgpd.abaIncidentes },
        { id: 'aceites', rotulo: 'Aceites da política', render: Lgpd.abaAceites }
      ], 'resumo'));
    }).catch(function (e) { anexar(area, h('div', { class: 'aviso verm' }, e.message)); });
    return area;
  },

  kpi: function (valor, rotulo, alerta) { return h('div', { class: 'kpi' + (alerta ? ' alerta' : '') }, h('div', { class: 'v' }, String(valor)), h('div', { class: 'r' }, rotulo)); },

  abaResumo: function (pn) {
    const enc = pn.encarregado || {};
    return h('div', null,
      h('div', { class: 'grade-kpi' },
        Lgpd.kpi(pn.solicitacoesAbertas, 'Solicitações em aberto'), Lgpd.kpi(pn.solicitacoesAtrasadas, 'Solicitações atrasadas', pn.solicitacoesAtrasadas > 0),
        Lgpd.kpi(pn.incidentesAbertos, 'Incidentes em aberto', pn.incidentesAbertos > 0), Lgpd.kpi(pn.anosRetencao + ' ano(s)', 'Guarda após o encerramento'),
        Lgpd.kpi('v' + pn.versaoPolitica, 'Versão da política')),
      h('div', { class: 'cartao' }, h('h3', null, 'Encarregado (DPO)'),
        enc.nome || enc.email ? h('p', null, (enc.nome || '—') + (enc.email ? ' — ' + enc.email : '') + (enc.telefone ? ' — ' + enc.telefone : '')) : h('div', { class: 'aviso' }, 'Encarregado não informado. Preencha em Configurações → "LGPD — Encarregado": o contato é divulgado aos titulares na Política de Privacidade (art. 41).'),
        h('a', { href: '#/config', class: 'btn mini' }, 'Abrir configurações')),
      h('div', { class: 'cartao' }, h('h3', null, 'Prazos legais'),
        h('ul', null, h('li', null, 'Resposta completa ao titular: até ' + pn.prazoRespostaDias + ' dias (art. 19, II).'),
          h('li', null, 'Incidente de segurança com risco relevante: comunicar a ANPD e os titulares em até ' + pn.prazoAnpdDiasUteis + ' dias úteis da ciência (Res. CD/ANPD nº 15/2024; art. 48).'),
          h('li', null, 'Dados são anonimizados após o prazo de guarda configurado, salvo obrigação legal ou processo em curso (art. 15 e 16).'))),
      h('div', { class: 'linha-botoes esq' }, h('button', { class: 'btn', type: 'button', onclick: Lgpd.modalPolitica }, 'Ver Política de Privacidade')));
  },

  /* ---- solicitações ---- */
  abaSolicitacoes: function () {
    const pn = Lgpd.meta, box = h('div'); let page = 1, filtro = '';
    const selStatus = h('select', { 'aria-label': 'Situação' }, h('option', { value: '' }, 'Todas as situações'), pn.status.map(function (s) { return h('option', { value: s }, s.replace(/_/g, ' ')); }));
    selStatus.addEventListener('change', function () { filtro = selStatus.value; page = 1; carregar(); });
    function carregar() {
      api('lgpd.solicitacoes.listar', { filtros: filtro ? { STATUS: filtro } : {}, opcoes: { page: page, pageSize: 20 } }).then(function (r) {
        montar(box, [tabela([
          { k: 'DATA_RECEBIMENTO', r: 'Recebida', fmt: Fmt.data }, { k: 'TIPO_ROTULO', r: 'Tipo' }, { k: 'TITULAR_NOME', r: 'Titular' }, { k: 'TITULAR_DOCUMENTO_MASCARADO', r: 'Documento' },
          { k: 'PRAZO_RESPOSTA', r: 'Prazo', fmt: function (v, l) { return h('span', null, Fmt.data(v), ' ', l.ATRASADA ? selo('ATRASADA', 'verm') : null); } },
          { k: 'STATUS', r: 'Situação', fmt: function (v) { return selo(String(v).replace(/_/g, ' '), v === 'ATENDIDA' ? 'verde' : v === 'NEGADA' ? 'verm' : 'ambar'); } }
        ], r.data, function (l) {
          return [h('button', { class: 'btn mini', type: 'button', onclick: function () { Lgpd.detalheSolicitacao(l, carregar); } }, ['ATENDIDA', 'NEGADA'].indexOf(l.STATUS) >= 0 ? 'Ver' : 'Tratar')];
        }, 'Nenhuma solicitação registrada.'), paginacao(r.pagination, function (p) { page = p; carregar(); })]);
      }).catch(function (e) { montar(box, h('div', { class: 'aviso verm' }, e.message)); });
    }
    carregar();
    return h('div', null, h('div', { class: 'cab-pagina' }, h('div', { class: 'campo' }, selStatus), h('span', { class: 'esp' }),
      h('button', { class: 'btn primario', type: 'button', onclick: function () { Lgpd.novaSolicitacao(carregar); } }, '+ Novo')), box);
  },

  novaSolicitacao: function (aoSalvar) {
    const pn = Lgpd.meta;
    const campos = [
      { n: 'TIPO', r: 'Tipo de solicitação', t: 'lista', obrig: true, opcoes: Object.keys(pn.tipos) },
      { n: 'TITULAR_NOME', r: 'Nome do titular', t: 'texto', obrig: true, max: 150 },
      { n: 'TITULAR_DOCUMENTO', r: 'CPF/CNPJ do titular (será guardado mascarado)', t: 'cpfcnpj' },
      { n: 'DATA_RECEBIMENTO', r: 'Data de recebimento', t: 'data', def: Fmt.hoje() },
      { n: 'CANAL', r: 'Canal (e-mail, balcão, formulário…)', t: 'texto', max: 60 },
      { n: 'DESCRICAO', r: 'Descrição do pedido', t: 'textolongo', obrig: true }
    ];
    modalFormulario('Registrar solicitação de titular', campos, {}, function (v) {
      return api('lgpd.solicitacoes.criar', { dados: v }).then(function () { toast('Solicitação registrada. Prazo de resposta: ' + pn.prazoRespostaDias + ' dias.', 'ok'); aoSalvar(); });
    });
  },

  detalheSolicitacao: function (l, aoSalvar) {
    const concluida = ['ATENDIDA', 'NEGADA'].indexOf(l.STATUS) >= 0;
    const resp = h('textarea', { 'aria-label': 'Resposta', placeholder: 'Resposta dada ao titular ou fundamentação da negativa (mín. 10 caracteres)', maxlength: 2000 }); resp.value = l.RESPOSTA || '';
    if (concluida) resp.disabled = true;
    function enviar(status, fechar) {
      api('lgpd.solicitacoes.atualizar', { id: l.ID_SOLICITACAO, dados: { STATUS: status, RESPOSTA: resp.value } }).then(function () { toast('Solicitação atualizada.', 'ok'); fechar(); aoSalvar(); }).catch(erro);
      return { then: true };
    }
    const botoes = [{ texto: 'Fechar' }];
    if (!concluida) botoes.push(
      { texto: 'Marcar em análise', fecha: false, acao: function (b, f) { return enviar('EM_ANALISE', f); } },
      { texto: 'Negar (fundamentar)', classe: 'perigo', fecha: false, acao: function (b, f) { return enviar('NEGADA', f); } },
      { texto: 'Atender', classe: 'primario', fecha: false, acao: function (b, f) { return enviar('ATENDIDA', f); } });
    modal({
      titulo: 'Solicitação — ' + l.TIPO_ROTULO, corpo: [
        h('p', null, h('strong', null, 'Titular: '), l.TITULAR_NOME + (l.TITULAR_DOCUMENTO_MASCARADO ? ' (' + l.TITULAR_DOCUMENTO_MASCARADO + ')' : '')),
        h('p', null, h('strong', null, 'Recebida em '), Fmt.data(l.DATA_RECEBIMENTO) + ' por ' + (l.CANAL || '—') + ' — prazo ' + Fmt.data(l.PRAZO_RESPOSTA) + (l.ATRASADA ? ' (ATRASADA)' : '')),
        h('p', null, l.DESCRICAO), h('div', { class: 'campo larga' }, h('label', null, 'Resposta / fundamentação'), resp),
        h('p', { class: 'dica' }, 'Para pedidos de acesso/portabilidade use "Consultar titular" (exportação em JSON); para eliminação, use a anonimização na mesma aba ou em "Retenção".')], botoes: botoes
    });
  },

  /* ---- consulta / exportação / anonimização ---- */
  abaTitular: function () {
    const busca = h('input', { type: 'text', placeholder: 'CPF/CNPJ completo ou parte do nome', 'aria-label': 'Buscar titular', maxlength: 150 });
    const res = h('div');
    function pesquisar() {
      api('lgpd.titular.consultar', { criterio: busca.value }).then(function (r) {
        montar(res, tabela([{ k: 'ENTIDADE_ROTULO', r: 'Cadastro' }, { k: 'NOME', r: 'Nome' }, { k: 'DOCUMENTO', r: 'Documento' }, { k: 'STATUS', r: 'Situação', fmt: function (v) { return selo(v, corStatus(v)); } }], r.resultados, function (t) {
          return [h('button', { class: 'btn mini', type: 'button', onclick: function () { Lgpd.exportar(t); } }, 'Exportar dados (JSON)'),
            h('button', { class: 'btn mini perigo', type: 'button', onclick: function () { Lgpd.anonimizar(t, pesquisar); } }, 'Anonimizar')];
        }, 'Nenhum titular encontrado.'));
      }).catch(function (e) { montar(res, h('div', { class: 'aviso verm' }, e.message)); });
    }
    busca.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') pesquisar(); });
    return h('div', null, h('p', { class: 'dica' }, 'Localiza empregados, reclamantes, advogados e testemunhas desta empresa. A exportação atende aos pedidos de acesso e portabilidade (art. 18, II e V) e fica registrada na auditoria.'),
      h('div', { class: 'filtros' }, h('div', { class: 'campo' }, h('label', null, 'Titular'), busca), h('button', { class: 'btn primario', type: 'button', onclick: pesquisar }, 'Buscar')), res);
  },

  exportar: function (t) {
    confirmar('Exportar todos os dados de ' + t.NOME + ' em arquivo JSON? Informe o motivo ou o número da solicitação.', { titulo: 'Exportar dados do titular', justificativa: true, minimo: 5, placeholder: 'Motivo / solicitação (mín. 5 caracteres)', confirmarTexto: 'Exportar' }).then(function (motivo) {
      if (!motivo) return;
      api('lgpd.titular.exportar', { entidade: t.ENTIDADE, id: t.ID, motivo: motivo }).then(function (r) {
        const url = URL.createObjectURL(new Blob([r.conteudo], { type: 'application/json' }));
        const a = h('a', { href: url, download: r.nomeArquivo }); document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000); toast('Arquivo gerado.', 'ok');
      }).catch(erro);
    });
  },

  anonimizar: function (t, aoConcluir) {
    api('lgpd.titular.verificar', { entidade: t.ENTIDADE, id: t.ID }).then(function (v) {
      if (!v.pode) return modal({ titulo: 'Anonimização não permitida', estreito: true, corpo: [h('p', null, v.motivo), h('p', { class: 'dica' }, 'Nesses casos o pedido pode ser negado com fundamentação legal (art. 16, I e art. 7º, VI), registrando a resposta na solicitação.')], botoes: [{ texto: 'Entendi', classe: 'primario' }] });
      confirmar('Anonimizar ' + t.NOME + '? Nome, documentos, contatos, endereço e salário serão apagados definitivamente. Esta ação não pode ser desfeita.', { titulo: 'Anonimizar titular', justificativa: true, minimo: 10, perigo: true, confirmarTexto: 'Anonimizar', placeholder: 'Justificativa (mín. 10 caracteres)' }).then(function (j) {
        if (!j) return;
        api('lgpd.titular.anonimizar', { entidade: t.ENTIDADE, id: t.ID, justificativa: j }).then(function () { toast('Titular anonimizado.', 'ok'); if (aoConcluir) aoConcluir(); }).catch(erro);
      });
    }).catch(erro);
  },

  /* ---- retenção ---- */
  abaRetencao: function () {
    const box = h('div', null, h('p', { class: 'vazio' }, 'Carregando…'));
    function carregar() {
      api('lgpd.retencao').then(function (r) {
        montar(box, [h('p', { class: 'dica' }, 'Titulares cujos processos foram todos encerrados há mais de ' + r.anosRetencao + ' ano(s) (prazo configurável em Configurações). Revise e anonimize.'),
          tabela([{ k: 'ENTIDADE_ROTULO', r: 'Cadastro' }, { k: 'NOME', r: 'Nome' }, { k: 'PROCESSOS', r: 'Processos' }, { k: 'ULTIMO_ENCERRAMENTO', r: 'Último encerramento', fmt: Fmt.data }], r.itens, function (i) {
            return [h('button', { class: 'btn mini perigo', type: 'button', onclick: function () { Lgpd.anonimizar({ ENTIDADE: i.ENTIDADE, ID: i.ID, NOME: i.NOME }, carregar); } }, 'Anonimizar')];
          }, 'Nenhum titular elegível à anonimização no momento.')]);
      }).catch(function (e) { montar(box, h('div', { class: 'aviso verm' }, e.message)); });
    }
    carregar(); return box;
  },

  /* ---- incidentes ---- */
  abaIncidentes: function () {
    const pn = Lgpd.meta, box = h('div'); let page = 1;
    function carregar() {
      api('lgpd.incidentes.listar', { opcoes: { page: page, pageSize: 20 } }).then(function (r) {
        montar(box, [tabela([
          { k: 'DATA_CIENCIA', r: 'Ciência', fmt: Fmt.data }, { k: 'DESCRICAO', r: 'Descrição', fmt: function (v) { return String(v).length > 80 ? String(v).substring(0, 80) + '…' : v; } },
          { k: 'RISCO', r: 'Risco', fmt: function (v) { return selo(v, v === 'ALTO' ? 'verm' : v === 'MEDIO' ? 'ambar' : 'verde'); } },
          { k: 'PRAZO_COMUNICACAO_ANPD', r: 'Prazo ANPD', fmt: function (v, l) { return v ? h('span', null, Fmt.data(v), ' ', l.ATRASADO ? selo('ATRASADO', 'verm') : null) : '—'; } },
          { k: 'COMUNICADO_ANPD', r: 'ANPD' }, { k: 'STATUS', r: 'Situação', fmt: function (v) { return selo(String(v).replace(/_/g, ' '), v === 'ENCERRADO' ? 'verde' : 'ambar'); } }
        ], r.data, function (l) { return [h('button', { class: 'btn mini', type: 'button', onclick: function () { Lgpd.formIncidente(l, carregar); } }, 'Editar')]; }, 'Nenhum incidente registrado.'), paginacao(r.pagination, function (p) { page = p; carregar(); })]);
      }).catch(function (e) { montar(box, h('div', { class: 'aviso verm' }, e.message)); });
    }
    carregar();
    return h('div', null, h('div', { class: 'cab-pagina' }, h('div', { class: 'aviso ambar-aviso' }, 'Risco médio/alto: comunique a ANPD e os titulares em até ' + pn.prazoAnpdDiasUteis + ' dias úteis da ciência.'), h('span', { class: 'esp' }),
      h('button', { class: 'btn primario', type: 'button', onclick: function () { Lgpd.formIncidente(null, carregar); } }, '+ Novo')), box);
  },

  formIncidente: function (inc, aoSalvar) {
    const campos = [
      { n: 'DATA_OCORRENCIA', r: 'Data da ocorrência', t: 'data', obrig: true, g: 'Incidente' }, { n: 'DATA_CIENCIA', r: 'Data em que a empresa tomou ciência', t: 'data', obrig: true, g: 'Incidente', def: Fmt.hoje() },
      { n: 'DESCRICAO', r: 'Descrição do incidente', t: 'textolongo', obrig: true, g: 'Incidente' }, { n: 'CATEGORIAS_DADOS', r: 'Categorias de dados afetados (ex.: CPF, endereço, saúde)', t: 'texto', max: 300, g: 'Incidente' },
      { n: 'QTD_TITULARES', r: 'Quantidade de titulares afetados', t: 'numero', inteiro: true, g: 'Avaliação' }, { n: 'RISCO', r: 'Risco aos titulares', t: 'lista', obrig: true, opcoes: pn().riscos, def: 'MEDIO', g: 'Avaliação' },
      { n: 'MEDIDAS_ADOTADAS', r: 'Medidas de contenção e mitigação adotadas', t: 'textolongo', g: 'Avaliação' },
      { n: 'COMUNICADO_ANPD', r: 'Comunicado à ANPD?', t: 'lista', obrig: true, opcoes: ['AVALIANDO', 'SIM', 'NAO'], def: 'AVALIANDO', g: 'Comunicação' }, { n: 'DATA_COMUNICACAO_ANPD', r: 'Data da comunicação à ANPD', t: 'data', g: 'Comunicação' },
      { n: 'COMUNICADO_TITULARES', r: 'Titulares comunicados?', t: 'lista', opcoes: ['NAO', 'SIM'], def: 'NAO', g: 'Comunicação' },
      { n: 'STATUS', r: 'Situação do incidente', t: 'lista', obrig: true, opcoes: ['ABERTO', 'EM_CONTENCAO', 'ENCERRADO'], def: 'ABERTO', g: 'Comunicação' }
    ];
    function pn() { return Lgpd.meta; }
    modalFormulario(inc ? 'Editar incidente' : 'Registrar incidente de segurança', campos, inc || {}, function (v) {
      if (inc) v.ID_INCIDENTE = inc.ID_INCIDENTE;
      return api('lgpd.incidentes.salvar', { dados: v }).then(function (r) { toast(r.PRAZO_COMUNICACAO_ANPD ? 'Incidente registrado. Prazo para comunicar à ANPD: ' + Fmt.data(r.PRAZO_COMUNICACAO_ANPD) + '.' : 'Incidente salvo.', 'ok'); aoSalvar(); });
    }, { edicao: !!inc });
  },

  /* ---- aceites ---- */
  abaAceites: function () {
    const box = h('div', null, h('p', { class: 'vazio' }, 'Carregando…'));
    api('lgpd.aceites').then(function (r) {
      montar(box, [h('p', { class: 'dica' }, 'Usuários ativos e o aceite da Política de Privacidade vigente (versão ' + r.versao + ').'),
        tabela([{ k: 'NOME', r: 'Usuário' }, { k: 'EMAIL', r: 'E-mail' }, { k: 'PERFIL', r: 'Perfil' }, { k: 'ACEITO_EM', r: 'Aceito em', fmt: Fmt.dataHora },
          { k: 'SITUACAO', r: 'Situação', fmt: function (v) { return selo(v, v === 'ACEITO' ? 'verde' : 'ambar'); } }], r.linhas, null, 'Nenhum usuário.')]);
    }).catch(function (e) { montar(box, h('div', { class: 'aviso verm' }, e.message)); });
    return box;
  }
};
