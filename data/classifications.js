(function () {
  globalThis.DC = globalThis.DC || {};

/**
 * Definição oficial das 10 classificações de lance da DarkChess.
 * Pode ser espelhada diretamente na futura versão em Python (darkchess_params.json).
 */
const CLASSIFICATIONS = [
  {
    key: 'brilliant',
    label: 'Brilhante',
    symbol: '!!',
    color: '#26c6da',
    desc: 'Lance excepcional, geralmente com uma ideia difícil de encontrar ou sacrifício forte.'
  },
  {
    key: 'great',
    label: 'Excelente',
    symbol: '!',
    color: '#38bdf8',
    desc: 'Lance muito forte.'
  },
  {
    key: 'best',
    label: 'Melhor lance',
    symbol: '★',
    color: '#65a30d',
    desc: 'O lance mais forte segundo o motor.'
  },
  {
    key: 'excellent',
    label: 'Ótimo',
    symbol: '◎',
    color: '#84cc16',
    desc: 'Lance muito bom, com pouca ou nenhuma perda de vantagem.'
  },
  {
    key: 'good',
    label: 'Bom',
    symbol: '✓',
    color: '#7c9a6e',
    desc: 'Lance sólido e correto.'
  },
  {
    key: 'book',
    label: 'Livro',
    symbol: '📖',
    color: '#c89b54',
    desc: 'Lance que faz parte da teoria conhecida de uma abertura.'
  },
  {
    key: 'inaccuracy',
    label: 'Imprecisão',
    symbol: '?!',
    color: '#eab308',
    desc: 'Pequeno erro que piora sua posição.'
  },
  {
    key: 'mistake',
    label: 'Erro',
    symbol: '?',
    color: '#f97316',
    desc: 'Erro significativo.'
  },
  {
    key: 'blunder',
    label: 'Erro grave',
    symbol: '??',
    color: '#dc2626',
    desc: 'Erro muito sério que pode mudar completamente a partida.'
  },
  {
    key: 'miss',
    label: 'Perdedor',
    symbol: '✕',
    color: '#f43f5e',
    desc: 'Lance que deixa escapar uma posição favorável ou uma vitória.'
  }
];

const CLS_MAP = Object.fromEntries(CLASSIFICATIONS.map(c => [c.key, c]));

/**
 * Limiares em centipeões (cp) usados pelo classificador.
 * Ajustar aqui calibra todas as categorias em um só lugar.
 */
const CLASSIFIER_THRESHOLDS = {
  maxBookPly: 14,
  brilliantMaxLoss: 30,
  brilliantMinEval: 80,
  greatMaxLoss: 18,
  greatMinGap: 115,
  bestMaxLoss: 5,
  excellentMaxLoss: 28,
  goodMaxLoss: 65,
  inaccuracyMaxLoss: 135,
  mistakeMaxLoss: 280,
  missPrevMinEval: 280,
  missPostMaxEval: 90
};


  Object.assign(globalThis.DC, {
    CLASSIFICATIONS,
    CLS_MAP,
    CLASSIFIER_THRESHOLDS
  });
})();
