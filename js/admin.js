
/* ============================================================================
 * SISPROC — JSAdmin: login, estrutura da aplicação (shell), roteador e
 * telas administrativas (empresas, usuários, perfis, configurações).
 * ========================================================================== */
const EMPRESA_CAMPOS = [
  { n: 'CNPJ', r: 'CNPJ', t: 'cnpj', obrig: true, g: 'Identificação' }, { n: 'RAZAO_SOCIAL', r: 'Razão social', t: 'texto', obrig: true, max: 200, g: 'Identificação' },
  { n: 'NOME_FANTASIA', r: 'Nome fantasia', t: 'texto', max: 200, g: 'Identificação' }, { n: 'INSCRICAO_ESTADUAL', r: 'Inscrição estadual', t: 'texto', max: 30, g: 'Identificação' },
  { n: 'INSCRICAO_MUNICIPAL', r: 'Inscrição municipal', t: 'texto', max: 30, g: 'Identificação' },
  { n: 'CEP', r: 'CEP', t: 'cep', g: 'Endereço' }, { n: 'LOGRADOURO', r: 'Logradouro', t: 'texto', max: 200, g: 'Endereço' }, { n: 'NUMERO', r: 'Número', t: 'texto', max: 20, g: 'Endereço' },
  { n: 'COMPLEMENTO', r: 'Complemento', t: 'texto', max: 100, g: 'Endereço' }, { n: 'BAIRRO', r: 'Bairro', t: 'texto', max: 100, g: 'Endereço' }, { n: 'CIDADE', r: 'Cidade', t: 'texto', max: 100, g: 'Endereço' }, { n: 'UF', r: 'UF', t: 'uf', g: 'Endereço' },
  { n: 'TELEFONE', r: 'Telefone', t: 'telefone', g: 'Contato' }, { n: 'EMAIL', r: 'E-mail', t: 'email', g: 'Contato' }, { n: 'RESPONSAVEL', r: 'Responsável', t: 'texto', max: 150, g: 'Contato' },
  { n: 'OBSERVACOES', r: 'Observações', t: 'textolongo', g: 'Contato' }
];
const EMPRESA_CAMPO_EXEMPLOS = { n: 'INCLUIR_EXEMPLOS', r: 'Incluir dados de exemplo (editáveis e removíveis)', t: 'lista', obrig: true, opcoes: ['SIM', 'NAO'], g: 'Contato' };

const Adm = {};

Adm.empresas = function () {
  const area = h('div'), tab = h('div'); let page = 1, termo = '', btnExemplo;
  const busca = h('input', { type: 'text', placeholder: 'Razão social, CNPJ, cidade…', 'aria-label': 'Buscar', onkeydown: function (e) { if (e.key === 'Enter') { termo = busca.value; page = 1; carregar(); } } });
  function carregar() {
    api('empresas.listar', { filtros: {}, opcoes: { page: page, pageSize: 25, termoBusca: termo } }).then(function (r) {
      btnExemplo.hidden = !!r.temExemplo; // a empresa modelo só é criada uma vez
      montar(tab, [!r.data.length && !termo ? h('div', { class: 'aviso' }, 'Nenhuma empresa cadastrada. Use "Criar empresa de exemplo" para ver o sistema completo com dados fictícios (Empregados, Advogados, Reclamantes, Testemunhas, Processo, Audiência, Prazo e Rateio), ou "+ Nova empresa".') : null, tabela([{ k: 'RAZAO_SOCIAL', r: 'Razão social' }, { k: 'NOME_FANTASIA', r: 'Fantasia' }, { k: 'CNPJ', r: 'CNPJ', t: 'cnpj' }, { k: 'CIDADE', r: 'Cidade' }, { k: 'UF', r: 'UF' }, { k: 'STATUS', r: 'Situação', fmt: function (v) { return selo(v, corStatus(v)); } }], r.data, function (l) {
        return [h('button', { class: 'btn mini', type: 'button', onclick: function () { form(l); } }, 'Editar'), h('button', { class: 'btn mini', type: 'button', onclick: function () { Adm.logotipo(l); } }, 'Logotipo'),
          String(l.STATUS).toUpperCase() === 'ATIVO'
            ? h('button', { class: 'btn mini perigo', type: 'button', onclick: function () { confirmar('Inativar a empresa? Os usuários perdem o acesso a ela; os dados são preservados.', { justificativa: true, perigo: true, confirmarTexto: 'Inativar' }).then(function (j) { if (j) api('empresas.status', { idEmpresa: l.ID_EMPRESA, status: 'INATIVO', justificativa: j }).then(function () { toast('Empresa inativada.', 'ok'); carregar(); }).catch(erro); }); } }, 'Inativar')
            : h('button', { class: 'btn mini', type: 'button', onclick: function () { confirmar('Reativar a empresa?', { justificativa: true, minimo: 5, placeholder: 'Justificativa da reativação' }).then(function (j) { if (j) api('empresas.status', { idEmpresa: l.ID_EMPRESA, status: 'ATIVO', justificativa: j }).then(function () { toast('Empresa reativada.', 'ok'); carregar(); }).catch(erro); }); } }, 'Reativar')];
      }), paginacao(r.pagination, function (p) { page = p; carregar(); })]);
    }).catch(function (e) { montar(tab, h('div', { class: 'aviso verm' }, e.message)); });
  }
  function form(emp) {
    modalFormulario(emp ? 'Editar empresa' : 'Nova empresa', emp ? EMPRESA_CAMPOS : EMPRESA_CAMPOS.concat([EMPRESA_CAMPO_EXEMPLOS]), emp || { INCLUIR_EXEMPLOS: 'SIM' }, function (v) {
      if (emp) v.ID_EMPRESA = emp.ID_EMPRESA;
      return api('empresas.salvar', { dados: v }).then(function () {
        toast(emp ? 'Empresa atualizada.' : 'Empresa cadastrada; planilha e pasta do Drive criadas.', 'ok'); carregar(); Principal.recarregarEstado(true);
      });
    }, { edicao: !!emp });
  }
  montar(area, [h('div', { class: 'cab-pagina' }, h('h1', null, 'Empresas'), h('span', { class: 'esp' }),
    btnExemplo = h('button', { class: 'btn', type: 'button', onclick: function () {
      const fim = Adm.carregando('Criando a empresa modelo e todas as tabelas…', 'Isso pode levar alguns instantes. Não feche esta página.');
      api('empresas.criarExemplo').then(function () {
        fim(); carregar();
        modal({ titulo: 'Empresa modelo criada', estreito: true, corpo: [h('div', { class: 'aviso ok' }, 'A empresa modelo foi criada com sucesso, com planilha, pasta no Drive, cadastros e processo de exemplo.')], botoes: [{ texto: 'OK', classe: 'primario' }] });
        return Principal.recarregarEstado(true);
      }).catch(function (e) { fim(); erro(e); });
    } }, 'Criar empresa de exemplo'),
    h('button', { class: 'btn primario', type: 'button', onclick: function () { form(null); } }, '+ Novo')),
    h('div', { class: 'filtros' }, h('div', { class: 'campo' }, campoBusca(busca))), tab]);
  carregar();
  return area;
};

/** Cadastro do logotipo da empresa (reduzido no navegador); aparece no cabeçalho de todos os relatórios impressos. */
Adm.logotipo = function (emp) {
  let novo = null;
  const previa = h('div', { class: 'logo-previa' }, h('span', { class: 'dica' }, 'Carregando…'));
  const arq = h('input', { type: 'file', accept: 'image/png,image/jpeg', 'aria-label': 'Arquivo do logotipo' });
  function mostrar(src) { montar(previa, src ? h('img', { src: src, alt: 'Logotipo', style: { maxWidth: '260px', maxHeight: '110px' } }) : h('span', { class: 'dica' }, 'Nenhum logotipo cadastrado.')); }
  api('empresas.logotipo', { idEmpresa: emp.ID_EMPRESA }).then(function (r) { mostrar(r.logotipo); }).catch(function () { mostrar(''); });
  arq.addEventListener('change', function () {
    const f = arq.files && arq.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = function () {
      const img = new Image();
      img.onload = function () {
        const esc = Math.min(1, 360 / img.width, 140 / img.height), cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(img.width * esc)); cv.height = Math.max(1, Math.round(img.height * esc));
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        let url = cv.toDataURL('image/png'); if (url.length > 44000) url = cv.toDataURL('image/jpeg', 0.8);
        if (url.length > 44000) { toast('Imagem muito detalhada; use uma imagem mais simples.', 'erro'); return; }
        novo = url; mostrar(url);
      };
      img.onerror = function () { toast('Não foi possível ler a imagem.', 'erro'); };
      img.src = rd.result;
    };
    rd.readAsDataURL(f);
  });
  modal({ titulo: 'Logotipo — ' + (emp.NOME_FANTASIA || emp.RAZAO_SOCIAL), subtitulo: 'Aparece no cabeçalho dos relatórios impressos.', estreito: true,
    corpo: [previa, h('div', { class: 'campo' }, h('label', null, 'Escolher imagem (PNG ou JPEG)'), arq)],
    botoes: [{ texto: 'Fechar' },
      { texto: 'Remover logotipo', classe: 'perigo', fecha: false, acao: function (b, fechar) { api('empresas.salvarLogotipo', { idEmpresa: emp.ID_EMPRESA, imagem: '' }).then(function () { Imp._logo = null; toast('Logotipo removido.', 'ok'); fechar(); }).catch(erro); return { then: true }; } },
      { texto: 'Salvar', classe: 'primario', fecha: false, acao: function (b, fechar) { if (!novo) { toast('Escolha uma imagem.', 'erro'); return { then: true }; } api('empresas.salvarLogotipo', { idEmpresa: emp.ID_EMPRESA, imagem: novo }).then(function () { Imp._logo = null; toast('Logotipo salvo.', 'ok'); fechar(); }).catch(erro); return { then: true }; } }] });
};

/* -------------------------------- Usuários --------------------------------- */
Adm.usuarios = function () {
  const area = h('div'), tab = h('div'); let page = 1, termo = '';
  const busca = h('input', { type: 'text', placeholder: 'Nome, e-mail ou CPF', 'aria-label': 'Buscar', onkeydown: function (e) { if (e.key === 'Enter') { termo = busca.value; page = 1; carregar(); } } });
  function senhaTemp(titulo, email, senha) {
    modal({ titulo: titulo, estreito: true, corpo: [h('p', null, 'Senha temporária para ' + email + ' (exibida somente agora; será exigida a troca no primeiro acesso):'), h('p', null, h('code', { style: { fontSize: '18px', userSelect: 'all' } }, senha))], botoes: [{ texto: 'Fechar', classe: 'primario' }] });
  }
  function carregar() {
    api('usuarios.listar', { filtros: {}, opcoes: { page: page, pageSize: 25, termoBusca: termo } }).then(function (r) {
      montar(tab, [tabela([{ k: 'NOME', r: 'Nome' }, { k: 'EMAIL', r: 'E-mail' }, { k: 'PERFIL', r: 'Perfil' }, { k: 'STATUS', r: 'Situação', fmt: function (v) { return selo(v, corStatus(v)); } },
        { k: 'VINCULOS', r: 'Empresas', fmt: function (v) { return (v || []).map(function (x) { return x.EMPRESA + ' (' + x.PERFIL + ')'; }).join('; '); } }, { k: 'ULTIMO_ACESSO', r: 'Último acesso', fmt: Fmt.dataHora }], r.data, function (u) {
        return [h('button', { class: 'btn mini', type: 'button', onclick: function () { form(u); } }, 'Editar'), h('button', { class: 'btn mini', type: 'button', onclick: function () { vinculo(u); } }, 'Acesso'),
          h('button', { class: 'btn mini', type: 'button', onclick: function () { confirmar('Gerar nova senha temporária para ' + u.EMAIL + '?').then(function (ok) { if (ok) api('usuarios.redefinirSenha', { idUsuario: u.ID_USUARIO }).then(function (x) { senhaTemp('Senha redefinida', x.email, x.senhaTemporaria); }).catch(erro); }); } }, 'Redefinir senha'),
          String(u.STATUS).toUpperCase() === 'ATIVO'
            ? h('button', { class: 'btn mini perigo', type: 'button', onclick: function () { confirmar('Inativar o usuário? Ele perde o acesso imediatamente.', { justificativa: true, perigo: true }).then(function (j) { if (j) api('usuarios.status', { idUsuario: u.ID_USUARIO, status: 'INATIVO', justificativa: j }).then(function () { toast('Usuário inativado.', 'ok'); carregar(); }).catch(erro); }); } }, 'Inativar')
            : h('button', { class: 'btn mini', type: 'button', onclick: function () { api('usuarios.status', { idUsuario: u.ID_USUARIO, status: 'ATIVO', justificativa: 'Reativação' }).then(function () { toast('Usuário reativado.', 'ok'); carregar(); }).catch(erro); } }, 'Reativar')];
      }), paginacao(r.pagination, function (p) { page = p; carregar(); })]);
    }).catch(function (e) { montar(tab, h('div', { class: 'aviso verm' }, e.message)); });
  }
  function form(u) {
    const campos = [{ n: 'NOME', r: 'Nome', t: 'texto', obrig: true, max: 150 }, { n: 'EMAIL', r: 'E-mail (login)', t: 'email', obrig: true, max: 150 }, { n: 'CPF', r: 'CPF', t: 'cpf' }, { n: 'TELEFONE', r: 'Telefone', t: 'telefone' },
      { n: 'PERFIL', r: 'Perfil', t: 'lista', obrig: true, opcoes: App.estado.perfisDisponiveis.filter(function (p) { return App.estado.adminGeral || p !== 'Administrador geral'; }) }];
    // Administrador geral escolhe a empresa do novo usuário (sem vínculo o usuário não enxerga nenhum módulo)
    if (!u && App.estado.adminGeral && App.estado.empresas.length) campos.push({ n: 'ID_EMPRESA', r: 'Empresa de acesso', t: 'lista', opcoesRot: App.estado.empresas.map(function (e) { return [e.ID_EMPRESA, e.NOME_FANTASIA || e.RAZAO_SOCIAL]; }), dica: 'Para perfis de empresa. Depois é possível liberar outras empresas em "Acesso".' });
    modalFormulario(u ? 'Editar usuário' : 'Novo usuário', campos, u || { ID_EMPRESA: App.estado.idEmpresaAtiva || '' }, function (v) {
      if (u) v.ID_USUARIO = u.ID_USUARIO; else if (!App.estado.adminGeral) v.ID_EMPRESA = App.estado.idEmpresaAtiva;
      return api('usuarios.salvar', { dados: v }).then(function (r) { carregar(); if (r.senhaTemporaria) senhaTemp('Usuário criado', v.EMAIL, r.senhaTemporaria); else toast('Usuário salvo.', 'ok'); });
    }, { edicao: !!u });
  }
  function vinculo(u) {
    const emp = h('select', null, App.estado.empresas.map(function (e) { return h('option', { value: e.ID_EMPRESA }, e.NOME_FANTASIA || e.RAZAO_SOCIAL); }));
    const perfil = h('select', null, App.estado.perfisDisponiveis.filter(function (p) { return App.estado.adminGeral || p !== 'Administrador geral'; }).map(function (p) { return h('option', { value: p }, p); }));
    const status = h('select', null, h('option', { value: 'ATIVO' }, 'Ativo'), h('option', { value: 'INATIVO' }, 'Inativo'));
    const alertas = h('input', { type: 'checkbox' });
    const perso = h('input', { type: 'checkbox' });
    const caixas = {}; const matriz = h('div', { class: 'grade-form', hidden: true });
    App.meta.permissoes.forEach(function (k) { caixas[k] = h('input', { type: 'checkbox', checked: k === 'VISUALIZAR', disabled: k === 'VISUALIZAR' }); matriz.appendChild(h('label', { style: { fontWeight: 400 } }, caixas[k], ' ' + App.meta.permissoesRotulos[k])); });
    perso.addEventListener('change', function () { matriz.hidden = !perso.checked; });
    function preencher() {
      const v = (u.VINCULOS || []).filter(function (x) { return x.ID_EMPRESA === emp.value; })[0];
      if (v) { perfil.value = v.PERFIL; status.value = v.STATUS; alertas.checked = v.RECEBE_ALERTAS === 'SIM'; perso.checked = !!v.PERMISSOES; matriz.hidden = !perso.checked; App.meta.permissoes.forEach(function (k) { caixas[k].checked = v.PERMISSOES ? v.PERMISSOES[k] === true || k === 'VISUALIZAR' : k === 'VISUALIZAR'; }); }
    }
    emp.addEventListener('change', preencher); preencher();
    modal({ titulo: 'Acesso de ' + u.NOME, corpo: [h('div', { class: 'grade-form' }, h('div', { class: 'campo' }, h('label', null, 'Empresa'), emp), h('div', { class: 'campo' }, h('label', null, 'Perfil'), perfil), h('div', { class: 'campo' }, h('label', null, 'Situação do vínculo'), status)),
      h('label', { style: { fontWeight: 400 } }, alertas, ' Receber alertas por e-mail desta empresa'), h('br'), h('label', { style: { fontWeight: 400 } }, perso, ' Personalizar permissões (substitui as do perfil, limitadas às suas próprias)'), matriz],
      botoes: [{ texto: 'Cancelar' }, { texto: 'Salvar acesso', classe: 'primario', fecha: false, acao: function (btn, fechar) {
        const custom = perso.checked ? App.meta.permissoes.reduce(function (o, k) { o[k] = caixas[k].checked; return o; }, {}) : null;
        btn.disabled = true;
        api('usuarios.vinculo', { dados: { idUsuario: u.ID_USUARIO, idEmpresa: emp.value, perfil: perfil.value, status: status.value, recebeAlertas: alertas.checked, permissoes: custom } }).then(function () { toast('Acesso salvo.', 'ok'); fechar(); carregar(); }).catch(function (e) { btn.disabled = false; erro(e); });
        return { then: true };
      } }] });
  }
  montar(area, [h('div', { class: 'cab-pagina' }, h('h1', null, 'Usuários'), h('span', { class: 'esp' }), h('button', { class: 'btn primario', type: 'button', onclick: function () { form(null); } }, '+ Novo')),
    h('div', { class: 'filtros' }, h('div', { class: 'campo' }, campoBusca(busca))), tab]);
  carregar();
  return area;
};

/* --------------------------- Matriz de perfis (admin geral) ----------------- */
Adm.perfis = function () {
  const idEmp = (!App.todas && App.estado.idEmpresaAtiva) || '';
  const empAtiva = (App.estado.empresas || []).filter(function (x) { return x.ID_EMPRESA === idEmp; })[0];
  const nomeEmp = empAtiva ? (empAtiva.NOME_FANTASIA || empAtiva.RAZAO_SOCIAL) : '';
  const area = h('div', null, h('div', { class: 'cab-pagina' }, h('h1', null, 'Perfis e permissões'), h('span', { class: 'esp' }), empAtiva ? selo('Empresa: ' + nomeEmp, 'azul') : selo('Padrão do sistema')));
  api('usuarios.perfis', { idEmpresa: idEmp }).then(function (r) {
    const caixas = {};
    const linhas = r.perfis.map(function (p) {
      const fixo = p.NOME_PERFIL === 'Administrador geral';
      caixas[p.ID_PERFIL] = {};
      return h('tr', null, h('td', { 'data-rotulo': '' }, h('strong', null, p.NOME_PERFIL), p.personalizado ? h('span', { class: 'selo azul', style: { marginLeft: '6px' } }, 'personalizado') : null, h('div', { class: 'dica' }, p.DESCRICAO)), App.meta.permissoes.map(function (k) {
        const c = h('input', { type: 'checkbox', checked: p[k] === true, disabled: fixo || k === 'VISUALIZAR', 'aria-label': p.NOME_PERFIL + ': ' + App.meta.permissoesRotulos[k] });
        caixas[p.ID_PERFIL][k] = c; return h('td', { class: 'cel-perm', 'data-rotulo': App.meta.permissoesRotulos[k] }, c);
      }));
    });
    const temProprio = r.perfis.some(function (p) { return p.personalizado; });
    anexar(area, [h('p', { class: 'dica' }, idEmp ? 'As permissões abaixo valem somente para a empresa ' + nomeEmp + '. Perfis sem marcação "personalizado" seguem o padrão do sistema.' : 'Padrão do sistema: vale para todas as empresas que não tiverem permissões próprias.'),
      h('div', { class: 'tabela-wrap' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Perfil'), App.meta.permissoes.map(function (k) { return h('th', { title: App.meta.permissoesRotulos[k] }, App.meta.permissoesRotulos[k]); }))), h('tbody', null, linhas))),
      h('p', { class: 'linha-botoes esq' }, h('button', { class: 'btn primario', type: 'button', onclick: function () {
        const perfis = r.perfis.map(function (p) { const o = { ID_PERFIL: p.ID_PERFIL }; App.meta.permissoes.forEach(function (k) { o[k] = caixas[p.ID_PERFIL][k].checked; }); return o; });
        api('usuarios.salvarPerfis', { perfis: perfis, idEmpresa: idEmp }).then(function () { toast('Permissões atualizadas.', 'ok'); Principal.rotear(); }).catch(erro);
      } }, 'Salvar permissões'),
      idEmp && temProprio ? h('button', { class: 'btn', type: 'button', onclick: function () {
        confirmar('Voltar todos os perfis desta empresa para o padrão do sistema?').then(function (ok) { if (ok) api('usuarios.restaurarPerfis', { idEmpresa: idEmp }).then(function () { toast('Padrão restaurado.', 'ok'); Principal.rotear(); }).catch(erro); });
      } }, 'Restaurar padrão') : null)]);
  }).catch(function (e) { anexar(area, h('div', { class: 'aviso verm' }, e.message)); });
  return area;
};

/* ------------------------------ Configurações ------------------------------- */
Adm.config = function () {
  const area = h('div', null, h('div', { class: 'cab-pagina' }, h('h1', null, 'Configurações')));
  api('config.obter').then(function (r) {
    const ctrls = {};
    const campos = r.itens.map(function (i) {
      let c;
      if (i.TIPO === 'SIMNAO') { c = h('select', null, h('option', { value: 'SIM' }, 'Sim'), h('option', { value: 'NAO' }, 'Não')); c.value = i.VALOR; }
      else if (i.TIPO === 'NUMERO') c = h('input', { type: 'number', min: 0, max: 365, step: 1, value: i.VALOR });
      else c = h('input', { type: 'text', maxlength: 500, value: i.VALOR });
      ctrls[i.CHAVE] = c;
      return h('div', { class: 'campo' }, h('label', null, i.DESCRICAO), c);
    });
    anexar(area, [h('div', { class: 'cartao' }, h('div', { class: 'grade-form' }, campos)), Adm.blocoExemplos(), h('button', { class: 'btn primario', type: 'button', disabled: !podeX('GERENCIAR_USUARIOS'), onclick: function () {
      const v = {}; Object.keys(ctrls).forEach(function (k) { v[k] = ctrls[k].value; });
      api('config.salvar', { valores: v }).then(function () { toast('Configurações salvas.', 'ok'); }).catch(erro);
    } }, 'Salvar configurações')]);
  }).catch(function (e) { anexar(area, h('div', { class: 'aviso verm' }, e.message)); });
  return area;
};

/** Sobreposição com círculo girando (três pontinhos ao centro) durante operações longas; retorna a função que a fecha. */
Adm.carregando = function (titulo, sub) {
  const caixa = h('div', { class: 'carregando', role: 'alertdialog', 'aria-live': 'assertive', 'aria-label': titulo },
    h('div', { class: 'carregando-card' }, h('div', { class: 'giro' }, h('div', { class: 'anel' }), h('div', { class: 'pontos' }, h('i'), h('i'), h('i')))));
  document.body.appendChild(caixa);
  return function () { if (caixa.parentNode) caixa.parentNode.removeChild(caixa); };
};

/** Dados de exemplo: carregar/remover. Os exemplos são registros comuns (editáveis e excluíveis) marcados com [EXEMPLO]. */
Adm.blocoExemplos = function () {
  const info = h('p', { class: 'dica' }, 'Verificando…'), cx = h('div', { class: 'cartao' }, h('h3', null, 'Dados de exemplo'), info);
  const pode = podeX('GERENCIAR_USUARIOS');
  function atualizar() {
    api('exemplos.status').then(function (r) {
      info.textContent = r.total ? 'Há ' + r.total + ' registro(s) de exemplo ativos nesta empresa. Você pode editá-los, excluí-los ou removê-los todos de uma vez (remover o texto [EXEMPLO] de um registro o torna dado real).' : 'Nenhum dado de exemplo ativo. Carregue exemplos para conhecer o sistema (um registro por cadastro, com processo, movimentações, audiência, prazo e rateio).';
    }).catch(function (e) { info.textContent = e.message; });
  }
  const bp = h('button', { class: 'btn', type: 'button', disabled: !pode, onclick: function () { api('exemplos.popular').then(function (r) { toast('Exemplos carregados.', 'ok'); atualizar(); }).catch(erro); } }, 'Carregar dados de exemplo');
  const br = h('button', { class: 'btn perigo', type: 'button', disabled: !pode, onclick: function () { confirmar('Remover todos os dados de exemplo ativos? (exclusão lógica)', { perigo: true }).then(function (ok) { if (ok) api('exemplos.remover').then(function () { toast('Exemplos removidos.', 'ok'); atualizar(); }).catch(erro); }); } }, 'Remover dados de exemplo');
  anexar(cx, h('div', { class: 'linha-botoes esq' }, bp, br)); atualizar();
  return cx;
};

/* ============================================================================
 * Aplicação: login, shell e roteador
 * ========================================================================== */
const Principal = {
  /** Nome padrão da barra (nunca derruba a tela se o arquivo core.js estiver desatualizado). */
  padraoLicenca: function () { return (window.SGP_CONFIG && window.SGP_CONFIG.licenciado) || (typeof LICENCIADO_PARA !== 'undefined' ? LICENCIADO_PARA : ''); },
  /** Barra inferior fixa "Licenciado para: ..." (nome em LICENCIADO_PARA; no GitHub pode vir de SGP_CONFIG.licenciado). */
  rodapeLicenca: function () {
    const nome = Principal.padraoLicenca();
    if (!nome || document.getElementById('rodape-licenca')) return;
    const forte = h('strong', null, nome);
    document.body.appendChild(h('div', { id: 'rodape-licenca', class: 'rodape-licenca', hidden: true },
      svgIcone(['M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z'], 'ico', 14), h('span', null, 'Licenciado para: '), forte));
  },
  /** O nome da planilha de licença só vale se o ID da planilha central estiver cadastrado nela; sem cadastro, fica o nome padrão (LICENCIADO_PARA). */
  /** Mostra (após o login) ou esconde (tela de login) a barra de licença. */
  mostrarLicenca: function (v) {
    const b = document.getElementById('rodape-licenca'); if (!b) return;
    b.hidden = !v; document.body.classList.toggle('com-licenca', !!v);
  },
  atualizarLicenca: function () {
    const el = document.querySelector('#rodape-licenca strong'); if (!el) return;
    const padrao = Principal.padraoLicenca();
    const antes = App.silencioso; App.silencioso = true;
    api('sistema.licenca', {}).then(function (r) { el.textContent = (r && r.licenciado) || padrao; }).catch(function () { el.textContent = padrao; });
    App.silencioso = antes;
  },
  iniciar: function () {
    try { Principal.rodapeLicenca(); } catch (e) { /* a barra de licença nunca impede o sistema de abrir */ }
    App.token = Armazem.ler('sgp_tk');
    window.addEventListener('hashchange', function () { App.rota = ''; Principal.rotear(); });
    // Dentro do iframe do Apps Script, links "#/..." não podem navegar o frame (ficaria em branco):
    // interceptamos o clique e roteamos internamente.
    document.addEventListener('click', function (ev) {
      const a = ev.target && ev.target.closest ? ev.target.closest('a[href^="#"]') : null;
      if (!a) return;
      const dest = a.getAttribute('href');
      ev.preventDefault();
      if (!dest || dest === '#') return;
      App.rota = dest;
      try { history.replaceState(null, '', dest); } catch (e) { /* iframe isolado: ignora */ }
      Principal.rotear();
    });
    if (App.token && Principal.expirouPorInatividade()) { App.token = ''; Armazem.gravar('sgp_tk', ''); Armazem.gravar('sgp_ult', ''); return Principal.mostrarLogin('Sessão encerrada por inatividade. Entre novamente.'); }
    if (!App.token) return Principal.mostrarLogin();
    Principal.carregarSessao().catch(function () { Principal.mostrarLogin(); });
  },

  /** Acorda o servidor (Apps Script "dorme" quando ocioso) enquanto a pessoa digita o login: a primeira chamada fica bem mais rápida. */
  aquecerServidor: function () {
    if (App.aquecido && Date.now() - App.aquecido < 4 * 60 * 1000) return;
    App.aquecido = Date.now();
    const antes = App.silencioso; App.silencioso = true;
    try { api('sistema.info').catch(function () { /* só aquecimento */ }); } finally { App.silencioso = antes; }
  },

  ICONE_BALANCA: ['M12 3v18', 'M8 21h8', 'M4 7h16', 'M4 7l-2.5 6a3 3 0 0 0 5 0L4 7z', 'M20 7l-2.5 6a3 3 0 0 0 5 0L20 7z'],

  /** Cabeçalho visual das telas de entrada: faixa em degradê, logotipo (balança), marca SISPROC e slogan. */
  cabecalhoLogin: function () {
    return h('div', { class: 'login-topo' }, h('div', { class: 'logo-circulo' }, svgIcone(Principal.ICONE_BALANCA, 'logo-ico', 34)),
      h('div', { class: 'marca-login' }, h('strong', null, 'SISPROC')),
      h('span', { class: 'brilho', 'aria-hidden': 'true' }));
  },
  rodapeLogin: function () {
    return h('div', { class: 'login-rodape' }, h('span', null, 'Seus dados são tratados conforme a LGPD (Lei 13.709/2018).'));
  },

  mostrarLogin: function (aviso) {
    try { Principal.mostrarLicenca(false); } catch (e) { /* ignora */ }
    Principal.pararInatividade();
    Principal.aquecerServidor();
    const ident = h('input', { type: 'text', autocomplete: 'username', 'aria-label': 'E-mail' });
    const senha = h('input', { type: 'password', autocomplete: 'current-password', 'aria-label': 'Senha' });
    const msg = h('div', { class: 'aviso verm', hidden: true, role: 'alert' });
    function entrar() {
      msg.hidden = true;
      api('auth.login', { identificador: ident.value, senha: senha.value }).then(function (r) { App.token = r.token; Armazem.gravar('sgp_tk', r.token); Principal.marcarAtividade(true); return Principal.carregarSessao(r); })
        .catch(function (e) { msg.textContent = e.message; msg.hidden = false; });
    }

    montar(document.getElementById('app'), h('div', { class: 'login-wrap' }, h('form', { class: 'login-card com-topo', onsubmit: function (ev) { ev.preventDefault(); entrar(); } },
      Principal.cabecalhoLogin(),
      h('div', { class: 'login-corpo' }, aviso ? h('div', { class: 'aviso' }, aviso) : null, msg,
        h('div', { class: 'campo' }, h('label', null, 'E-mail'), ident), h('div', { class: 'campo' }, h('label', null, 'Senha'), senha),
        h('button', { class: 'btn primario', type: 'submit', style: { width: '100%', justifyContent: 'center' } }, 'Entrar'),
        h('div', { class: 'linha-botoes esq' }, h('button', { class: 'link', type: 'button', onclick: function () { Principal.esqueciSenha(ident.value); } }, 'Esqueci minha senha')),
        Principal.rodapeLogin()))));
    ident.focus();
  },

  /** Recuperação de senha em duas etapas: 1) informa e-mail/CPF; 2) código de 8 dígitos recebido por e-mail + nova senha. */
  esqueciSenha: function (inicial) {
    const ident = h('input', { type: 'text', autocomplete: 'username', value: inicial || '', 'aria-label': 'E-mail' });
    const msg = h('div', { class: 'aviso verm', hidden: true, role: 'alert' });
    const voltar = h('button', { class: 'link', type: 'button', onclick: function () { Principal.mostrarLogin(); } }, '‹ Voltar ao login');
    function etapa2(identificador, info) {
      const cod = h('input', { type: 'text', inputmode: 'numeric', maxlength: 8, autocomplete: 'one-time-code', 'aria-label': 'Código recebido' });
      const n = h('input', { type: 'password', autocomplete: 'new-password' }), c = h('input', { type: 'password', autocomplete: 'new-password' });
      const m2 = h('div', { class: 'aviso verm', hidden: true, role: 'alert' });
      montar(document.getElementById('app'), h('div', { class: 'login-wrap' }, h('form', { class: 'login-card com-topo', onsubmit: function (ev) {
        ev.preventDefault(); m2.hidden = true;
        if (n.value !== c.value) { m2.textContent = 'A confirmação não confere com a nova senha.'; m2.hidden = false; return; }
        api('auth.redefinirComCodigo', { identificador: identificador, codigo: cod.value, novaSenha: n.value })
          .then(function () { Principal.mostrarLogin('Senha redefinida com sucesso. Entre com a nova senha.'); })
          .catch(function (e) { m2.textContent = e.message; m2.hidden = false; });
      } }, Principal.cabecalhoLogin(), h('div', { class: 'login-corpo' }, h('h2', null, 'Definir nova senha'),
        h('div', { class: 'aviso' }, info || 'Se o cadastro existir, enviamos um código de 8 dígitos para o e-mail cadastrado. Ele vale por 15 minutos.'), m2,
        h('div', { class: 'campo' }, h('label', null, 'Código recebido por e-mail'), cod), h('div', { class: 'campo' }, h('label', null, 'Nova senha (mín. 8, com letras e números)'), n), h('div', { class: 'campo' }, h('label', null, 'Confirmar nova senha'), c),
        h('button', { class: 'btn primario', type: 'submit', style: { width: '100%', justifyContent: 'center' } }, 'Redefinir senha'),
        h('div', { class: 'linha-botoes esq' }, voltar), Principal.rodapeLogin()))));
      cod.focus();
    }
    montar(document.getElementById('app'), h('div', { class: 'login-wrap' }, h('form', { class: 'login-card com-topo', onsubmit: function (ev) {
      ev.preventDefault(); msg.hidden = true;
      if (!ident.value.trim()) { msg.textContent = 'Informe seu e-mail.'; msg.hidden = false; return; }
      api('auth.esqueciSenha', { identificador: ident.value.trim() }).then(function (r) { etapa2(ident.value.trim(), r && r.mensagem); }).catch(function (e) { msg.textContent = e.message; msg.hidden = false; });
    } }, Principal.cabecalhoLogin(), h('div', { class: 'login-corpo' }, h('h2', null, 'Esqueci minha senha'),
      h('p', { class: 'dica' }, 'Informe seu e-mail. Enviaremos um código de verificação para o e-mail cadastrado.'), msg,
      h('div', { class: 'campo' }, h('label', null, 'E-mail'), ident),
      h('button', { class: 'btn primario', type: 'submit', style: { width: '100%', justifyContent: 'center' } }, 'Enviar código'),
      h('div', { class: 'linha-botoes esq' }, voltar), Principal.rodapeLogin()))));
    ident.focus();
  },

  carregarSessao: function (pre) {
    const pronto = pre && pre.estado && pre.metadados; // vindo do login: sem novas idas ao servidor
    return Promise.all([pronto ? Promise.resolve(pre.estado) : api('auth.estado'), pronto ? Promise.resolve(pre.metadados) : (App.meta ? Promise.resolve(App.meta) : api('sistema.metadados'))]).then(function (r) {
      App.estado = r[0]; App.meta = r[1]; Refs.limpar();
      if (App.estado.usuario.trocarSenha) return Principal.trocaObrigatoria();
      if (App.estado.usuario.lgpdPendente) return Lgpd.telaAceite();
      App.rota = Principal.paginaInicial(); try { history.replaceState(null, '', App.rota); } catch (e) { /* iframe isolado: ignora */ }
      Principal.montarShell(); Principal.rotear();
    });
  },
  recarregarEstado: function (manterRota) {
    return api('auth.estado').then(function (e) { App.estado = e; Principal.montarShell(); if (manterRota) Principal.rotear(); });
  },

  trocaObrigatoria: function () {
    const a = h('input', { type: 'password', autocomplete: 'current-password' }), n = h('input', { type: 'password', autocomplete: 'new-password' }), c = h('input', { type: 'password', autocomplete: 'new-password' });
    const msg = h('div', { class: 'aviso verm', hidden: true, role: 'alert' });
    montar(document.getElementById('app'), h('div', { class: 'login-wrap' }, h('form', { class: 'login-card', onsubmit: function (ev) {
      ev.preventDefault();
      if (n.value !== c.value) { msg.textContent = 'A confirmação não confere com a nova senha.'; msg.hidden = false; return; }
      api('auth.alterarSenha', { senhaAtual: a.value, novaSenha: n.value }).then(function () { toast('Senha alterada.', 'ok'); App.estado.usuario.trocarSenha = false; return Principal.carregarSessao(); }).catch(function (e) { msg.textContent = e.message; msg.hidden = false; });
    } }, h('h1', null, 'Defina sua senha'), h('p', null, 'Por segurança, troque a senha temporária antes de continuar. Use no mínimo 8 caracteres com letras e números.'), msg,
      h('div', { class: 'campo' }, h('label', null, 'Senha atual (temporária)'), a), h('div', { class: 'campo' }, h('label', null, 'Nova senha'), n), h('div', { class: 'campo' }, h('label', null, 'Confirmar nova senha'), c),
      h('button', { class: 'btn primario', type: 'submit', style: { width: '100%', justifyContent: 'center' } }, 'Salvar nova senha'),
      h('button', { class: 'btn', type: 'button', style: { width: '100%', justifyContent: 'center', marginTop: '8px' }, onclick: function () { Principal.sair(); } }, 'Sair'))));
  },

  sair: function (aviso) {
    const msg = typeof aviso === 'string' ? aviso : undefined;
    Principal.pararInatividade();
    const tk = App.token;
    // a tela de login aparece na hora, sem esperar o servidor; o encerramento da sessão no servidor segue em segundo plano
    if (tk) { const antes = App.silencioso; App.silencioso = true; try { api('auth.logout').catch(function () { /* sessão expira sozinha */ }); } finally { App.silencioso = antes; } }
    App.token = ''; App.estado = null; Armazem.gravar('sgp_tk', ''); Armazem.gravar('sgp_ult', ''); App.rota = '';
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* iframe isolado: ignora */ }
    document.querySelectorAll('.modal-fundo, .fundo-modal, .menu-acoes').forEach(function (x) { if (x.parentNode) x.parentNode.removeChild(x); });
    Principal.mostrarLogin(msg);
  },

  /** Última atividade guardada (sobrevive a recarregar/retomar a aba): ao voltar depois do tempo limite, vai direto ao login. */
  marcarAtividade: function (forcar) {
    const agora = Date.now();
    if (!forcar && App.inatGravado && agora - App.inatGravado < 5000) return;
    App.inatGravado = agora; Armazem.gravar('sgp_ult', String(agora));
  },
  expirouPorInatividade: function () {
    const ult = Number(Armazem.ler('sgp_ult')) || 0;
    return !!(App.token && ult && Date.now() - ult > (App.inatMs || 15 * 60 * 1000));
  },
  verificarInatividade: function () {
    if (!App.token) return;
    if (Principal.expirouPorInatividade() || (App.inatUltimo && Date.now() - App.inatUltimo > (App.inatMs || 15 * 60 * 1000))) {
      Principal.pararInatividade(); Principal.sair('Sessão encerrada por inatividade. Entre novamente.');
    }
  },

  /** Encerramento automático por inatividade: avisa 1 minuto antes e sai da aplicação ao esgotar o tempo (padrão 15 min). */
  iniciarInatividade: function () {
    if (App.inatTimer) return;
    App.inatMs = App.inatMs || 15 * 60 * 1000; App.inatAvisoMs = App.inatAvisoMs || 60 * 1000;
    App.inatUltimo = Date.now();
    const marcar = function () { if (!App.inatAviso) { App.inatUltimo = Date.now(); Principal.marcarAtividade(); } };
    App.inatOuvintes = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'wheel'];
    App.inatOuvintes.forEach(function (ev) { window.addEventListener(ev, marcar, { passive: true, capture: true }); });
    App.inatMarcar = marcar;
    Principal.marcarAtividade(true);
    App.inatVisivel = function () { if (document.visibilityState === 'visible') Principal.verificarInatividade(); };
    document.addEventListener('visibilitychange', App.inatVisivel); window.addEventListener('pageshow', App.inatVisivel); window.addEventListener('focus', App.inatVisivel);
    App.inatTimer = setInterval(function () {
      if (!App.token) return;
      const falta = App.inatMs - (Date.now() - App.inatUltimo);
      if (falta <= 0) { Principal.pararInatividade(); Principal.sair('Sessão encerrada por inatividade. Entre novamente.'); return; }
      if (falta <= App.inatAvisoMs) {
        if (!App.inatAviso) {
          const sec = h('strong', null, '');
          App.inatSec = sec;
          App.inatAviso = h('div', { class: 'aviso-inatividade', role: 'alertdialog', 'aria-live': 'assertive' },
            h('p', null, 'Sua sessão será encerrada por inatividade em ', sec, ' s.'),
            h('button', { class: 'btn primario', type: 'button', onclick: function () { Principal.continuarConectado(); } }, 'Continuar conectado'));
          document.body.appendChild(App.inatAviso);
        }
        App.inatSec.textContent = String(Math.max(0, Math.ceil(falta / 1000)));
      }
    }, 1000);
  },

  continuarConectado: function () {
    App.inatUltimo = Date.now(); Principal.marcarAtividade(true);
    if (App.inatAviso) { App.inatAviso.remove(); App.inatAviso = null; }
    api('auth.estado').catch(function () { /* se a sessão já expirou no servidor, o fluxo normal volta ao login */ });
  },

  pararInatividade: function () {
    if (App.inatTimer) { clearInterval(App.inatTimer); App.inatTimer = null; }
    if (App.inatOuvintes && App.inatMarcar) App.inatOuvintes.forEach(function (ev) { window.removeEventListener(ev, App.inatMarcar, { capture: true }); });
    App.inatOuvintes = null;
    if (App.inatVisivel) { document.removeEventListener('visibilitychange', App.inatVisivel); window.removeEventListener('pageshow', App.inatVisivel); window.removeEventListener('focus', App.inatVisivel); App.inatVisivel = null; }
    if (App.inatAviso) { App.inatAviso.remove(); App.inatAviso = null; }
  },

  /** "Todas as empresas": listas somente leitura reunindo os dados de todas as empresas do usuário. */
  todasEmpresas: function () { App.todas = true; Refs.limpar(); App.rota = '#/consolidado'; Principal.rotear(); },
  /** Altura do topo fixo (usada para fixar os títulos das tabelas ao rolar). */
  medirTopo: function () {
    const t = document.querySelector('.topo');
    if (t) document.documentElement.style.setProperty('--topo-h', (t.offsetHeight - 1) + 'px');
    if (!Principal._medindo) { Principal._medindo = true; window.addEventListener('resize', function () { Principal.medirTopo(); }); }
  },
  /** Telas que trabalham com uma empresa por vez. */
  SO_UMA_EMPRESA: ['processo', 'movimentacoes', 'audiencias', 'documentos', 'financeiro', 'relatorios', 'auditoria', 'lgpd', 'config'],
  trocarEmpresa: function (id) {
    App.todas = false;
    api('auth.selecionarEmpresa', { idEmpresa: id }).then(function () { Refs.limpar(); return Principal.recarregarEstado(false); }).then(function () {
      // permanece na tela atual (ex.: Perfis e permissões, Usuários); só volta ao painel se a tela era de um registro da empresa anterior
      const atual = location.hash || '';
      App.rota = (!atual || /^#\/consolidado/.test(atual) || /^#\/(processo\/|dashboard|consolidado)/.test(atual) || (Principal.SO_UMA_EMPRESA.indexOf(atual.replace(/^#\//, '').split('/')[0]) >= 0 && /^#\/(processo)\//.test(atual))) ? '#/dashboard' : atual;
      Principal.rotear();
    }).catch(erro);
  },

  senhaPropria: function () {
    const a = h('input', { type: 'password', autocomplete: 'current-password' }), n = h('input', { type: 'password', autocomplete: 'new-password' });
    modal({ titulo: 'Alterar minha senha', estreito: true, corpo: [h('div', { class: 'campo' }, h('label', null, 'Senha atual'), a), h('div', { class: 'campo' }, h('label', null, 'Nova senha'), n)],
      botoes: [{ texto: 'Cancelar' }, { texto: 'Alterar', classe: 'primario', fecha: false, acao: function (btn, fechar) { api('auth.alterarSenha', { senhaAtual: a.value, novaSenha: n.value }).then(function () { toast('Senha alterada.', 'ok'); fechar(); }).catch(erro); return { then: true }; } }] });
  },

  /** Itens de menu conforme perfil/permissões (o servidor revalida cada ação). */
  menu: function () {
    const p = App.estado.permissoes || {}, g = App.estado.adminGeral, sem = !App.estado.idEmpresaAtiva;
    const m = [];
    const ad = []; if (g) ad.push({ r: 'Empresas', h: '#/empresas' });
    if (!sem) { if (p.GERENCIAR_USUARIOS || g) ad.push({ r: 'Usuários', h: '#/usuarios' }, { r: 'Configurações', h: '#/config' }); if (g) ad.push({ r: 'Perfis e permissões', h: '#/perfis' }); if (p.GERENCIAR_USUARIOS || g) ad.push({ r: 'LGPD / Encarregado', h: '#/lgpd' }); }
    if (g || App.estado.empresas.length > 1) m.push({ grupo: 'Administração', itens: [{ r: 'Visão Geral', h: '#/consolidado' }] });
    if (sem) { if (ad.length) m.push({ grupo: 'Gestão', itens: ad }); return Principal.ordenarMenu(m); }
    m.push({ grupo: 'Cadastros', itens: [['EMPREGADOS', 'Empregados'], ['ADVOGADOS', 'Advogados'], ['RECLAMANTES', 'Reclamantes'], ['TESTEMUNHAS', 'Testemunhas'], ['CARGOS', 'Cargos'], ['DEPARTAMENTOS', 'Departamentos']].map(function (x) { return { r: x[1], h: '#/cadastro/' + x[0] }; }) });
    m.push({ grupo: 'Tabelas auxiliares', itens: Object.keys(App.meta.entidades).filter(function (k) { return App.meta.entidades[k].auxiliar && k !== 'CARGOS' && k !== 'DEPARTAMENTOS'; }).map(function (k) { return { r: App.meta.entidades[k].plural, h: '#/cadastro/' + k }; }) });
    m.push({ grupo: 'Operação', itens: [{ r: 'Painel', h: '#/dashboard' }, { r: 'Processos', h: '#/processos' }, { r: 'Movimentações', h: '#/movimentacoes' }, { r: 'Audiências', h: '#/audiencias' }, { r: 'Prazos', h: '#/prazos' }, { r: 'Documentos', h: '#/documentos' }].concat(p.ACESSAR_FINANCEIRO ? [{ r: 'Financeiro', h: '#/financeiro' }] : []) });
    const an = []; if (p.ACESSAR_RELATORIOS) an.push({ r: 'Relatórios', h: '#/relatorios' }, { r: 'Auditoria', h: '#/auditoria' });
    if (an.length) m.push({ grupo: 'Análise', itens: an });
    if (ad.length) m.push({ grupo: 'Gestão', itens: ad });
    return Principal.ordenarMenu(m);
  },
  /** Itens de cada grupo em ordem alfabética. */
  ordenarMenu: function (m) {
    m.forEach(function (g) { g.itens.sort(function (a, b) { return String(a.r).localeCompare(String(b.r), 'pt-BR', { sensitivity: 'base' }); }); });
    return m;
  },

  /** Página exibida ao abrir a aplicação: sempre a Visão Geral (quando disponível); senão o Painel da empresa. */
  paginaInicial: function () {
    const g = App.estado.adminGeral;
    if (g || App.estado.empresas.length > 1) return '#/consolidado';
    return App.estado.idEmpresaAtiva ? '#/dashboard' : '#/consolidado';
  },

  montarShell: function () {
    try { Principal.mostrarLicenca(true); Principal.atualizarLicenca(); } catch (e) { /* não impede o sistema */ }
    const varias = App.estado.empresas.length > 1;
    const opcoesEmp = App.estado.empresas.map(function (e) { return h('option', { value: e.ID_EMPRESA, selected: !App.todas && e.ID_EMPRESA === App.estado.idEmpresaAtiva }, e.NOME_FANTASIA || e.RAZAO_SOCIAL); });
    if ((varias || App.estado.adminGeral) && App.estado.idEmpresaAtiva) opcoesEmp.unshift(h('option', { value: '__TODAS__', selected: !!App.todas }, 'Todas as empresas'));
    const sel = h('select', { 'aria-label': 'Empresa ativa', onchange: function () { if (sel.value === '__TODAS__') Principal.todasEmpresas(); else Principal.trocarEmpresa(sel.value); } }, opcoesEmp);
    const fundo = h('div', { class: 'fundo-menu', hidden: true, onclick: function () { lateral.classList.remove('aberta'); fundo.hidden = true; } });
    const lateral = h('aside', { class: 'lateral', id: 'lateral' }, h('div', { class: 'marca' }, h('span', { class: 'logo-menu' }, svgIcone(Principal.ICONE_BALANCA, 'logo-ico', 22)), h('span', { class: 'rot' }, 'SISPROC'), h('button', { class: 'fechar-menu', type: 'button', 'aria-label': 'Fechar menu', onclick: function () { lateral.classList.remove('aberta'); fundo.hidden = true; } }, '×')),
      h('nav', { 'aria-label': 'Menu principal' }, Principal.menu().map(function (g, gi) {
        const lista = h('div', { class: 'itens' }, g.itens.map(function (i) { return h('a', { href: i.h, 'data-h': i.h, onclick: function () { lateral.classList.remove('aberta'); fundo.hidden = true; Principal.fecharOutrosGrupos(caixa); } }, i.r); }));
        const cab = h('button', { type: 'button', class: 'grupo', 'aria-expanded': 'false', title: g.grupo }, Principal.icone(g.grupo), h('span', { class: 'rot' }, g.grupo), h('span', { class: 'seta', 'aria-hidden': 'true' }, '▸'));
        const caixa = h('div', { class: 'gm', 'data-g': g.grupo }, cab, lista);
        cab.addEventListener('click', function () { Principal.alternarGrupo(caixa); });
        return caixa;
      })));
    // no computador, ao aproximar o mouse (ou focar) o menu mostra o grupo do último item selecionado
    lateral.addEventListener('mouseenter', function () { if (window.matchMedia('(min-width:861px)').matches) Principal.revelarAtivo(true); });
    const topo = h('header', { class: 'topo' }, h('button', { class: 'btn menu-btn', type: 'button', 'aria-label': 'Abrir menu', onclick: function () {
        const ab = lateral.classList.toggle('aberta'); fundo.hidden = !ab;
        if (ab) { lateral.querySelectorAll('.gm').forEach(function (g) { Principal.alternarGrupo(g, false); }); Principal.revelarAtivo(true); } // no celular o menu abre recolhido, exceto o grupo do último item selecionado
      } }, '☰'),
      h('div', { class: 'topo-empresa' }, h('div', { class: 'marca-topo' }, h('span', { class: 'logo-topo' }, svgIcone(Principal.ICONE_BALANCA, 'logo-ico', 22)), h('span', { class: 'rot-topo' }, 'SISPROC')), App.estado.empresas.length ? sel : h('span', null, 'Sem empresa vinculada')), h('span', { class: 'esp' }), Principal.perfilTopo());
    montar(document.getElementById('app'), h('div', { class: 'shell' }, lateral, fundo, h('div', { class: 'principal' }, topo, h('main', { class: 'conteudo', id: 'conteudo', tabindex: '-1' }))));
    Principal.iniciarInatividade();
  },

  /** Ícones (SVG de traço) de cada grupo do menu; criados via DOM, sem innerHTML. */
  icone: function (grupo) {
    const D = {
      'Administração': ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'],
      'Operação': ['M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z', 'M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16'],
      'Cadastros': ['M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2', 'M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z', 'M23 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75'],
      'Tabelas auxiliares': ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'],
      'Análise': ['M18 20V10', 'M12 20V4', 'M6 20v-6'],
      'Gestão': ['M4 21v-7', 'M4 10V3', 'M12 21v-9', 'M12 8V3', 'M20 21v-5', 'M20 12V3', 'M1 14h6', 'M9 8h6', 'M17 16h6']
    };
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'ico'); svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
    (D[grupo] || ['M12 12h.01']).forEach(function (d) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.appendChild(p); });
    return svg;
  },

  /** Abre o grupo que contém o último item selecionado (item destacado) e o deixa visível na lista. */
  revelarAtivo: function (rolar) {
    const a = document.querySelector('.lateral a.ativo'); if (!a) return;
    const g = a.closest('.gm'); if (g && !g.classList.contains('aberto')) Principal.alternarGrupo(g, true);
    if (rolar && a.scrollIntoView) { try { a.scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignora */ } }
  },

  /** Ao abrir um item de um grupo, fecha os demais grupos que estavam abertos e mantém aberto o grupo do item. */
  fecharOutrosGrupos: function (caixa) {
    document.querySelectorAll('.lateral .gm').forEach(function (g) { if (g !== caixa && g.classList.contains('aberto')) Principal.alternarGrupo(g, false); });
    if (!caixa.classList.contains('aberto')) Principal.alternarGrupo(caixa, true);
  },

  /** Abre/fecha um grupo do menu lateral e lembra a escolha durante a sessão. */
  alternarGrupo: function (caixa, abrir) {
    const aberto = abrir === undefined ? !caixa.classList.contains('aberto') : abrir;
    caixa.classList.toggle('aberto', aberto);
    caixa.querySelector('.grupo').setAttribute('aria-expanded', aberto ? 'true' : 'false');
    caixa.querySelector('.seta').textContent = aberto ? '▾' : '▸';
    App.gruposAbertos = App.gruposAbertos || {};
    App.gruposAbertos[caixa.getAttribute('data-g')] = aberto;
  },

  /** Canto superior direito: foto (ou iniciais) do usuário; ao clicar abre o menu (alterar foto, senha, sair). */
  perfilTopo: function () {
    const u = App.estado.usuario;
    const iniciais = String(u.nome || '?').trim().split(/\s+/).slice(0, 2).map(function (p) { return p.charAt(0).toUpperCase(); }).join('');
    const av = h('button', { type: 'button', class: 'avatar', title: u.nome, 'aria-label': 'Menu do usuário', 'aria-haspopup': 'true', 'aria-expanded': 'false' });
    const pintar = function () {
      limpar(av);
      if (u.foto) anexar(av, h('img', { src: u.foto, alt: 'Foto de ' + u.nome })); else anexar(av, h('span', null, iniciais));
    };
    pintar();
    const arq = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', hidden: true });
    arq.addEventListener('change', function () {
      const f = arq.files && arq.files[0]; if (!f) return;
      if (f.size > 8 * 1024 * 1024) return toast('Escolha uma imagem de até 8 MB.', 'erro');
      const url = URL.createObjectURL(f), img = new Image();
      img.onload = function () {
        const t = 128, c = document.createElement('canvas'); c.width = t; c.height = t;
        const lado = Math.min(img.width, img.height), sx = (img.width - lado) / 2, sy = (img.height - lado) / 2;
        c.getContext('2d').drawImage(img, sx, sy, lado, lado, 0, 0, t, t);
        URL.revokeObjectURL(url);
        api('auth.salvarFoto', { foto: c.toDataURL('image/jpeg', 0.8) }).then(function (r) { u.foto = r.foto; pintar(); toast('Foto atualizada.', 'ok'); }).catch(function (e) { toast(e.message, 'erro'); });
      };
      img.onerror = function () { URL.revokeObjectURL(url); toast('Não foi possível ler a imagem.', 'erro'); };
      img.src = url; arq.value = '';
    });
    const caixa = h('div', { class: 'menu-usuario', hidden: true, role: 'menu' });
    const fechar = function () { caixa.hidden = true; av.setAttribute('aria-expanded', 'false'); };
    const item = function (rot, fn) { return h('button', { type: 'button', role: 'menuitem', onclick: function () { fechar(); fn(); } }, rot); };
    anexar(caixa, [h('div', { class: 'cab' }, h('strong', null, u.nome), h('small', null, u.email || ''), selo(u.perfil || '', 'azul')),
      item('Alterar foto', function () { arq.click(); }), item('Alterar senha', Principal.senhaPropria), item('Política de privacidade', Lgpd.modalPolitica), item('Sair', Principal.sair)]);
    av.addEventListener('click', function (ev) { ev.stopPropagation(); const abrir = caixa.hidden; caixa.hidden = !abrir; av.setAttribute('aria-expanded', abrir ? 'true' : 'false'); });
    document.addEventListener('click', function (ev) { if (!caixa.hidden && !caixa.contains(ev.target)) fechar(); });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') fechar(); });
    return h('div', { class: 'usuario-topo' }, av, arq, caixa);
  },

  rotear: function () {
    if (!App.estado || App.estado.usuario.trocarSenha || App.estado.usuario.lgpdPendente) return;
    const alvo = document.getElementById('conteudo'); if (!alvo) return;
    const hash = App.rota || location.hash || (App.estado.idEmpresaAtiva ? '#/dashboard' : (App.estado.adminGeral ? '#/empresas' : '#/consolidado'));
    const partes = hash.replace(/^#\//, '').split('/');
    if (App.todas && partes[0] === 'dashboard') partes[0] = 'consolidado';
    let pagina;
    try {
      if (App.todas && Principal.SO_UMA_EMPRESA.indexOf(partes[0]) >= 0) throw new Error('Esta tela mostra uma empresa por vez. Selecione uma empresa no campo acima.');
      switch (partes[0]) {
        case 'dashboard': pagina = Pg.dashboard(); break;
        case 'consolidado': pagina = Pg.consolidado(); break;
        case 'empresas': pagina = Adm.empresas(); break;
        case 'processos': pagina = Pg.processos(); break;
        case 'processo': pagina = Pg.processo(decodeURIComponent(partes[1] || '')); break;
        case 'movimentacoes': pagina = Pg.movimentacoes(null, false); break;
        case 'audiencias': pagina = Pg.audiencias(); break;
        case 'prazos': pagina = Cad.pagina('PRAZOS', { titulo: 'Prazos' }); break;
        case 'documentos': pagina = Pg.documentos(null, false); break;
        case 'financeiro': pagina = Pg.financeiro(); break;
        case 'cadastro': if (!App.meta.entidades[partes[1]] || ['USUARIOS'].indexOf(partes[1]) >= 0) throw new Error('Cadastro inexistente.'); pagina = Cad.pagina(partes[1], {}); break;
        case 'relatorios': pagina = Pg.relatorios(); break;
        case 'auditoria': pagina = Pg.auditoria(); break;
        case 'usuarios': pagina = Adm.usuarios(); break;
        case 'perfis': pagina = Adm.perfis(); break;
        case 'config': pagina = Adm.config(); break;
        case 'lgpd': pagina = Lgpd.pagina(); break;
        default: pagina = h('div', { class: 'aviso' }, 'Página não encontrada.');
      }
    } catch (e) { pagina = h('div', { class: 'aviso verm' }, e.message); }
    montar(alvo, pagina);
    if (App.ocupado > 0) {
      Array.prototype.slice.call(alvo.querySelectorAll('.msg-carregando, p.vazio')).forEach(function (x) { if (/^Carregando/.test(x.textContent.trim()) && x.parentNode) x.parentNode.removeChild(x); }); // evita "Carregando" em duplicidade
      Array.prototype.slice.call(alvo.querySelectorAll('.carga-pagina')).forEach(function (x) { if (x.parentNode) x.parentNode.removeChild(x); }); // um só círculo por tela
      alvo.appendChild(cargaPagina('Carregando…'));
    }
    Principal.medirTopo();
    document.querySelectorAll('.lateral a').forEach(function (a) { a.classList.toggle('ativo', hash.indexOf(a.getAttribute('data-h')) === 0); });
    // os grupos do menu começam sempre recolhidos (celular e computador); o usuário expande o que quiser
    window.scrollTo(0, 0);
  }
};

