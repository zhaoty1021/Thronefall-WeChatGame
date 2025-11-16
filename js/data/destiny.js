export const DESTINY_EVENTS = [
  {
    id: 'naturalDisaster',
    type: 'disaster',
    title: '山洪暴发',
    description: '卷轴记载：第五日山洪突袭粮仓，百姓哀嚎。',
    effects: { food: -18, people: -6 },
    followUpFlag: 'flood_memory',
  },
  {
    id: 'foreignInvasion',
    type: 'military',
    title: '外敌试探',
    description: '邻国斥候窥探边境，军心浮动。',
    effects: { army: -10, renown: -4 },
    followUpCard: 'barbarianInvasion',
  },
  {
    id: 'economicCrisis',
    type: 'economy',
    title: '钱庄挤兑',
    description: '钱庄倒闭传遍市井，财富蒸发。',
    effects: { wealth: -15, people: -4 },
  },
  {
    id: 'religiousRevival',
    type: 'miracle',
    title: '神迹复苏',
    description: '圣泉自地底涌出，民众朝拜，信仰振奋。',
    effects: { faith: 12, renown: 6, people: 4 },
  },
  {
    id: 'harvestBlessing',
    type: 'miracle',
    title: '丰收之歌',
    description: '金色麦浪飘满平原，粮仓溢出香气。',
    effects: { food: 20, people: 6 },
  },
  {
    id: 'plagueEcho',
    type: 'disaster',
    title: '瘟疫回潮',
    description: '旧疫复燃，黑色斑点再度出现。',
    effects: { people: -12, faith: 4 },
    followUpStatus: {
      id: 'plagueWheel',
      label: '命运瘟疫',
      duration: 3,
      perTurn: { people: -3 },
    },
  },
];

export const DESTINY_INTERVAL = 5;
