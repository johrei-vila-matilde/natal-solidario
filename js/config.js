/* ==========================================================================
   Configuração da Campanha Solidária de Natal
   ==========================================================================
   1) Cole abaixo a URL do Web App do Google Apps Script (termina em /exec).
      Veja o passo a passo no README.md.
   2) Se mudar a lista de itens, unidades ou vínculos, altere TAMBÉM o arquivo
      apps-script/Code.gs (o servidor valida contra a mesma lista).
   3) Todo item cujo nome começa com "Outros" abre um campo para a pessoa
      descrever o que está doando (e a descrição passa a ser obrigatória).
      "exemploOutros" é só o texto de exemplo mostrado nesse campo.
   ========================================================================== */
window.CAMPANHA_CONFIG = {
  APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbz12Cs6_uwAf5Kn-9FNzXfGfYaBiBUqbZZCoyDu0G5gatWWapV9OoiK6Re5VjLANr6VsA/exec", // ex.: "https://script.google.com/macros/s/AKfycb.../exec"

  VINCULOS: ["Membro", "Frequentador", "Primeira vez"],

  UNIDADES: ["Unidades", "Kg", "Litros", "Pacotes", "Caixas", "Fardos"],

  CATALOGO: [
    {
      categoria: "Alimentos não perecíveis",
      exemploOutros: "farinha, biscoito, molho de tomate",
      itens: [
        "Arroz", "Feijão", "Macarrão", "Óleo", "Açúcar", "Café",
        "Leite em pó", "Enlatados", "Outros alimentos"
      ]
    },
    {
      categoria: "Brinquedos (novos)",
      exemploOutros: "quebra-cabeça, livro infantil",
      itens: [
        "Boneca", "Carrinho", "Bola", "Jogo", "Pelúcia",
        "Brinquedo educativo", "Outros brinquedos"
      ]
    },
    {
      categoria: "Produtos de higiene pessoal",
      exemploOutros: "fralda, hidratante, cotonete",
      itens: [
        "Sabonete", "Creme dental", "Escova de dentes", "Shampoo",
        "Absorvente", "Papel higiênico", "Outros itens de higiene"
      ]
    },
    {
      categoria: "Produtos de limpeza",
      exemploOutros: "água sanitária, pano de chão",
      itens: [
        "Detergente", "Sabão em pó", "Desinfetante", "Esponja",
        "Saco de lixo", "Outros itens de limpeza"
      ]
    }
  ]
};
