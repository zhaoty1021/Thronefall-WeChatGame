export const FACTIONS = [
  {
    id: 'traditionalists',
    name: '保守派',
    color: '#CFA66B',
    preferredStats: ['faith', 'renown'],
    dislikedStats: ['tech'],
    revoltThreshold: 20,
    supportThreshold: 80,
    description: '强调血统与礼仪，厌恶激进改革。',
  },
  {
    id: 'reformists',
    name: '改革派',
    color: '#6BCFC9',
    preferredStats: ['tech', 'people'],
    dislikedStats: ['faith'],
    revoltThreshold: 20,
    supportThreshold: 80,
    description: '渴望新法典与科技革新。',
  },
  {
    id: 'clerics',
    name: '宗教派',
    color: '#7A90E3',
    preferredStats: ['faith', 'food'],
    dislikedStats: ['tech'],
    revoltThreshold: 25,
    supportThreshold: 85,
    description: '维护神权，下令赈济与布道。',
  },
  {
    id: 'military',
    name: '军事派',
    color: '#FF6B6B',
    preferredStats: ['army', 'renown'],
    dislikedStats: ['wealth'],
    revoltThreshold: 25,
    supportThreshold: 85,
    description: '掌握兵权，畏惧资金不足与声望衰落。',
  },
];

export const FACTION_IMPACT = {
  revolt: {
    id: 'factionRevolt',
    title: '派系政变',
    description: (factionName) => `${factionName}发动政变，王城陷入混乱。`,
    tag: '派系',
    effects: { army: -12, people: -10, renown: -8 },
  },
  support: {
    id: 'factionSupport',
    title: '派系拥护',
    description: (factionName) => `${factionName}宣誓效忠，愿意提供援助。`,
    tag: '派系',
    effects: { army: 8, wealth: 8, renown: 5 },
  },
};
