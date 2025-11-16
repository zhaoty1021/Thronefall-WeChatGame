export const FOREIGN_KINGDOMS = [
  {
    id: 'northAlliance',
    name: '北境盟邦',
    temperament: 'military',
    baseRelation: 40,
    preferred: ['army', 'renown'],
    disliked: ['faith'],
  },
  {
    id: 'desertSultan',
    name: '沙海苏丹',
    temperament: 'trade',
    baseRelation: 50,
    preferred: ['wealth', 'food'],
    disliked: ['army'],
  },
  {
    id: 'holySee',
    name: '神圣教廷',
    temperament: 'faith',
    baseRelation: 45,
    preferred: ['faith', 'renown'],
    disliked: ['tech'],
  },
];

export const DIPLOMACY_EVENTS = [
  {
    id: 'marriageProposal',
    type: 'alliance',
    title: '联姻提案',
    description: (kingdom) => `${kingdom.name}提议联姻，共享荣耀。`,
    left: {
      label: '接受联姻',
      detail: '军队+6 声望+8 财富-6',
      effects: { army: 6, renown: 8, wealth: -6 },
      factionImpact: { traditionalists: 6, reformists: -4 },
    },
    right: {
      label: '婉拒请求',
      detail: '军队-4 声望-6 改革派+4',
      effects: { army: -4, renown: -6 },
      factionImpact: { reformists: 4, traditionalists: -6 },
    },
  },
  {
    id: 'tradePact',
    type: 'trade',
    title: '贸易协定',
    description: (kingdom) => `${kingdom.name}希望签订贸易协定。`,
    left: {
      label: '降低关税',
      detail: '财富+12 粮食+6 宗教-4',
      effects: { wealth: 12, food: 6, faith: -4 },
      factionImpact: { reformists: 4, clerics: -4 },
    },
    right: {
      label: '坚持高税',
      detail: '财富-4 声望+6 军队+4',
      effects: { wealth: -4, renown: 6, army: 4 },
      factionImpact: { military: 4, reformists: -3 },
    },
  },
  {
    id: 'warDemand',
    type: 'war',
    title: '讨伐要求',
    description: (kingdom) => `${kingdom.name}要求你共讨敌国。`,
    left: {
      label: '应允出兵',
      detail: '军队-8 声望+10 外交关系+10',
      effects: { army: -8, renown: 10 },
      factionImpact: { military: 6, reformists: -4 },
      relationDelta: 10,
    },
    right: {
      label: '拒绝冒险',
      detail: '军队+4 声望-8 关系-10',
      effects: { army: 4, renown: -8 },
      relationDelta: -10,
    },
  },
];
