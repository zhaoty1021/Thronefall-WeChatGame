export const DEFAULT_STAT_VALUE = 55;

export const STAT_DEFINITIONS = [
  {
    key: 'army',
    label: '军队',
    color: '#FF6B6B',
    lowEnding: '军队遭到瓦解，边境全部失守。',
    highEnding: '铁血军团掌控朝堂，你被架空。',
  },
  {
    key: 'people',
    label: '人民',
    color: '#FDB15B',
    lowEnding: '民众起义，城市燃起熊熊大火。',
    highEnding: '民意澎湃，他们要求成立议会。',
  },
  {
    key: 'wealth',
    label: '财富',
    color: '#7AC9A8',
    lowEnding: '国库破产，债主封锁王宫。',
    highEnding: '金币堆满金库，贵族逼迫你分钱。',
  },
  {
    key: 'faith',
    label: '宗教',
    color: '#7A90E3',
    lowEnding: '神殿宣布你是异端，全境戒严。',
    highEnding: '宗教权威压倒王权，大主教篡位。',
  },
  {
    key: 'food',
    label: '粮食',
    color: '#A3D977',
    lowEnding: '粮仓见底，饿殍遍地，人民起义。',
    highEnding: '粮仓爆满却管理混乱，贵族囤粮坐地起价。',
  },
  {
    key: 'tech',
    label: '科技',
    color: '#57D4D4',
    lowEnding: '学者流亡，技艺断绝，王国陷入愚昧。',
    highEnding: '学者掌控话语权，理性革命席卷王城。',
  },
  {
    key: 'renown',
    label: '声望',
    color: '#E8AFFF',
    lowEnding: '王名尽失，无人愿为你效死。',
    highEnding: '声望压过王冠，诸侯逼宫，请你退位。',
  },
];

export const STAT_KEYS = STAT_DEFINITIONS.map((item) => item.key);

export const STAT_LOOKUP = STAT_DEFINITIONS.reduce((acc, item) => {
  acc[item.key] = item;
  return acc;
}, {});
