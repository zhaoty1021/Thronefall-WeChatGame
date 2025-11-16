export const LEGACY_KEY = 'kingdom_legacy';

export const LEGACY_UNLOCKS = [
  {
    id: 'wealthHeir',
    condition: (stats) => stats.maxWealth >= 100,
    bonus: { wealth: 10 },
    description: '前朝金币堆满国库，继位时财富+10。',
  },
  {
    id: 'techProphet',
    condition: (stats) => stats.maxTech >= 90,
    bonus: { tech: 8 },
    description: '秘典传承，开局科技+8。',
  },
  {
    id: 'renownLegend',
    condition: (stats) => stats.maxRenown >= 90,
    bonus: { renown: 8 },
    description: '传奇声望，让子嗣自带威望。',
  },
  {
    id: 'peopleGuardian',
    condition: (stats) => stats.maxPeople >= 95,
    bonus: { people: 10 },
    description: '仁政护佑，百姓传颂。',
  },
];

export const DEFAULT_LEGACY = {
  unlocked: [],
  stats: {
    maxWealth: 0,
    maxTech: 0,
    maxRenown: 0,
    maxPeople: 0,
  },
};
