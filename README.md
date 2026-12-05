# Campanha Solidária de Natal — Fundação Mokiti Okada

Landing page de arrecadação de doações, em três partes:

| Camada | O que faz | Onde fica |
|---|---|---|
| **GitHub Pages** | Mostra a página (HTML, CSS e JavaScript puros, sem build) | `index.html`, `css/`, `js/`, `assets/` |
| **Google Apps Script** | Recebe, valida e registra cada doação | `apps-script/Code.gs` |
| **Google Sheets** | Banco de dados e controle da arrecadação | aba **Doações** (dados) e **Resumo** (totais) |

```
index.html            página
css/style.css         visual
js/config.js          URL do Apps Script + listas de itens, unidades e vínculos
js/main.js            formulário (máscaras, validação, envio)
assets/img/           imagens
apps-script/Code.gs   código do servidor (colado no Apps Script, não é publicado no site)
```

## Passo 1 — Planilha e Apps Script

1. Crie uma planilha em <https://sheets.new> (ex.: "Campanha de Natal — Doações").
2. Menu **Extensões ▸ Apps Script**. Apague o código de exemplo e cole todo o conteúdo de `apps-script/Code.gs`. Salve.
3. No seletor de funções (topo), escolha **`configurarPlanilha`** e clique em **Executar**. O Google pede autorização uma vez — aceite. Isso cria as abas **Doações** e **Resumo**.
4. (Opcional) Execute **`testarRegistro`** e confira se apareceram 2 linhas de teste na aba **Doações**. Depois apague essas linhas.
5. **Implantar ▸ Nova implantação ▸ tipo "App da Web"**
   - *Executar como:* **Eu**
   - *Quem pode acessar:* **Qualquer pessoa**
6. Copie a **URL do app da Web** (termina em `/exec`). Abrir essa URL no navegador deve mostrar `{"ok":true,...}`.

## Passo 2 — Ligar a página ao Apps Script

Em `js/config.js`, cole a URL:

```js
APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycb.../exec",
```

## Passo 3 — Publicar no GitHub Pages

1. Crie um repositório no GitHub e envie esta pasta (`index.html`, `css/`, `js/`, `assets/`, `.nojekyll`; a pasta `apps-script/` pode ir junto, é só documentação).
2. No repositório: **Settings ▸ Pages ▸ Build and deployment ▸ Deploy from a branch**, branch `main`, pasta `/ (root)`.
3. Em 1–2 minutos o endereço aparece ali (`https://NOME-DA-ORGANIZACAO.github.io/NOME-DO-REPO/`).

**Endereço atual:** https://johrei-vila-matilde.github.io/natal-solidario-vm/ (repositório `natal-solidario-vm` na organização `johrei-vila-matilde`). O repositório **não** usa o nome `johrei-vila-matilde.github.io`, que ocuparia o endereço raiz da organização e deixaria os outros projetos sem lugar. Cada novo projeto da organização ganha o próprio endereço: `https://johrei-vila-matilde.github.io/NOME-DO-OUTRO-REPO/`.

## Testar sem gravar nada

Abra a página com `?demo=1` no final do endereço (ex.: `.../index.html?demo=1`). O formulário valida e mostra a tela de sucesso, mas **não envia** para a planilha.

## Manutenção

- **Mudar itens, unidades ou vínculos:** altere em `js/config.js` **e** em `apps-script/Code.gs` (listas `CATALOGO`, `UNIDADES`, `VINCULOS`). O servidor só aceita o que estiver na lista dele.
- **Itens "Outros":** todo item cujo nome começa com `Outros` (ex.: "Outros alimentos") abre, na página, o campo **"Qual é o item?"**, e a descrição passa a ser obrigatória (3 a 60 caracteres: letras, números e pontuação simples). **O que a pessoa digitar é gravado na coluna Item da aba Doações, no lugar de "Outros alimentos"**, e a coluna Categoria mostra a qual grupo pertence (ex.: Categoria "Alimentos não perecíveis", Item "Farinha de trigo"). Na aba **Resumo** o item digitado aparece com o próprio nome. Para criar um novo "Outros", basta o nome do item começar com `Outros` nas duas listas; o exemplo mostrado no campo vem de `exemploOutros` no `config.js`.
- **Depois de editar o `Code.gs`** (cole o código novo no editor do Apps Script e salve):
  1. Execute **`configurarPlanilha`** de novo. Ela atualiza o formato da aba **Doações** e refaz a aba **Resumo**, sem apagar nenhuma linha de doação. (Se uma versão anterior deste código tiver criado uma coluna K "Descrição" na aba Doações, ela não é mais usada e pode ser apagada.)
  2. *Implantar ▸ Gerenciar implantações ▸ ✏️ Editar ▸ Versão: Nova versão ▸ Implantar*. A URL continua a mesma. **Sem esse passo o site segue usando o código antigo**, que ignora o que foi digitado em "Outros" e grava só "Outros alimentos".
- **Data, local e textos:** estão direto no `index.html` (procure por "10 de dezembro" e "Johrei Center Vila Matilde").
- **Totais da arrecadação:** aba **Resumo** — atualiza sozinha (por categoria/item/unidade e contagem de membros, frequentadores e primeira vez).

## O que o servidor garante

- Valida nome, idade (1–120), vínculo, telefone (10–11 dígitos), itens, quantidade (inteiro 1–9999) e unidade, **sempre no servidor** — a validação do navegador é só conforto.
- Aceita só itens/unidades/vínculos das listas oficiais.
- Exige descrição nos itens "Outros" e recusa textos que começam com `=`, `+`, `-` ou `@` (viram fórmula na planilha) ou que têm código/HTML.
- Reenvio do mesmo formulário (queda de conexão) **não duplica** o registro.
- Campo-isca anti-robô e bloqueio de textos que virariam fórmula na planilha.
- Cada doação gera um **protocolo** (`NAT-AAMMDD-XXXXX`) mostrado à pessoa e gravado nas linhas.

## Privacidade

A planilha guarda **nome, idade e telefone**. Mantenha o compartilhamento da planilha restrito à organização da campanha e apague os dados quando a campanha acabar.
