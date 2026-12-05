/**
 * Campanha Solidária de Natal — Fundação Mokiti Okada
 * Google Apps Script: recebe, valida e registra as doações no Google Sheets.
 *
 * COMO USAR (resumo — o passo a passo completo está no README.md):
 *  1. Crie uma planilha no Google Sheets.
 *  2. Na planilha: Extensões ▸ Apps Script. Apague o código de exemplo e cole este arquivo.
 *  3. Execute a função  configurarPlanilha  uma vez (autorize quando o Google pedir).
 *  4. Implantar ▸ Nova implantação ▸ App da Web
 *       Executar como: Eu  |  Quem pode acessar: Qualquer pessoa
 *  5. Copie a URL terminada em /exec para  js/config.js  (APPS_SCRIPT_URL).
 *
 * IMPORTANTE: as listas VINCULOS, UNIDADES e CATALOGO abaixo precisam ser
 * iguais às de js/config.js — o servidor só aceita valores que estejam nelas.
 */

/* ======================== Configuração ======================== */

var ABA_DOACOES = 'Doações';
var ABA_RESUMO = 'Resumo';

var VINCULOS = ['Membro', 'Frequentador', 'Primeira vez'];
var UNIDADES = ['Unidades', 'Kg', 'Litros', 'Pacotes', 'Caixas', 'Fardos'];

var CATALOGO = {
  'Alimentos não perecíveis': [
    'Arroz', 'Feijão', 'Macarrão', 'Óleo', 'Açúcar', 'Café',
    'Leite em pó', 'Enlatados', 'Outros alimentos'
  ],
  'Brinquedos (novos)': [
    'Boneca', 'Carrinho', 'Bola', 'Jogo', 'Pelúcia',
    'Brinquedo educativo', 'Outros brinquedos'
  ],
  'Produtos de higiene pessoal': [
    'Sabonete', 'Creme dental', 'Escova de dentes', 'Shampoo',
    'Absorvente', 'Papel higiênico', 'Outros itens de higiene'
  ],
  'Produtos de limpeza': [
    'Detergente', 'Sabão em pó', 'Desinfetante', 'Esponja',
    'Saco de lixo', 'Outros itens de limpeza'
  ]
};

var CABECALHO = [
  'Data/Hora', 'Protocolo', 'Nome', 'Idade', 'Vínculo', 'Telefone',
  'Categoria', 'Item', 'Quantidade', 'Unidade'
];

// Itens cujo nome começa com "Outros" exigem que a pessoa descreva o que está doando.
// O texto digitado é gravado na coluna "Item" (no lugar de "Outros ..."); a coluna
// "Categoria" continua mostrando a qual grupo ele pertence.
var REGEX_OUTROS = /^Outros\b/;
var REGEX_DESCRICAO = /^[\p{L}\p{N}][\p{L}\p{N} ,.'’\-\/()+&%ºª]{2,59}$/u;

var MAX_ITENS = 15;
var MAX_BODY = 20000; // caracteres

/* ======================== Endpoints ======================== */

/** Teste rápido: abrir a URL /exec no navegador deve mostrar {"ok":true,...}. */
function doGet() {
  return resposta_({ ok: true, servico: 'Campanha Solidária de Natal' });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return resposta_({ ok: false, error: 'Requisição vazia.' });
    }
    if (e.postData.contents.length > MAX_BODY) {
      return resposta_({ ok: false, error: 'Requisição muito grande.' });
    }

    var dados;
    try { dados = JSON.parse(e.postData.contents); }
    catch (err) { return resposta_({ ok: false, error: 'Formato inválido.' }); }

    // Honeypot: robôs preenchem, pessoas não. Finge sucesso e não grava nada.
    if (dados && dados.website) {
      return resposta_({ ok: true, protocolo: 'OK' });
    }

    var v = validar_(dados);
    if (!v.ok) return resposta_({ ok: false, error: v.error });

    lock.waitLock(20000); // evita gravações simultâneas se misturarem

    // Reenvio do mesmo formulário (ex.: conexão caiu depois de gravar): não duplica.
    var cache = CacheService.getScriptCache();
    var chave = 'req_' + v.requestId;
    var jaGravado = cache.get(chave);
    if (jaGravado) {
      return resposta_({ ok: true, protocolo: jaGravado, repetido: true });
    }

    var protocolo = gerarProtocolo_();
    var aba = garantirAbas_().doacoes;
    var agora = new Date();
    var linhas = v.itens.map(function (it) {
      return [
        agora, protocolo, v.nome, v.idade, v.vinculo, v.telefone,
        it.categoria, it.item, it.quantidade, it.unidade
      ];
    });
    var inicio = aba.getLastRow() + 1;
    aba.getRange(inicio, 1, linhas.length, CABECALHO.length).setValues(linhas);
    SpreadsheetApp.flush();

    cache.put(chave, protocolo, 6 * 60 * 60); // 6 horas
    return resposta_({ ok: true, protocolo: protocolo });

  } catch (err) {
    console.error(err && err.stack ? err.stack : err);
    return resposta_({ ok: false, error: 'Erro no servidor. Tente novamente em instantes.' });
  } finally {
    try { lock.releaseLock(); } catch (e2) { /* não estava travado */ }
  }
}

/* ======================== Validação ======================== */

function validar_(d) {
  if (!d || typeof d !== 'object') return { ok: false, error: 'Dados inválidos.' };

  var requestId = String(d.requestId || '').replace(/[^A-Za-z0-9\-_]/g, '').slice(0, 64);
  if (requestId.length < 8) return { ok: false, error: 'Requisição inválida. Recarregue a página.' };

  var nome = limpar_(d.nome, 100);
  if (nome.length < 3 || !/^[\p{L}][\p{L}' .\-]{2,99}$/u.test(nome)) {
    return { ok: false, error: 'Informe um nome válido.' };
  }

  var idade = Number(d.idade);
  if (!isFinite(idade) || Math.floor(idade) !== idade || idade < 1 || idade > 120) {
    return { ok: false, error: 'Idade inválida.' };
  }

  var vinculo = String(d.vinculo || '');
  if (VINCULOS.indexOf(vinculo) === -1) return { ok: false, error: 'Escolha o vínculo com o Johrei Center.' };

  var telefone = '';
  if (d.telefone) {
    var dig = String(d.telefone).replace(/\D+/g, '');
    if (dig.length < 10 || dig.length > 11) return { ok: false, error: 'Telefone inválido.' };
    telefone = dig.length === 11
      ? '(' + dig.substr(0, 2) + ') ' + dig.substr(2, 5) + '-' + dig.substr(7)
      : '(' + dig.substr(0, 2) + ') ' + dig.substr(2, 4) + '-' + dig.substr(6);
  }

  if (!Array.isArray(d.itens) || d.itens.length < 1) return { ok: false, error: 'Adicione ao menos um item.' };
  if (d.itens.length > MAX_ITENS) return { ok: false, error: 'Máximo de ' + MAX_ITENS + ' itens por registro.' };

  var mapa = mapaItens_();
  var itens = [];
  for (var i = 0; i < d.itens.length; i++) {
    var it = d.itens[i] || {};
    var nomeItem = String(it.item || '');
    var categoria = mapa[nomeItem];
    if (!categoria) return { ok: false, error: 'Item inválido: ' + limpar_(nomeItem, 40) };

    var qtd = Number(it.quantidade);
    if (!isFinite(qtd) || Math.floor(qtd) !== qtd || qtd < 1 || qtd > 9999) {
      return { ok: false, error: 'Quantidade inválida para ' + nomeItem + '.' };
    }

    var un = String(it.unidade || UNIDADES[0]);
    if (UNIDADES.indexOf(un) === -1) return { ok: false, error: 'Unidade inválida.' };

    var descricao = '';
    if (REGEX_OUTROS.test(nomeItem)) {
      descricao = limpar_(it.descricao, 200);
      if (descricao.length > 60) {
        return { ok: false, error: 'A descrição de "' + nomeItem + '" é muito longa (máximo 60 letras).' };
      }
      if (descricao.length < 3) {
        return { ok: false, error: 'Descreva o item em "' + nomeItem + '" (mínimo 3 letras).' };
      }
      if (!REGEX_DESCRICAO.test(descricao)) {
        return { ok: false, error: 'A descrição de "' + nomeItem + '" só pode ter letras, números e pontuação simples.' };
      }
      descricao = descricao.charAt(0).toLocaleUpperCase('pt-BR') + descricao.slice(1);
    }

    // Em "Outros", o que a pessoa digitou vira o próprio Item na planilha.
    itens.push({ categoria: categoria, item: descricao || nomeItem, quantidade: qtd, unidade: un });
  }

  return {
    ok: true, requestId: requestId, nome: protegerFormula_(nome), idade: idade,
    vinculo: vinculo, telefone: telefone, itens: itens
  };
}

function mapaItens_() {
  var m = {};
  Object.keys(CATALOGO).forEach(function (cat) {
    CATALOGO[cat].forEach(function (it) { m[it] = cat; });
  });
  return m;
}

/** Remove caracteres de controle, normaliza espaços e limita o tamanho. */
function limpar_(s, max) {
  return String(s == null ? '' : s)
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** Evita que um texto iniciado por = + - @ vire fórmula na planilha. */
function protegerFormula_(s) {
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

/* ======================== Planilha ======================== */

function gerarProtocolo_() {
  var t = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyMMdd');
  var rnd = Math.random().toString(36).substr(2, 5).toUpperCase();
  return 'NAT-' + t + '-' + rnd;
}

function garantirAbas_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Este script precisa estar vinculado a uma planilha (Extensões ▸ Apps Script).');

  var doacoes = ss.getSheetByName(ABA_DOACOES);
  if (!doacoes) {
    doacoes = ss.insertSheet(ABA_DOACOES, 0);
    formatarDoacoes_(doacoes);
  }
  var resumo = ss.getSheetByName(ABA_RESUMO);
  if (!resumo) {
    resumo = ss.insertSheet(ABA_RESUMO);
    montarResumo_(resumo);
  }
  return { doacoes: doacoes, resumo: resumo };
}

function formatarDoacoes_(sh) {
  sh.getRange(1, 1, 1, CABECALHO.length).setValues([CABECALHO])
    .setFontWeight('bold').setFontColor('#ffffff').setBackground('#6a0a0d')
    .setVerticalAlignment('middle');
  sh.setFrozenRows(1);
  sh.getRange('A:A').setNumberFormat('dd/MM/yyyy HH:mm:ss');
  sh.getRange('F:F').setNumberFormat('@');            // telefone como texto
  sh.getRange('D:D').setNumberFormat('0');
  sh.getRange('I:I').setNumberFormat('0');
  sh.setColumnWidths(1, 1, 150);
  sh.setColumnWidth(2, 140);
  sh.setColumnWidth(3, 240);
  sh.setColumnWidth(4, 60);
  sh.setColumnWidth(5, 110);
  sh.setColumnWidth(6, 130);
  sh.setColumnWidth(7, 190);
  sh.setColumnWidth(8, 170);
  sh.setColumnWidth(9, 90);
  sh.setColumnWidth(10, 90);
  sh.getRange('H:H').setNumberFormat('@');            // item como texto (inclui o que foi digitado em "Outros")
  var filtro = sh.getFilter();
  if (filtro) filtro.remove();
  sh.getRange(1, 1, sh.getMaxRows(), CABECALHO.length).createFilter();
}

function montarResumo_(sh) {
  sh.clear();
  sh.getRange('A1').setValue('Resumo da arrecadação').setFontSize(14).setFontWeight('bold');

  // Totais por categoria, item e unidade. Atualiza sozinho a cada nova doação.
  // O que a pessoa digitou em "Outros" já está na coluna Item, então aparece aqui com o próprio nome.
  // O {…} garante o uso de Col1…Col4. Colunas lidas de "Doações": G=Categoria, H=Item, I=Quantidade, J=Unidade
  sh.getRange('A3').setFormula(
    "=IFERROR(QUERY({'" + ABA_DOACOES + "'!G2:J}," +
    "\"select Col1, Col2, Col4, sum(Col3) where Col2 is not null " +
    "group by Col1, Col2, Col4 order by Col1, Col2, Col4 " +
    "label Col1 'Categoria', Col2 'Item', Col4 'Unidade', sum(Col3) 'Total'\", 0)," +
    "\"Ainda não há doações registradas.\")"
  );

  var D = "'" + ABA_DOACOES + "'!";
  sh.getRange('F3').setValue('Indicadores').setFontWeight('bold');
  var ind = [
    ['Registros (protocolos)', "=IFERROR(COUNTA(UNIQUE(FILTER(" + D + "B2:B," + D + "B2:B<>\"\"))),0)"],
    ['Linhas de itens', "=COUNTA(" + D + "H2:H)"],
    ['Membros', "=IFERROR(COUNTA(UNIQUE(FILTER(" + D + "B2:B," + D + "E2:E=\"Membro\"))),0)"],
    ['Frequentadores', "=IFERROR(COUNTA(UNIQUE(FILTER(" + D + "B2:B," + D + "E2:E=\"Frequentador\"))),0)"],
    ['Primeira vez', "=IFERROR(COUNTA(UNIQUE(FILTER(" + D + "B2:B," + D + "E2:E=\"Primeira vez\"))),0)"]
  ];
  for (var i = 0; i < ind.length; i++) {
    sh.getRange(4 + i, 6).setValue(ind[i][0]);
    sh.getRange(4 + i, 7).setFormula(ind[i][1]);
  }
  sh.getRange('F4:F8').setFontWeight('bold');
  sh.setColumnWidth(1, 200); sh.setColumnWidth(2, 230); sh.setColumnWidth(3, 90); sh.setColumnWidth(4, 90);
  sh.setColumnWidth(5, 30); sh.setColumnWidth(6, 180); sh.setColumnWidth(7, 80);
}

/* ======================== Utilitários (rode pelo editor) ======================== */

/** Rode UMA vez (e de novo sempre que atualizar este código): cria/atualiza as abas "Doações" e "Resumo" e pede as autorizações. */
function configurarPlanilha() {
  var abas = garantirAbas_();
  formatarDoacoes_(abas.doacoes);
  montarResumo_(abas.resumo);
  SpreadsheetApp.getActiveSpreadsheet().toast('Planilha pronta! Agora implante como App da Web (ou publique uma Nova versão da implantação).', 'Campanha de Natal', 8);
}

/** Opcional: simula um envio do site para conferir se está gravando. */
function testarRegistro() {
  var corpo = JSON.stringify({
    requestId: 'teste-' + new Date().getTime(),
    nome: 'Teste da Silva',
    idade: 30,
    vinculo: 'Membro',
    telefone: '(11) 91234-5678',
    itens: [
      { item: 'Arroz', quantidade: 2, unidade: 'Kg' },
      { item: 'Pelúcia', quantidade: 1, unidade: 'Unidades' },
      { item: 'Outros alimentos', descricao: 'farinha de trigo', quantidade: 3, unidade: 'Kg' }
    ]
  });
  var r = doPost({ postData: { contents: corpo } });
  console.log(r.getContent());
}

function resposta_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
