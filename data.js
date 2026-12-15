/* ==========================================================================
   抽屉地图 · Drawer Atlas — Furniture Archetypes, Synonyms & Sample Home
   ========================================================================== */

window.DRAWER_ATLAS_DATA = (() => {
  const CATEGORIES = [
    { id: '证件票据', label: '证件票据' },
    { id: '医药健康', label: '医药健康' },
    { id: '数码线材', label: '数码线材' },
    { id: '五金工具', label: '五金工具' },
    { id: '换季衣物', label: '换季衣物' },
    { id: '生活备品', label: '生活备品' }
  ];

  const FINISHES = [
    { id: 'oak', label: '自然白橡', swatch: '#DFC7A2' },
    { id: 'walnut', label: '烟熏胡桃', swatch: '#A38469' },
    { id: 'sage', label: '雾灰铁艺', swatch: '#B8C5BC' },
    { id: 'ivory', label: '白瓷药箱', swatch: '#EAE5DC' },
    { id: 'kraft', label: '瓦楞纸箱', swatch: '#D6B88D' }
  ];

  const ARCHETYPES = [
    {
      id: 'desk-3',
      name: '三层书桌抽屉柜',
      desc: '上层文具零碎 · 中层数码证件 · 下层大件',
      finish: 'oak',
      layout: 'stack',
      badge: '',
      drawers: ['第一层浅抽屉', '第二层主抽屉', '底层深抽屉']
    },
    {
      id: 'credenza-2',
      name: '双层储物矮柜',
      desc: '适合电视柜、餐边柜或玄关鞋柜附格',
      finish: 'walnut',
      layout: 'stack',
      badge: '',
      drawers: ['左侧柜门格', '右侧上抽屉', '右侧下抽屉']
    },
    {
      id: 'cubby-4',
      name: '四格分仓收纳柜',
      desc: '2×2 直观格位，适合杂物架与展示柜',
      finish: 'oak',
      layout: 'grid',
      badge: '',
      drawers: ['左上格', '右上格', '左下格', '右下格']
    },
    {
      id: 'med-box',
      name: '家用医药急救箱',
      desc: '上层常用外伤与体温计 · 下层内服常备药',
      finish: 'ivory',
      layout: 'stack',
      badge: 'med',
      drawers: ['上层提篮托盘', '下层主药仓']
    },
    {
      id: 'toolbox-steel',
      name: '铁艺五金工具柜',
      desc: '螺丝刀、卷尺、电池与家居修补配件',
      finish: 'sage',
      layout: 'stack',
      badge: '',
      drawers: ['顶层零件盒', '主工具仓']
    },
    {
      id: 'moving-box',
      name: '搬家/换季瓦楞纸箱',
      desc: '用于换季封箱或搬家编号清点',
      finish: 'kraft',
      layout: 'stack',
      badge: 'box',
      drawers: ['箱内主仓']
    }
  ];

  // Semantic synonym expansion so searching "证件" hits "护照/户口本", etc.
  const SYNONYM_GROUPS = [
    ['证件', '身份', '出国', '护照', '港澳通行证', '户口本', '身份证', '结婚证', '房产证', '驾驶证', '社保卡'],
    ['发票', '保修', '收据', '说明书', '合同', '票据', '家电保修卡'],
    ['药', '感冒', '发烧', '退烧', '止痛', '受伤', '急救', '布洛芬', '体温计', '耳温枪', '创可贴', '碘伏', '棉签', '胃药', '过敏'],
    ['线', '充电', '转接', '插头', '数码', 'type-c', 'hdmi', '数据线', '充电器', '移动电源', '充电宝', '网线', '读卡器'],
    ['电池', '遥控器', '5号电池', '7号电池', '纽扣电池', 'cr2032'],
    ['钥匙', '门禁', '开锁', '备用钥匙', '车钥匙', '信箱钥匙'],
    ['工具', '五金', '修理', '螺丝刀', '剪刀', '美工刀', '卷尺', '六角扳手', '胶带', '502胶水', '取卡针', '针线']
  ];

  function expandQueryTerms(rawQuery) {
    const q = (rawQuery || '').trim().toLowerCase();
    if (!q) return [];
    const terms = new Set([q]);
    for (const group of SYNONYM_GROUPS) {
      const hit = group.some((word) => word.includes(q) || q.includes(word));
      if (hit) {
        group.forEach((w) => terms.add(w.toLowerCase()));
      }
    }
    return Array.from(terms);
  }

  function inferCategory(name) {
    const n = name.toLowerCase();
    if (/护照|证|户口|发票|保修|合同|社保|档案/.test(n)) return '证件票据';
    if (/药|温计|创可贴|碘伏|布洛芬|口罩|棉签|维生素|滴眼/.test(n)) return '医药健康';
    if (/线|充电|type-c|hdmi|usb|耳机|硬盘|u盘|卡针|相机|电池/.test(n)) return '数码线材';
    if (/刀|尺|扳手|钳|胶|钉|锤|工具|手电|针线/.test(n)) return '五金工具';
    if (/衣|被|毯|围巾|帽|羽绒|睡袋|床单/.test(n)) return '换季衣物';
    return '生活备品';
  }

  function formatYearMonthOffset(monthsFromNow) {
    const d = new Date();
    d.setMonth(d.getMonth() + monthsFromNow);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }

  function createSampleHome() {
    const now = Date.now();
    const DAY = 86400000;
    const soonMonth = formatYearMonthOffset(1);
    const safeMonth = formatYearMonthOffset(14);

    return {
      version: 1,
      activeRoomId: 'room-study',
      rooms: [
        {
          id: 'room-study',
          name: '书房',
          furnitures: [
            {
              id: 'fur-study-desk',
              name: '书桌右侧三层柜',
              finish: 'oak',
              layout: 'stack',
              badge: '',
              drawers: [
                {
                  id: 'drw-sd-1',
                  name: '第一层浅抽屉',
                  open: true,
                  items: [
                    { id: 'itm-101', name: 'SIM 卡取卡针', category: '数码线材', stock: 'ok', expiry: '', note: '别在透明小封口袋里', updatedAt: now - 12 * DAY },
                    { id: 'itm-102', name: '2TB 移动固态硬盘', category: '数码线材', stock: 'ok', expiry: '', note: '家庭照片冷备份', updatedAt: now - 5 * DAY },
                    { id: 'itm-103', name: 'SD / TF 双槽读卡器', category: '数码线材', stock: 'ok', expiry: '', note: '深空灰铝合金款', updatedAt: now - 28 * DAY },
                    { id: 'itm-104', name: '印泥与个人私章', category: '证件票据', stock: 'ok', expiry: '', note: '木盒装', updatedAt: now - 210 * DAY }
                  ]
                },
                {
                  id: 'drw-sd-2',
                  name: '第二层证件主抽屉',
                  open: true,
                  items: [
                    { id: 'itm-105', name: '护照', category: '证件票据', stock: 'ok', expiry: safeMonth, note: '深蓝毛毡拉链袋内', updatedAt: now - 18 * DAY },
                    { id: 'itm-106', name: '港澳通行证', category: '证件票据', stock: 'ok', expiry: safeMonth, note: '与护照同袋存放', updatedAt: now - 18 * DAY },
                    { id: 'itm-107', name: '户口本与房产证', category: '证件票据', stock: 'ok', expiry: '', note: '牛皮纸风琴档案夹第一格', updatedAt: now - 95 * DAY }
                  ]
                },
                {
                  id: 'drw-sd-3',
                  name: '底层线材深抽屉',
                  open: false,
                  items: [
                    { id: 'itm-108', name: 'Type-C 转 HDMI 投屏线', category: '数码线材', stock: 'ok', expiry: '', note: '魔术贴扎带捆好', updatedAt: now - 14 * DAY },
                    { id: 'itm-109', name: '微单相机备用电池与座充', category: '数码线材', stock: 'ok', expiry: '', note: '出门旅行前记得充电', updatedAt: now - 60 * DAY },
                    { id: 'itm-110', name: '万国旅行转换插头', category: '数码线材', stock: 'ok', expiry: '', note: '黑色收纳袋', updatedAt: now - 230 * DAY }
                  ]
                }
              ]
            },
            {
              id: 'fur-study-cubby',
              name: '书架下方四格柜',
              finish: 'walnut',
              layout: 'grid',
              badge: '',
              drawers: [
                {
                  id: 'drw-sc-1',
                  name: '左上格 · 票据',
                  open: true,
                  items: [
                    { id: 'itm-111', name: '家电保修卡与发票夹', category: '证件票据', stock: 'ok', expiry: '', note: '冰箱、洗衣机、显示器凭证', updatedAt: now - 40 * DAY },
                    { id: 'itm-112', name: '体检报告归档册', category: '证件票据', stock: 'ok', expiry: '', note: '按年份装订', updatedAt: now - 120 * DAY }
                  ]
                },
                {
                  id: 'drw-sc-2',
                  name: '右上格 · 文具',
                  open: true,
                  items: [
                    { id: 'itm-113', name: '拍立得相纸', category: '生活备品', stock: 'low', expiry: soonMonth, note: '仅剩半盒，聚会前补货', updatedAt: now - 22 * DAY },
                    { id: 'itm-114', name: '标签机与替换色带', category: '生活备品', stock: 'ok', expiry: '', note: '白底黑字 12mm', updatedAt: now - 9 * DAY }
                  ]
                },
                {
                  id: 'drw-sc-3',
                  name: '左下格 · 闲置数码',
                  open: false,
                  items: [
                    { id: 'itm-115', name: '旧手机备用机', category: '数码线材', stock: 'ok', expiry: '', note: '已关机存放', updatedAt: now - 245 * DAY },
                    { id: 'itm-116', name: '超五类千兆网线 3米', category: '数码线材', stock: 'ok', expiry: '', note: '', updatedAt: now - 85 * DAY }
                  ]
                },
                {
                  id: 'drw-sc-4',
                  name: '右下格 · 寄件耗材',
                  open: false,
                  items: [
                    { id: 'itm-117', name: '气泡膜与封箱胶带', category: '生活备品', stock: 'ok', expiry: '', note: '发二手快递用', updatedAt: now - 31 * DAY }
                  ]
                }
              ]
            }
          ]
        },
        {
          id: 'room-living',
          name: '客厅',
          furnitures: [
            {
              id: 'fur-living-med',
              name: '餐边柜医药急救箱',
              finish: 'ivory',
              layout: 'stack',
              badge: 'med',
              drawers: [
                {
                  id: 'drw-lm-1',
                  name: '上层提篮托盘',
                  open: true,
                  items: [
                    { id: 'itm-201', name: '电子耳温枪（体温计）', category: '医药健康', stock: 'ok', expiry: '', note: '配一盒一次性耳套', updatedAt: now - 7 * DAY },
                    { id: 'itm-202', name: '防水创可贴', category: '医药健康', stock: 'out', expiry: safeMonth, note: '已用完，下次买药顺便带一盒', updatedAt: now - 3 * DAY },
                    { id: 'itm-203', name: '碘伏消毒棉签', category: '医药健康', stock: 'ok', expiry: safeMonth, note: '独立折断式', updatedAt: now - 30 * DAY }
                  ]
                },
                {
                  id: 'drw-lm-2',
                  name: '下层主药仓',
                  open: true,
                  items: [
                    { id: 'itm-204', name: '退烧止痛 · 布洛芬混悬液', category: '医药健康', stock: 'ok', expiry: soonMonth, note: '下月到期，留意更换', updatedAt: now - 45 * DAY },
                    { id: 'itm-205', name: '氯雷他定抗过敏片', category: '医药健康', stock: 'ok', expiry: safeMonth, note: '换季鼻炎备用', updatedAt: now - 20 * DAY },
                    { id: 'itm-206', name: '蒙脱石散与口服补液盐', category: '医药健康', stock: 'ok', expiry: safeMonth, note: '肠胃应急', updatedAt: now - 50 * DAY }
                  ]
                }
              ]
            },
            {
              id: 'fur-living-tv',
              name: '电视胡桃木矮柜',
              finish: 'walnut',
              layout: 'stack',
              badge: '',
              drawers: [
                {
                  id: 'drw-lt-1',
                  name: '左侧柜门格',
                  open: true,
                  items: [
                    { id: 'itm-207', name: 'Switch 手柄握把与腕带', category: '数码线材', stock: 'ok', expiry: '', note: '灰色收纳包内', updatedAt: now - 16 * DAY },
                    { id: 'itm-208', name: '空调与投影仪遥控器', category: '生活备品', stock: 'ok', expiry: '', note: '', updatedAt: now - 4 * DAY }
                  ]
                },
                {
                  id: 'drw-lt-2',
                  name: '右侧上抽屉 · 电池耗材',
                  open: true,
                  items: [
                    { id: 'itm-209', name: '5号 / 7号碱性备用电池', category: '数码线材', stock: 'ok', expiry: '', note: '绿色电池收纳盒', updatedAt: now - 11 * DAY },
                    { id: 'itm-210', name: 'CR2032 纽扣电池', category: '数码线材', stock: 'low', expiry: '', note: '体重秤和车钥匙用', updatedAt: now - 70 * DAY },
                    { id: 'itm-211', name: '便携针线修补盒', category: '五金工具', stock: 'ok', expiry: '', note: '含备用衬衫纽扣', updatedAt: now - 195 * DAY }
                  ]
                },
                {
                  id: 'drw-lt-3',
                  name: '右侧下抽屉',
                  open: false,
                  items: [
                    { id: 'itm-212', name: '茶几备用杯垫与隔热垫', category: '生活备品', stock: 'ok', expiry: '', note: '胡桃木六片装', updatedAt: now - 42 * DAY }
                  ]
                }
              ]
            }
          ]
        },
        {
          id: 'room-bedroom',
          name: '卧室',
          furnitures: [
            {
              id: 'fur-bed-nightstand',
              name: '床头双层小柜',
              finish: 'oak',
              layout: 'stack',
              badge: '',
              drawers: [
                {
                  id: 'drw-bn-1',
                  name: '上层随手抽屉',
                  open: true,
                  items: [
                    { id: 'itm-301', name: '真丝遮光眼罩与隔音耳塞', category: '生活备品', stock: 'ok', expiry: '', note: '', updatedAt: now - 2 * DAY },
                    { id: 'itm-302', name: '护手霜与润唇膏', category: '生活备品', stock: 'ok', expiry: '', note: '', updatedAt: now - 6 * DAY }
                  ]
                },
                {
                  id: 'drw-bn-2',
                  name: '下层收纳抽屉',
                  open: false,
                  items: [
                    { id: 'itm-303', name: '颈椎热敷艾草贴', category: '医药健康', stock: 'low', expiry: safeMonth, note: '还剩 2 片', updatedAt: now - 25 * DAY }
                  ]
                }
              ]
            },
            {
              id: 'fur-bed-box',
              name: '衣柜顶层换季箱 #01',
              finish: 'kraft',
              layout: 'stack',
              badge: 'box',
              drawers: [
                {
                  id: 'drw-bb-1',
                  name: '真空压缩主仓',
                  open: true,
                  items: [
                    { id: 'itm-304', name: '鹅绒冬被（200×230）', category: '换季衣物', stock: 'ok', expiry: '', note: '配雪松木防虫块', updatedAt: now - 160 * DAY },
                    { id: 'itm-305', name: '羊毛围巾与滑雪手套', category: '换季衣物', stock: 'ok', expiry: '', note: '深灰格纹款', updatedAt: now - 205 * DAY }
                  ]
                }
              ]
            }
          ]
        },
        {
          id: 'room-entry',
          name: '玄关与储物',
          furnitures: [
            {
              id: 'fur-entry-cabinet',
              name: '玄关五金工具柜',
              finish: 'sage',
              layout: 'stack',
              badge: '',
              drawers: [
                {
                  id: 'drw-ec-1',
                  name: '顶层钥匙与零碎盒',
                  open: true,
                  items: [
                    { id: 'itm-401', name: '家里大门备用钥匙', category: '证件票据', stock: 'ok', expiry: '', note: '挂着黄铜小铃铛吊牌', updatedAt: now - 35 * DAY },
                    { id: 'itm-402', name: '小区备用门禁卡与车库卡', category: '证件票据', stock: 'ok', expiry: '', note: '', updatedAt: now - 55 * DAY },
                    { id: 'itm-403', name: '拆快递陶瓷小裁纸刀', category: '五金工具', stock: 'ok', expiry: '', note: '磁吸款', updatedAt: now - 1 * DAY }
                  ]
                },
                {
                  id: 'drw-ec-2',
                  name: '主工具仓',
                  open: true,
                  items: [
                    { id: 'itm-404', name: '精密螺丝刀 24 合 1 套装', category: '五金工具', stock: 'ok', expiry: '', note: '修眼镜和拆笔记本都能用', updatedAt: now - 19 * DAY },
                    { id: 'itm-405', name: '5米钢卷尺与水平仪', category: '五金工具', stock: 'ok', expiry: '', note: '量家具尺寸必用', updatedAt: now - 44 * DAY },
                    { id: 'itm-406', name: '强光应急手电筒', category: '五金工具', stock: 'ok', expiry: '', note: 'Type-C 直充', updatedAt: now - 88 * DAY }
                  ]
                }
              ]
            }
          ]
        }
      ]
    };
  }

  function createBlankHome() {
    return {
      version: 1,
      activeRoomId: 'room-main',
      rooms: [
        {
          id: 'room-main',
          name: '我的房间',
          furnitures: [
            {
              id: 'fur-starter',
              name: '书桌三层抽屉',
              finish: 'oak',
              layout: 'stack',
              badge: '',
              drawers: [
                { id: 'drw-st-1', name: '第一层抽屉', open: true, items: [] },
                { id: 'drw-st-2', name: '第二层抽屉', open: true, items: [] },
                { id: 'drw-st-3', name: '底层抽屉', open: false, items: [] }
              ]
            }
          ]
        }
      ]
    };
  }

  return {
    CATEGORIES,
    FINISHES,
    ARCHETYPES,
    expandQueryTerms,
    inferCategory,
    createSampleHome,
    createBlankHome
  };
})();
