export const POLICIES = {
  agrarian: {
    id: 'agrarian',
    name: '重农主义',
    description: '每回合粮食+6 财富-4，粮食消耗降低',
    perTurnModifiers: { food: 6, wealth: -4 },
    foodConsumptionModifier: -2,
  },
  mercantilism: {
    id: 'mercantilism',
    name: '重商主义',
    description: '每回合财富+8 人民-4，声望+2',
    perTurnModifiers: { wealth: 8, people: -4, renown: 2 },
  },
  enlightenment: {
    id: 'enlightenment',
    name: '启蒙法典',
    description: '每回合科技+6 宗教-4 人民+3',
    perTurnModifiers: { tech: 6, faith: -4, people: 3 },
  },
};

export const COMBO_RULES = [
  {
    id: 'militarism',
    tag: 'military',
    label: '军国主义',
    threshold: 3,
    rewardEffects: { army: 10, renown: 5 },
    statusEffects: [
      {
        id: 'militarismAura',
        label: '军国热潮',
        duration: 4,
        perTurn: { army: 3, people: -2 },
      },
    ],
  },
  {
    id: 'scholarCircle',
    tag: 'science',
    label: '学者圈',
    threshold: 2,
    rewardEffects: { tech: 10, renown: 3 },
    statusEffects: [
      {
        id: 'innovationWave',
        label: '革新浪潮',
        duration: 3,
        perTurn: { tech: 4, wealth: 2 },
      },
    ],
  },
  {
    id: 'harvestChain',
    tag: 'harvest',
    label: '连年丰收',
    threshold: 2,
    rewardEffects: { food: 20, people: 6 },
    statusEffects: [
      {
        id: 'blessingOfFields',
        label: '田野祝福',
        duration: 3,
        perTurn: { food: 6 },
      },
    ],
  },
];

export const TURN_EVENT_LIBRARY = [
  {
    id: 'goodHarvest',
    title: '丰收号角',
    tag: '突发',
    description: '风调雨顺，农夫将超额粮食献入国库。',
    weight: 2,
    effects: { food: 18, people: 4 },
  },
  {
    id: 'plagueCloud',
    title: '瘟疫阴霾',
    tag: '灾厄',
    description: '港口出现黑痕，御医急报瘟疫扩散。',
    weight: 1,
    effects: { people: -8, faith: 3 },
    statusEffects: [
      {
        id: 'plagueDebuff',
        label: '瘟疫阴影',
        duration: 3,
        perTurn: { people: -4 },
      },
    ],
  },
  {
    id: 'inventorsFair',
    title: '发明者集市',
    tag: '奇闻',
    description: '工匠展示自走机器，若投资可崛起科技。',
    weight: 1,
    effects: { tech: 10, wealth: -6 },
  },
  {
    id: 'tavernRumor',
    title: '酒馆流言',
    tag: '民情',
    description: '传言摄政密谋叛乱，声望波动。',
    weight: 1,
    effects: { renown: -6, army: 4 },
  },
];
