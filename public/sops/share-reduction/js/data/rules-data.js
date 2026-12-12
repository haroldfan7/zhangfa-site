/* ==========================================================================
 * 六步合规流程节点、规则图谱与板块差异定义 (js/data/rules-data.js)
 * 唯一法律逻辑真值依据：《规则逻辑真值表与边界规范.md》v1.3
 * 严格遵循 UMD / globalThis 双端封装契约
 * ========================================================================== */
(function (root, factory) {
  var exported = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  root.RULES_DATA = exported;
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function () {
  "use strict";

  var RULES_DATA = {
    versionDate: "2026年12月",
    versionTag: "SSE MAIN · v2026.12",

    steps: [
      {
        id: "step1_identity",
        code: "STEP_01",
        name: "身份识别与余威期",
        shortTitle: "主体身份矩阵",
        desc: "支持控股股东/实控人、一般大股东、董事高管、特定股东多选叠加，自动展开失格余威期与一致行动人轨道。",
        statuteIds: ["sse15_art2", "sse15_art16_18", "sse15_art19_20"],
        faqIds: ["faq_02", "faq_05", "faq_09", "faq_13"],
        caseIds: ["case_2025_divorce_split"]
      },
      {
        id: "step2_lockup",
        code: "STEP_02",
        name: "法定与承诺限售",
        shortTitle: "限售期排查",
        desc: "区分仅限本次取得股份限售（IPO/定增/重组/受让6月）与全量股份锁定（收购18月/破产重整36月）。",
        statuteIds: ["sse_list_3_1", "refinance_art57_59", "ma_art47", "acq_art74", "csrc_bankrupt_art9"],
        faqIds: ["faq_26", "faq_27", "faq_32"],
        caseIds: []
      },
      {
        id: "step3_sources",
        code: "STEP_03",
        name: "股份来源分类",
        shortTitle: "来源豁免与扣减",
        desc: "区分首发前特定股、C类受限股、参与公开发行取得股、竞价买入股及非大股东定增/激励股，适用第27条扣减方向。",
        statuteIds: ["sse15_art2", "sse15_art27", "sse15_art28_34"],
        faqIds: ["faq_04", "faq_06", "faq_14", "faq_17", "faq_18", "faq_22"],
        caseIds: ["case_2025_pb_ipo_mixed"]
      },
      {
        id: "step4_prohibitions",
        code: "STEP_04",
        name: "消极与禁止红线",
        shortTitle: "全渠道/分渠道阻断",
        desc: "排查内幕交易、短线交易、窗口期、立案处罚、退市、资金占用及破发/破净/分红不达标。",
        statuteIds: ["sec_art44", "csrc_short_swing_2026_art6", "sec_art53", "sse15_art5", "sse15_art6", "sse15_art7", "sse15_art8", "sse15_art9", "sse8_art9", "sse_list_4_5_2"],
        faqIds: ["faq_01", "faq_10", "faq_11", "faq_12", "faq_31"],
        caseIds: ["case_2025_pb_ipo_mixed"]
      },
      {
        id: "step5_methods",
        code: "STEP_05",
        name: "减持方式与额度",
        shortTitle: "竞价/大宗/协议/特殊",
        desc: "按最严交集计算任意连续90日1%/2%、董高年度25%、协议≥5%及司法/赠与/ETF/询价分流。",
        statuteIds: ["sse15_art12_13", "sse15_art14", "sse_agree_guide_art5_6", "sse15_art15", "sse15_art21_26", "sse_star_4"],
        faqIds: ["faq_15", "faq_16", "faq_19", "faq_20", "faq_23", "faq_24"],
        caseIds: ["case_2025_block_no_predisclosure"]
      },
      {
        id: "step6_disclosure",
        code: "STEP_06",
        name: "合规信披与刻度说",
        shortTitle: "事前/事中/事后",
        desc: "统筹董秘核查、T-15交易日预披露、2交易日结果及变动申报，以及第19号意见5%/1%刻度说停牌拦截。",
        statuteIds: ["sse15_art10_11", "sse8_art4_8", "sse8_art28", "csrc_op19_art1_6", "sec_art63"],
        faqIds: ["faq_08", "faq_25", "faq_33"],
        caseIds: ["case_2025_block_no_predisclosure", "case_2025_tick_pierce_5pct"]
      }
    ],

    identities: [
      {
        id: "controlling_shareholder",
        ruleId: "R-ID-CTRL",
        label: "控股股东 / 实际控制人",
        shortLabel: "控股股东/实控人",
        category: "base",
        desc: "上市公司控股股东、实际控制人（无论持股是否≥5%）；无控股股东/实控人时，持股≥5%第一大股东比照适用。自动隐式继承一般大股东规则。",
        statuteIds: ["sse15_art2", "sse15_art6", "sse15_art7", "sse15_art16_18"],
        faqIds: ["faq_05", "faq_11"],
        caseIds: ["case_2025_pb_ipo_mixed"]
      },
      {
        id: "major_shareholder",
        ruleId: "R-ID-MAJ",
        label: "一般大股东（持股 ≥5%）",
        shortLabel: "一般大股东 ≥5%",
        category: "base",
        desc: "合并普通/信用/他人账户、转融通未归还、约定购回未购回及一致行动人持股（A+B+H合计，不含优先股）；减持仅计A股。",
        statuteIds: ["sse15_art2", "sse15_art5", "sse15_art16_18", "sse15_art28_34"],
        faqIds: ["faq_05", "faq_10", "faq_24"],
        caseIds: ["case_2025_block_no_predisclosure"]
      },
      {
        id: "director_officer",
        ruleId: "R-ID-DO",
        label: "董事、高级管理人员",
        shortLabel: "董事/高级管理人员",
        category: "base",
        desc: "2025年上交所口径已同步新《公司法》去除监事（深交所2024版第18号仍含“董监高”原表述）；含名下、他人及信用账户。",
        statuteIds: ["sse15_art2", "sse15_art9", "sse15_art15", "sse8_art4_8", "sse8_art9"],
        faqIds: ["faq_01", "faq_02", "faq_03"],
        caseIds: ["case_2025_divorce_split"]
      },
      {
        id: "specific_shareholder",
        ruleId: "R-ID-SPEC",
        label: "特定股东（<5% 持首发前股份）",
        shortLabel: "特定股东(<5%首发前)",
        category: "base",
        desc: "大股东以外持有IPO前发行股份（含解禁前非交易过户受让方）。适用90日竞价1%/大宗2%及协议转让规则，法定无需15交易日预披露。",
        statuteIds: ["sse15_art2", "sse15_art12_13", "sse15_art14", "sse15_art28_34"],
        faqIds: ["faq_14"],
        caseIds: []
      },
      {
        id: "ipo_controller",
        ruleId: "R-ID-IPO-CTRL",
        label: "IPO 时控股股东 / 实控人及一致行动人",
        shortLabel: "IPO实控方(破发轨)",
        category: "derived",
        desc: "以IPO时（或转板/重新上市时）的身份为准（无实控人时为≥5%第一大股东）；不具有相关身份后仍须永久持续遵守第8条破发限制。",
        statuteIds: ["sse15_art8", "csrc_reduce_art11"],
        faqIds: ["faq_12"],
        caseIds: []
      },
      {
        id: "concerted_party",
        ruleId: "R-ID-CA",
        label: "一致行动人",
        shortLabel: "一致行动人",
        category: "derived",
        desc: "依《收购办法》第83条认定，与大股东/实控人合并计算持股及减持额度；关联方为控股股东/实控人时（concertedWithController）须共同遵守第6、7条；一致行动人之间通过大宗/协议转让亦视为减持。",
        statuteIds: ["sse15_art16_18", "acq_art83"],
        faqIds: ["faq_09", "faq_11", "faq_12"],
        caseIds: []
      },
      {
        id: "former_concerted_6m",
        ruleId: "R-ID-CA-EX6M",
        label: "解除一致行动关系未满 6 个月",
        shortLabel: "解除一致行动<6月",
        category: "derived",
        desc: "自解除一致行动关系之日起6个月内续守大股东规定；若原系控股股东/实控人（formerWasController），还须续守第6条和第7条。",
        statuteIds: ["sse15_art16_18", "csrc_reduce_art20_23"],
        faqIds: ["faq_05"],
        caseIds: []
      },
      {
        id: "dropped_below_5_90d",
        ruleId: "R-ID-DROP-90D",
        label: "大股东持股降至 <5% 未满 90 日",
        shortLabel: "降至<5%未满90日",
        category: "derived",
        desc: "大股东通过竞价/大宗减持至<5%后90个自然日内继续竞价/大宗减持仍守大股东规定；深交所第18号第24条显式包含被动稀释失格。",
        statuteIds: ["sse15_art19_20", "szse18_art24"],
        faqIds: ["faq_07"],
        caseIds: []
      },
      {
        id: "dropped_by_agreement_6m",
        ruleId: "R-ID-AGREE-6M",
        label: "协议转让失格未满 6 个月",
        shortLabel: "协议失格<6月",
        category: "derived",
        desc: "大股东协议转让失格后6个月内续守第10–13条（预披露、进展结果、1%/2%）；原控股股东/实控人（formerWasController）还须续守第7条（不含第6条）。",
        statuteIds: ["sse15_art14", "csrc_reduce_art12_14"],
        faqIds: ["faq_07", "faq_15"],
        caseIds: []
      },
      {
        id: "split_major",
        ruleId: "R-ID-SPLIT-MAJ",
        label: "大股东离婚 / 组织终止 / 分立过出或过入方",
        shortLabel: "大股东离婚/分立分割方",
        category: "derived",
        desc: "大股东因离婚、法人或非法人组织终止、公司分立分配股份的，须合并判定身份、按原身份持续共同遵守，原实控方续守第6、7条。后续大宗/协议减持受限股须核受让锁定，协议失格另核6个月延续义务。过户前商定并披露额度分配方案（未商定按持股比例）。",
        statuteIds: ["sse15_art19_20", "sse15_art12_13", "sse15_art14", "sse15_art6", "sse15_art7", "sse_list_4_5_2"],
        faqIds: ["faq_13"],
        caseIds: ["case_2025_divorce_split"]
      },
      {
        id: "split_do",
        ruleId: "R-ID-SPLIT-DO",
        label: "董高离婚分割股份过出或过入方",
        shortLabel: "董高离婚分割方",
        category: "derived",
        desc: "董事、高管因离婚分配股份的，过出方、过入方在该董高就任时确定的任期内和任期届满后6个月内各自每年转让≤各自持股25%，并持续共同遵守董高减持规定（不误套大股东1%/2%额度）。",
        statuteIds: ["sse15_art19_20", "csrc_do_art9_13"],
        faqIds: ["faq_03"],
        caseIds: ["case_2025_divorce_split"]
      },
      {
        id: "vc_fund",
        ruleId: "R-ID-VC",
        label: "符合条件的创投基金 / 私募股权基金",
        shortLabel: "创投/私募基金",
        category: "derived",
        desc: "在中基协备案且符合《创投减持特别规定》的基金，减持首发前股份依截至上市日投资期限适用90日/60日/30日/不限比例反向挂钩优惠。",
        statuteIds: ["csrc_vc_art2", "sse15_art28_34"],
        faqIds: [],
        caseIds: []
      },
      {
        id: "tech_core",
        ruleId: "R-ID-STAR-TECH",
        label: "科创板核心技术人员（科创板专属）",
        shortLabel: "科创板核心技术人员",
        category: "star",
        desc: "上市12个月及离职后6个月内禁减首发前股份；限售期满4年内每年≤上市时首发前股份25%且比例可累积使用；未盈利企业前3完整年度禁减。",
        statuteIds: ["sse_star_2_4"],
        faqIds: ["faq_26", "faq_27"],
        caseIds: []
      }
    ],

    lockups: [
      {
        id: "lock_ipo_12m",
        ruleId: "R-LOCK-IPO-12M",
        scope: "acquired_only",
        appliesToSources: ["ipo_pre"],
        label: "IPO 首发前股份（一般股东 12 个月未满）",
        shortLabel: "IPO首发前 · 一般(12月)",
        desc: "自发行人股票上市之日起12个月内不得转让（仅限本次首发前股份）。",
        statuteIds: ["sse_list_3_1"],
        faqIds: [],
        caseIds: []
      },
      {
        id: "lock_ipo_36m",
        ruleId: "R-LOCK-IPO-36M",
        scope: "acquired_only",
        appliesToSources: ["ipo_pre"],
        label: "IPO 首发前股份（实控方/承诺主体 36 个月未满）",
        shortLabel: "IPO首发前 · 实控方(36月)",
        desc: "自股票上市之日起36个月内不得转让（满1年后同一实控人转让或挽救财务危机经同意可豁免）。",
        statuteIds: ["sse_list_3_1"],
        faqIds: [],
        caseIds: []
      },
      {
        id: "lock_po_6m",
        ruleId: "R-LOCK-PO-6M",
        scope: "acquired_only",
        appliesToSources: ["class_c", "non_spec_po_incentive"],
        label: "向特定对象发行（一般对象 6 个月未满）",
        shortLabel: "定增限售 · 一般(6月)",
        desc: "自发行结束之日起6个月内不得转让（同一实控人内部转让且承继义务除外）。",
        statuteIds: ["refinance_art57_59", "sse_list_3_1"],
        faqIds: ["faq_14"],
        caseIds: []
      },
      {
        id: "lock_po_18m",
        ruleId: "R-LOCK-PO-18M",
        scope: "acquired_only",
        appliesToSources: ["class_c", "non_spec_po_incentive"],
        label: "向特定对象发行（实控/取控/战投 18 个月未满）",
        shortLabel: "定增限售 · 实控/战投(18月)",
        desc: "属于《再融资注册办法》第57条第2款情形的，自发行结束之日起18个月内不得转让。",
        statuteIds: ["refinance_art57_59"],
        faqIds: [],
        caseIds: []
      },
      {
        id: "lock_ma",
        ruleId: "R-LOCK-MA",
        scope: "acquired_only",
        appliesToSources: ["class_c", "non_spec_po_incentive"],
        label: "重大资产重组发行股份锁定期未满（12/24/36月）",
        shortLabel: "重大资产重组(12/24/36月)",
        desc: "一般12月；实控方/取控/资产<12月为36月；重组上市原实控方36月、其他24月；私募满48月资产适用6/12月例外。",
        statuteIds: ["ma_art47"],
        faqIds: [],
        caseIds: []
      },
      {
        id: "lock_acq_18m",
        ruleId: "R-LOCK-ACQ",
        scope: "all_shares",
        appliesToSources: "all",
        label: "上市公司收购锁定期（18 个月未满，全量锁定）",
        shortLabel: "收购全量锁定(18月)",
        desc: "B类全量限售：收购完成后18个月内不得转让所持被收购公司股份（同一实控人内部转让除外；成第一大股东<30%亦适用）。",
        statuteIds: ["sec_art75", "acq_art74"],
        faqIds: ["faq_32"],
        caseIds: []
      },
      {
        id: "lock_bankrupt_12m",
        ruleId: "R-LOCK-BK-12M",
        scope: "acquired_only",
        appliesToSources: ["class_c", "non_spec_po_incentive"],
        label: "破产重整投资人锁定期（12 个月未满，仅新取得股）",
        shortLabel: "破产重整 · 投资人(12月)",
        desc: "重整投资人取得的新增股份自发行/过户登记之日起12个月内不得转让（不影响老股或竞价买入股）。",
        statuteIds: ["csrc_bankrupt_art9"],
        faqIds: [],
        caseIds: []
      },
      {
        id: "lock_bankrupt_36m",
        ruleId: "R-LOCK-BK",
        scope: "all_shares",
        appliesToSources: "all",
        label: "破产重整实控方锁定期（36 个月未满，全量锁定）",
        shortLabel: "破产重整 · 实控方(36月)",
        desc: "成为控股股东/实控人或控制权未变更的原控股股东/实控人（含原有老股及新股）均锁36月。",
        statuteIds: ["csrc_bankrupt_art9"],
        faqIds: [],
        caseIds: []
      },
      {
        id: "lock_recv_6m",
        ruleId: "R-LOCK-RECV6M",
        scope: "acquired_only",
        appliesToSources: ["class_c"],
        label: "大宗/协议/扣划/赠与受让未满 6 个月",
        shortLabel: "大宗/协议/扣划/赠与受让<6月",
        desc: "受让大股东或特定股东受限股份后6个月内不得减持（含不得再协议转让）。",
        statuteIds: ["sse15_art12_13", "sse15_art14", "sse15_art21_26"],
        faqIds: ["faq_15", "faq_16", "faq_18", "faq_19", "faq_20"],
        caseIds: []
      },
      {
        id: "lock_promise",
        ruleId: "R-LOCK-PROMISE",
        scope: "custom",
        appliesToSources: "all",
        label: "公开承诺限售 / 公司章程更严约定未届满",
        shortLabel: "公开承诺 / 章程更严限售",
        desc: "存在有效延长锁定期、不减持承诺、减持价格下限或公司章程更严规定，必须严格遵守。",
        statuteIds: ["sse15_art3_4", "sse8_art4_8"],
        faqIds: ["faq_02", "faq_29"],
        caseIds: []
      },
      {
        id: "lock_star_unprofitable",
        ruleId: "R-LOCK-STAR-UNP",
        scope: "acquired_only",
        appliesToSources: ["ipo_pre"],
        label: "科创板上市时未盈利且未满 3 个完整会计年度",
        shortLabel: "科创板未盈利(3完整年度)",
        desc: "实现盈利前，实控人及董高、核心技术人员上市起3个完整会计年度禁减首发前股份（离职继续适用）。",
        statuteIds: ["sse_star_2_4"],
        faqIds: ["faq_26"],
        caseIds: []
      }
    ],

    shareSources: [
      {
        id: "ipo_pre",
        ruleId: "R-SRC-IPO-PRE",
        label: "特定股份（IPO 首发前股份）",
        shortLabel: "首发前特定股",
        isRestrictedPool: true,
        desc: "适用大股东及特定股东全部减持限制、90日1%/2%额度、破发破净分红限制及第27条优先扣减规则。",
        statuteIds: ["sse15_art2", "sse15_art27"],
        faqIds: ["faq_06", "faq_17"],
        caseIds: ["case_2025_pb_ipo_mixed"]
      },
      {
        id: "class_c",
        ruleId: "R-SRC-CLASS-C",
        label: "C 类其他受限股份（大宗/协议受让、定增解禁、重组等）",
        shortLabel: "C类受限股",
        isRestrictedPool: true,
        desc: "大股东持有的除特定股份、竞价买入和公开发行取得外的其他受限股份，受大股东全部限制；丧失大股东身份后不再构成C类股。",
        statuteIds: ["sse15_art2", "sse15_art27"],
        faqIds: ["faq_06", "faq_17", "faq_18"],
        caseIds: []
      },
      {
        id: "public_offer",
        ruleId: "R-SRC-PUB-OFFER",
        label: "参与公开发行取得股份（不含重组上市/股权激励）",
        shortLabel: "公开发行取得",
        isRestrictedPool: false,
        desc: "大股东减持时豁免1%/2%额度、15交易日预披露与受让锁6月，但不豁免破发/破净/分红不达标（第7/8条）及处罚红线。",
        statuteIds: ["sse15_art2", "sse15_art28_34", "csrc_reduce_art2"],
        faqIds: ["faq_06"],
        caseIds: ["case_2025_pb_ipo_mixed"]
      },
      {
        id: "auction_bought",
        ruleId: "R-SRC-AUC-BOUGHT",
        label: "集中竞价交易买入股份",
        shortLabel: "集中竞价买入",
        isRestrictedPool: false,
        desc: "大股东减持时豁免破发/破净/分红不达标、1%/2%额度与15交易日预披露（仍受处罚/短线/融券及协议第14条1款约束）；但若兼任在任董高，绝不豁免董高25%、窗口期及预披露！",
        statuteIds: ["sse15_art2", "sse15_art15", "csrc_reduce_art2"],
        faqIds: ["faq_06", "faq_17"],
        caseIds: ["case_2025_pb_ipo_mixed"]
      },
      {
        id: "non_spec_po_incentive",
        ruleId: "R-SRC-NON-SPEC",
        label: "非大股东持有的定增 / 股权激励 / 员工持股定增",
        shortLabel: "非大股东定增/激励",
        isRestrictedPool: false,
        desc: "持股<5%非大股东持有的向特定对象发行股份、股权激励股份、员工持股计划定增股份，不属于特定股份，不适用《第15号指引》（兼任董高除外）。",
        statuteIds: ["sse15_art2", "sse15_art28_34"],
        faqIds: ["faq_14", "faq_21", "faq_22"],
        caseIds: []
      }
    ],

    redLines: [
      {
        id: "insider_info",
        ruleId: "R-RED-INSIDER",
        title: "掌握未公开内幕信息",
        shortLabel: "内幕信息期间",
        severity: "hard_block",
        appliesToIdentities: ["all"],
        blockedMethods: ["auction", "block_trade", "agreement", "inquiry"],
        exemptSources: [],
        exemptIfPreDisclosed: false,
        exceptionText: "内幕信息依法公开披露前绝对禁止交易，无任何豁免。",
        summary: "知悉或非法获取证券交易内幕信息尚未公开。",
        statuteIds: ["sec_art53"],
        faqIds: ["faq_31"],
        caseIds: []
      },
      {
        id: "short_swing",
        ruleId: "R-RED-SHORT",
        title: "短线交易红线（近 6 个月内有买入）",
        shortLabel: "短线交易(6月内有买入)",
        severity: "hard_block",
        appliesToIdentities: ["controlling_shareholder", "major_shareholder", "director_officer", "concerted_party", "split_major"],
        blockedMethods: ["auction", "block_trade", "agreement", "inquiry"],
        exemptSources: [],
        exemptIfPreDisclosed: false,
        exemptSpecialScenarios: ["etf", "judicial_auction", "judicial_transfer", "gift", "exchangeable_bond"],
        exceptionText: "合并核查配偶、父母、子女及他人账户。ETF认申赎、司法强制执行、捐赠等非交易行为、可交债换股及违规减持购回等依第6条核验，利用信息优势等谋取非法利益的除外。",
        reviewNote: "【短线交易法定例外核查 · 2026年《关于短线交易监管的若干规定》第6条】仅就本次特殊处置核验。须确认不存在利用信息优势等谋取非法利益的情形，否则不予豁免。非法院强制执行的普通股票质押或两融违约自行平仓不适用司法强执例外。仍须按《第15号指引》第22至25条核查对应额度、披露与受让锁定。",
        summary: "大股东或董事、高管在买入后6个月内卖出（收益归公司所有）。",
        statuteIds: ["sec_art44", "csrc_reduce_art29_30", "csrc_short_swing_2026_art6"],
        faqIds: ["faq_02"],
        caseIds: []
      },
      {
        id: "increasing_plan",
        ruleId: "R-RED-INC-PLAN",
        title: "增持计划实施完毕公告前",
        shortLabel: "增持计划未完毕",
        severity: "hard_block",
        appliesToIdentities: ["all"],
        blockedMethods: ["auction", "block_trade", "agreement", "inquiry"],
        exemptSources: [],
        exemptIfPreDisclosed: false,
        exceptionText: "须待上市公司正式发布增持计划实施完毕公告后方可减持。",
        summary: "相关股东正处于已披露增持计划实施期间内。",
        statuteIds: ["sse8_art21_24"],
        faqIds: ["faq_30", "faq_31"],
        caseIds: []
      },
      {
        id: "window_period",
        ruleId: "R-RED-WINDOW",
        title: "董事、高管窗口期禁售（15日 / 5日 / 重大事件）",
        shortLabel: "董高窗口期(15日/5日)",
        severity: "hard_block",
        appliesToIdentities: ["director_officer", "split_do"],
        officerActiveOnly: true,
        blockedMethods: ["auction", "block_trade", "agreement", "inquiry"],
        exemptSources: [],
        exemptIfPreDisclosed: false,
        exceptionText: "竞价买入股亦不可豁免！年/半年报前15日（推迟从原预约日前15日至公告前1日）、季报/预告/快报前5日（自然日）、重大事件决策至披露日均禁售。",
        summary: "在任董事、高管处于定期报告或重大事项信息披露敏感窗口期。",
        statuteIds: ["sse8_art9", "csrc_do_art9_13"],
        faqIds: ["faq_02"],
        caseIds: []
      },
      {
        id: "do_resign_6m",
        ruleId: "R-RED-DO-RESIGN",
        title: "董事、高管离职后 6 个月内",
        shortLabel: "董高离职未满6月",
        severity: "hard_block",
        appliesToIdentities: ["director_officer", "split_do"],
        blockedMethods: ["auction", "block_trade", "agreement", "inquiry"],
        exemptSources: [],
        exemptIfPreDisclosed: false,
        exceptionText: "涵盖离职前持有及实际离任后新增持的本公司股份；无例外。",
        summary: "自实际离任之日起6个月内全额禁售。",
        statuteIds: ["sse8_art4_8", "sse15_art9", "comp_art160"],
        faqIds: ["faq_01", "faq_02"],
        caseIds: []
      },
      {
        id: "do_list_1y",
        ruleId: "R-RED-DO-LIST1Y",
        title: "公司股票上市交易未满 1 年（董事高管）",
        shortLabel: "上市未满1年(董高)",
        severity: "hard_block",
        appliesToIdentities: ["director_officer", "split_do"],
        blockedMethods: ["auction", "block_trade", "agreement", "inquiry"],
        exemptSources: [],
        exemptIfPreDisclosed: false,
        exceptionText: "法定1年禁售期，竞价买入股亦受约束。",
        summary: "公司股票上市交易之日起1年内董事、高管不得转让。",
        statuteIds: ["comp_art160", "csrc_do_art4_8"],
        faqIds: [],
        caseIds: []
      },
      {
        id: "self_case_6m",
        ruleId: "R-RED-SELF-CASE",
        title: "本人/大股东被立案调查或处罚未满 6 个月",
        shortLabel: "本人/大股东立案处罚<6月",
        severity: "hard_block",
        appliesToIdentities: ["controlling_shareholder", "major_shareholder", "director_officer", "concerted_party", "former_concerted_6m", "dropped_below_5_90d", "split_major", "split_do"],
        blockedMethods: ["auction", "block_trade", "agreement", "inquiry"],
        exemptSources: [],
        exemptIfPreDisclosed: false,
        exceptionText: "涉及与本上市公司有关的证券期货违法犯罪被立案调查/侦查期间或处罚/刑罚未满6个月，竞价买入股亦不可豁免。",
        summary: "大股东或董事、高管自身涉嫌违法犯罪立案或处罚未满6个月。",
        statuteIds: ["sse15_art5", "sse15_art9"],
        faqIds: ["faq_01", "faq_10"],
        caseIds: []
      },
      {
        id: "self_fine_unpaid",
        ruleId: "R-RED-SELF-FINE",
        title: "被证监会行政处罚罚没款未足额缴纳",
        shortLabel: "罚没款未足额缴纳",
        severity: "hard_block",
        appliesToIdentities: ["controlling_shareholder", "major_shareholder", "director_officer", "concerted_party", "former_concerted_6m", "dropped_below_5_90d", "split_major", "split_do"],
        blockedMethods: ["auction", "block_trade", "agreement", "inquiry"],
        exemptSources: [],
        exemptIfPreDisclosed: false,
        exceptionText: "法律、行政法规另有规定或者减持资金专项用于缴纳罚没款的除外（须与监管沟通专项资金闭环）。",
        summary: "因证券期货违法被证监会处罚尚未足额缴纳罚没款。",
        statuteIds: ["sse15_art5", "sse15_art9"],
        faqIds: ["faq_01", "faq_10"],
        caseIds: []
      },
      {
        id: "self_censure_3m",
        ruleId: "R-RED-SELF-CENS",
        title: "本人/大股东被交易所公开谴责未满 3 个月",
        shortLabel: "本人/大股东谴责<3月",
        severity: "hard_block",
        appliesToIdentities: ["controlling_shareholder", "major_shareholder", "director_officer", "concerted_party", "former_concerted_6m", "dropped_below_5_90d", "split_major", "split_do"],
        blockedMethods: ["auction", "block_trade", "agreement", "inquiry"],
        exemptSources: [],
        exemptIfPreDisclosed: false,
        exceptionText: "因涉及与本上市公司有关违法违规被交易所公开谴责未满3个月。",
        summary: "大股东或董事、高管自身被交易所公开谴责未满3个月。",
        statuteIds: ["sse15_art5", "sse15_art9"],
        faqIds: ["faq_01", "faq_10"],
        caseIds: []
      },
      {
        id: "co_case_6m",
        ruleId: "R-RED-CO-CASE",
        title: "上市公司被立案调查或处罚未满 6 个月",
        shortLabel: "公司立案处罚<6月",
        severity: "hard_block",
        appliesToIdentities: ["controlling_shareholder", "director_officer", "concerted_party", "former_concerted_6m", "split_do", "split_major"],
        requiresControllerForDerived: true,
        blockedMethods: ["auction", "block_trade", "agreement", "inquiry"],
        exemptSources: [],
        exemptIfPreDisclosed: false,
        exceptionText: "上市公司涉嫌证券期货违法犯罪被立案调查/侦查或处罚/刑罚未满6个月，约束控股股东/实控人及其一致行动人、在任董高及原实控人解除一致行动6个月内、原实控人分割方。",
        summary: "上市公司自身涉违法犯罪被立案或处罚未满6个月。",
        statuteIds: ["sse15_art6", "sse15_art9", "sse15_art16_18"],
        faqIds: ["faq_01", "faq_11"],
        caseIds: []
      },
      {
        id: "co_censure_3m",
        ruleId: "R-RED-CO-CENS",
        title: "上市公司被交易所公开谴责未满 3 个月",
        shortLabel: "公司公开谴责<3月",
        severity: "hard_block",
        appliesToIdentities: ["controlling_shareholder", "concerted_party", "former_concerted_6m", "split_major"],
        requiresControllerForDerived: true,
        blockedMethods: ["auction", "block_trade", "agreement", "inquiry"],
        exemptSources: [],
        exemptIfPreDisclosed: false,
        exceptionText: "注：第9条董事高管红线不含“上市公司公开谴责”，仅约束控股股东/实控人及其一致行动人（含原实控人解除一致行动6个月内及原实控人分割方）。",
        summary: "上市公司被交易所公开谴责未满3个月（第6条）。",
        statuteIds: ["sse15_art6", "sse15_art16_18"],
        faqIds: ["faq_11"],
        caseIds: []
      },
      {
        id: "major_delisting",
        ruleId: "R-RED-DELIST",
        title: "上市公司可能触及重大违法强制退市情形",
        shortLabel: "重大违法退市风险",
        severity: "hard_block",
        appliesToIdentities: ["controlling_shareholder", "director_officer", "concerted_party", "former_concerted_6m", "split_do", "split_major"],
        requiresControllerForDerived: true,
        blockedMethods: ["auction", "block_trade", "agreement", "inquiry"],
        exemptSources: [],
        exemptIfPreDisclosed: false,
        exceptionText: "自行政处罚事先告知书或司法裁判作出日起，至终止上市摘牌或收到未触及重大违法强制退市决定/生效裁判前全渠道禁减。",
        summary: "公司处于重大违法强制退市风险限制转让期内。",
        statuteIds: ["sse15_art6", "sse15_art9", "sse15_art16_18"],
        faqIds: ["faq_01", "faq_11"],
        caseIds: []
      },
      {
        id: "fund_guarantee",
        ruleId: "R-RED-FUND-GUAR",
        title: "资金占用 / 违规担保未全部归还或解除",
        shortLabel: "资金占用/违规担保",
        severity: "hard_block",
        appliesToIdentities: ["controlling_shareholder", "concerted_party", "split_major"],
        requiresControllerForDerived: true,
        blockedMethods: ["auction", "block_trade", "agreement", "inquiry"],
        exemptSources: [],
        exemptIfPreDisclosed: false,
        exceptionText: "转让所持有、控制的公司股份所得资金专项用以清偿占用资金、解除违规担保的除外（须专项资金闭环核查）。",
        summary: "控股股东/实控人及其关联人存在资金占用或违规担保未清偿解除。",
        statuteIds: ["sse_list_4_5_2"],
        faqIds: [],
        caseIds: []
      },
      {
        id: "dividend_fail",
        ruleId: "R-RED-DIV",
        title: "分红不达标（近 3 年未分红或 < 年均净利 30%）",
        shortLabel: "分红不达标",
        severity: "conditional_block",
        appliesToIdentities: ["controlling_shareholder", "concerted_party", "former_concerted_6m", "dropped_by_agreement_6m", "split_major"],
        requiresControllerForDerived: true,
        blockedMethods: ["auction", "block_trade", "inquiry"],
        exemptSources: ["auction_bought"],
        exemptIfPreDisclosed: true,
        exemptPrePlanMethods: ["auction", "block_trade"],
        exceptionText: "① 阻断集中竞价、大宗交易及科创板询价转让（不阻断合法协议转让）；② 集中竞价买入股豁免（公开发行取得股不豁免）；③ 竞价/大宗已按第10条合规预披露减持计划的除外，不豁免科创板询价转让。",
        summary: "最近3个已披露经审计年报年度未现金分红或累计低于年均归母净利润30%（负值年不计）。",
        statuteIds: ["sse15_art7", "sse15_art2", "sse15_art14", "sse15_art16_18", "sse_star_4"],
        faqIds: ["faq_06", "faq_11", "faq_12"],
        caseIds: ["case_2025_pb_ipo_mixed"]
      },
      {
        id: "pb_below_1",
        ruleId: "R-RED-PB",
        title: "破净（年度末或最近一期末每股净资产）",
        shortLabel: "破净",
        severity: "conditional_block",
        appliesToIdentities: ["controlling_shareholder", "concerted_party", "former_concerted_6m", "dropped_by_agreement_6m", "split_major"],
        requiresControllerForDerived: true,
        blockedMethods: ["auction", "block_trade", "inquiry"],
        exemptSources: ["auction_bought"],
        exemptIfPreDisclosed: true,
        exemptPrePlanMethods: ["auction", "block_trade"],
        exceptionText: "① 阻断集中竞价、大宗交易及科创板询价转让（协议转让仍可评估）；② 竞价买入股豁免（公开发行取得股不豁免）；③ 竞价/大宗已按第10条合规预披露计划的除外，不豁免科创板询价转让。",
        summary: "最近20个交易日任一日向后复权收盘价低于最近一个会计年度或者最近一期财务报告期末每股归母净资产（满足其一即触发破净）。",
        statuteIds: ["sse15_art7", "sse15_art2", "sse15_art14", "sse15_art16_18", "sse_star_4"],
        faqIds: ["faq_06", "faq_11", "faq_12"],
        caseIds: ["case_2025_pb_ipo_mixed"]
      },
      {
        id: "ipo_underwater",
        ruleId: "R-RED-IPO-PRICE",
        title: "破发（近 20 日任一日收盘价 < 首发发行价）",
        shortLabel: "破发",
        severity: "conditional_block",
        appliesToIdentities: ["ipo_controller"],
        blockedMethods: ["auction", "block_trade", "inquiry"],
        exemptSources: ["auction_bought"],
        exemptIfPreDisclosed: true,
        exemptPrePlanMethods: ["auction", "block_trade"],
        exceptionText: "约束IPO时控股股东/实控人（或无实控人时≥5%第一大股东）及其一致行动人，失格后永久持续遵守；阻断竞价、大宗及科创板询价转让，竞价买入股及按第10条合规预披露的竞价/大宗计划除外，不豁免科创板询价转让。",
        summary: "最近20个交易日任一日向后复权收盘价低于首发发行价（转板/重新上市按首日开盘参考价）。",
        statuteIds: ["sse15_art8", "csrc_reduce_art11", "sse_star_4"],
        faqIds: ["faq_12"],
        caseIds: ["case_2025_pb_ipo_mixed"]
      },
      {
        id: "margin_derivative",
        ruleId: "R-RED-MARGIN",
        title: "融券卖出 / 两融 / 衍生品 / 未了结融券合约",
        shortLabel: "融券/两融/衍生品",
        severity: "warning",
        appliesToIdentities: ["controlling_shareholder", "major_shareholder", "director_officer", "concerted_party", "former_concerted_6m", "dropped_below_5_90d", "split_major", "split_do"],
        blockedMethods: [],
        exemptSources: [],
        exemptIfPreDisclosed: false,
        exceptionText: "大股东与董事、高管严禁融券卖出、开展以本公司股票为标的的衍生品及两融交易；限售/禁减股不得转融通出借，获得限售股前须了结未了结融券合约。",
        summary: "不得融券卖出、开展两融或标的股票衍生品交易。",
        statuteIds: ["sse15_art21_26", "sse8_art21_24"],
        faqIds: [],
        caseIds: []
      }
    ],

    methods: [
      {
        id: "auction",
        ruleId: "R-CH-AUCTION",
        name: "集中竞价交易",
        quota90dRate: 0.01,
        preDisclosureDays: 15,
        maxIntervalMonths: 3,
        transfereeLockMonths: 0,
        deductionRule: "90日1%额度内优先扣受限股，超额度优先扣非受限股",
        statuteIds: ["sse15_art10_11", "sse15_art12_13", "sse15_art27"],
        faqIds: ["faq_17", "faq_23"],
        caseIds: ["case_2025_tick_pierce_5pct"]
      },
      {
        id: "block_trade",
        ruleId: "R-CH-BLOCK",
        name: "大宗交易",
        quota90dRate: 0.02,
        preDisclosureDays: 15,
        maxIntervalMonths: 3,
        transfereeLockMonths: 6,
        deductionRule: "90日2%额度内优先扣受限股，超额度优先扣非受限股；受让方锁定6个月",
        statuteIds: ["sse15_art10_11", "sse15_art12_13", "sse15_art27"],
        faqIds: ["faq_16", "faq_17"],
        caseIds: ["case_2025_block_no_predisclosure"]
      },
      {
        id: "agreement",
        ruleId: "R-CH-AGREE",
        name: "协议转让",
        quota90dRate: null,
        minSingleTransfereeRatio: 0.05,
        minPriceRatioMain: 0.90,
        minPriceRatioST: 0.90,
        minPriceRatioStar: 0.80,
        preDisclosureDays: 0,
        transfereeLockMonths: 6,
        deductionRule: "优先扣非受限股（受让未满6个月受限股不得协议转让）；大股东/特定股东核第14条，全部股东另核办理指引第5、6条，常规单个受让方≥5%，底价按签署日大宗交易下限",
        statuteIds: ["sse15_art14", "sse15_art27", "sse_agree_guide_art5_6"],
        faqIds: ["faq_15", "faq_18"],
        caseIds: []
      },
      {
        id: "inquiry",
        ruleId: "R-CH-STAR-INQ",
        name: "科创板询价转让 / 配售",
        starOnly: true,
        quota90dRate: null,
        preDisclosureDays: 0,
        transfereeLockMonths: 6,
        deductionRule: "仅限首发前股份，不占用竞价1%/大宗2%额度，依《科创板4号指引》执行（破发/破净/分红不达标时禁止实控方询价转让）",
        statuteIds: ["sse_star_4", "sse15_art28_34"],
        faqIds: [],
        caseIds: []
      }
    ],

    specialScenarios: [
      {
        id: "none",
        ruleId: "R-SPC-NONE",
        name: "常规二级市场/协议减持",
        summary: "适用常规减持方式及信息披露规则。",
        statuteIds: ["sse15_art2"],
        faqIds: [],
        caseIds: []
      },
      {
        id: "judicial_auction",
        ruleId: "R-SPC-JUD-MKT",
        name: "法院通过竞价/大宗强制执行",
        summary: "仍守竞价1%/大宗2%额度及大宗受让方锁6个月，但豁免15交易日预披露（改为收到执行通知后2个交易日内披露），且董高豁免25%限制。",
        shortSwingCheck: "第（五）项，须核实法院强制执行通知。",
        statuteIds: ["csrc_short_swing_2026_art6", "sse15_art21_26", "sse15_art15", "csrc_do_art9_13"],
        faqIds: ["faq_19"],
        caseIds: []
      },
      {
        id: "judicial_transfer",
        ruleId: "R-SPC-JUD-XFER",
        name: "司法扣划 / 划转等非交易过户",
        summary: "参照协议转让规则，但豁免单个受让方≥5%和价格下限，董高豁免25%；特定/C类股过入方仍须锁定6个月，过出方失格或涉特定股续守第14条。",
        shortSwingCheck: "第（五）项，须核实扣划、划转是否属于司法强制执行。",
        statuteIds: ["csrc_short_swing_2026_art6", "sse15_art21_26", "sse15_art14"],
        faqIds: ["faq_19"],
        caseIds: []
      },
      {
        id: "gift",
        ruleId: "R-SPC-GIFT",
        name: "股份赠与（含赠与员工持股计划）",
        summary: "参照协议转让规则，豁免单个受让方≥5%和价格下限；受赠方锁定6个月，赠与人失格或涉特定股须续守第14条第2、3款。",
        shortSwingCheck: "第（五）项，须核实赠与是否属于捐赠等非交易行为。",
        statuteIds: ["csrc_short_swing_2026_art6", "sse15_art21_26", "sse15_art14"],
        faqIds: ["faq_20", "faq_21"],
        caseIds: []
      },
      {
        id: "etf",
        ruleId: "R-SPC-ETF",
        name: "以股份认购 / 申购 ETF 份额",
        summary: "视同集中竞价交易减持，占用任意连续90日1%竞价额度，须履行15个交易日预披露等全部竞价合规义务。",
        shortSwingCheck: "第（四）项，须核实ETF认购、申购凭证。",
        statuteIds: ["csrc_short_swing_2026_art6", "sse15_art21_26", "sse15_art12_13"],
        faqIds: ["faq_23"],
        caseIds: []
      },
      {
        id: "exchangeable_bond",
        ruleId: "R-SPC-EB",
        name: "可交换公司债券（EB）换股",
        summary: "适用《第15号指引》关于股东减持股份的相关规定，换股导致的减持须提前统筹额度与披露义务。",
        shortSwingCheck: "第（二）项，须核实可交换公司债券换股记录。",
        statuteIds: ["csrc_short_swing_2026_art6", "sse15_art21_26"],
        faqIds: [],
        caseIds: []
      }
    ],

    starRules: [
      {
        id: "star_unprofitable",
        ruleId: "R-DIFF-STAR-UNP",
        title: "科创板上市时未盈利企业减持限制",
        summary: "实现盈利前，实控人上市起3个完整会计年度禁减首发前，第4、5年每年≤总股本2%；董高及核心技术人员3个完整会计年度禁减（离职继续遵守）。",
        statuteIds: ["sse_star_2_4"],
        faqIds: ["faq_26"],
        caseIds: []
      },
      {
        id: "star_tech_core",
        ruleId: "R-DIFF-STAR-TECH",
        title: "科创板核心技术人员减持阶梯（可累积）",
        summary: "上市12个月+离职6个月内禁减首发前；限售期满4年内每年≤上市时首发前总数25%，减持比例可累积使用。",
        statuteIds: ["sse_star_2_4"],
        faqIds: ["faq_27"],
        caseIds: []
      },
      {
        id: "star_ctrl_enhance",
        ruleId: "R-DIFF-STAR-CTRL",
        title: "科创板实控人增强披露与询价转让通道",
        summary: "减持首发前须披露控制权安排，减持计划须披露重大负面事项与风险；支持《第4号指引》询价转让/配售通道。",
        statuteIds: ["sse_star_2_4", "sse_star_4"],
        faqIds: [],
        caseIds: []
      }
    ],

    szseDiffs: [
      {
        id: "szse_passive_90d",
        ruleId: "R-DIFF-SZSE-PASSIVE",
        title: "深交所第 18 号第 24 条：被动稀释失格 90 日余威",
        summary: "深交所明确大股东因“减持股份或者被动稀释”不再具有大股东身份后90个自然日内竞价/大宗仍适用大股东规则；上交所第15号第20条未显式写“被动稀释”，实务需从严核查。",
        statuteIds: ["szse18_art24", "sse15_art19_20"],
        faqIds: ["faq_07", "faq_08"],
        caseIds: []
      },
      {
        id: "szse_custody_unit",
        ruleId: "R-DIFF-SZSE-CUSTODY",
        title: "深交所第 18 号第 26 条：多账户及托管单元额度分配",
        summary: "深交所明确按各账户及托管单元内“受限无限售条件股份”比例分配额度，单一托管单元仅持单一来源也可豁免混合扣减顺序。",
        statuteIds: ["szse18_art26", "sse15_art27"],
        faqIds: ["faq_17", "faq_18"],
        caseIds: []
      },
      {
        id: "szse_transition",
        ruleId: "R-DIFF-SZSE-TRANS",
        title: "深交所新旧衔接：离婚过户日与质押登记日划断",
        summary: "深交所发布通知明确离婚/分立/解散以过户日划断；质押/两融违约处置适用破发破净分红不达标以质押登记/成担保物日划断。",
        statuteIds: ["szse18_transition"],
        faqIds: ["faq_19"],
        caseIds: []
      },
      {
        id: "szse_term_art",
        ruleId: "R-DIFF-SZSE-TERM",
        title: "深交所 2024 版称谓与条文编号对照",
        summary: "深交所2024年5月版原条文仍保留“董监高”表述（实务须结合新《公司法》核对），且条号不同（如董高25%为第10条、预披露为第11条、协议转让为第15条）。",
        statuteIds: ["szse18_transition"],
        faqIds: [],
        caseIds: []
      }
    ]
  };

  return RULES_DATA;
});
