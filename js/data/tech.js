export const TECH_TREE = {
  military: {
    id: 'military',
    name: '军备学派',
    nodes: [
      {
        id: 'ironForging',
        name: '精铁锻造',
        cost: 8,
        description: '打造更强的甲胄与器械，让军队基础战力提升。',
        reward: { army: 5 },
      },
      {
        id: 'strategicLogistics',
        name: '战略后勤',
        cost: 10,
        requirements: ['ironForging'],
        description: '建立行军粮道，减少粮食消耗并提升出征成功率。',
        reward: { food: 6, renown: 2 },
      },
      {
        id: 'ballistaWorkshop',
        name: '床弩工坊',
        cost: 12,
        requirements: ['strategicLogistics'],
        description: '工程军团制造攻城器械，进攻事件额外获胜几率。',
        reward: { army: 8 },
      },
    ],
  },
  civic: {
    id: 'civic',
    name: '内政法典',
    nodes: [
      {
        id: 'granaryLedger',
        name: '粮册统筹',
        cost: 7,
        description: '建立全国粮册，基础粮食产出提升。',
        reward: { food: 10 },
      },
      {
        id: 'canalEngineering',
        name: '水渠工程',
        cost: 9,
        requirements: ['granaryLedger'],
        description: '修筑灌溉系统，减少灾害导致的民心流失。',
        reward: { people: 6, wealth: 4 },
      },
      {
        id: 'silverMint',
        name: '银币铸造',
        cost: 10,
        requirements: ['granaryLedger'],
        description: '统一币制，商业事件收益提升，并带来额外财富。',
        reward: { wealth: 10 },
      },
    ],
  },
  culture: {
    id: 'culture',
    name: '文化星火',
    nodes: [
      {
        id: 'royalAcademy',
        name: '王家学馆',
        cost: 6,
        description: '培养继承人与学者，提升智力与外交基调。',
        reward: { renown: 4, faith: 3 },
      },
      {
        id: 'operaArchives',
        name: '歌剧档案',
        cost: 8,
        requirements: ['royalAcademy'],
        description: '文化交流活跃，外交事件可额外获得声望。',
        reward: { renown: 5 },
      },
    ],
  },
};
