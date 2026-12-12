/* ==========================================================================
 * 典型实务咨询预设场景 (js/data/presets-data.js)
 * 严格遵循 6.1 节 AssessmentState Schema 与 8.3 节 UMD / globalThis 契约
 * ========================================================================== */
(function (root, factory) {
  var exported = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  root.PRESETS_DATA = exported;
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function () {
  "use strict";

  var PRESETS_DATA = [
    {
      id: "preset_ctrl_do_pb",
      name: "实控人兼董事长 + 破净 + 混合持股",
      desc: "对齐 T01：实控人兼董高，破净期拟竞价减持首发前股与竞价买入股，同时评估协议转让。",
      state: {
        board: "sse_main",
        showSzseDiff: true,
        identities: ["controlling_shareholder", "director_officer"],
        officerLifecycle: "active",
        formerWasController: false,
        lockups: [],
        shareSources: ["ipo_pre", "auction_bought"],
        redLinesTriggered: ["pb_below_1"],
        hasPreDisclosedPlan: false,
        plannedMethods: ["auction", "agreement"],
        specialScenario: "none",
        isPassiveDilution: false,
        preRatio: 18.5,
        postRatio: 17.8,
        totalShares: 100000000
      }
    },
    {
      id: "preset_maj_divorce_block",
      name: "一般大股东离婚分割 + 大宗减持 + 5%刻度",
      desc: "对齐 T06/T05：大股东因离婚分割股份并拟大宗减持，需过户前披露额度分配方案并紧盯5%刻度线。",
      state: {
        board: "sse_main",
        showSzseDiff: true,
        identities: ["major_shareholder", "split_major"],
        officerLifecycle: "none",
        formerWasController: false,
        lockups: [],
        shareSources: ["ipo_pre", "class_c"],
        redLinesTriggered: [],
        hasPreDisclosedPlan: false,
        plannedMethods: ["block_trade"],
        specialScenario: "none",
        isPassiveDilution: false,
        preRatio: 6.2,
        postRatio: 4.9,
        totalShares: 100000000
      }
    },
    {
      id: "preset_early_resign_do",
      name: "提前离职董高（满6月仍在原任期内）",
      desc: "对齐 T03/T14：非大股东董高提前离职已满6个月但仍在原定任期+6个月内，仅守25%上限。",
      state: {
        board: "sse_main",
        showSzseDiff: true,
        identities: ["director_officer"],
        officerLifecycle: "early_resign_after_6m",
        formerWasController: false,
        lockups: [],
        shareSources: ["auction_bought"],
        redLinesTriggered: [],
        hasPreDisclosedPlan: false,
        plannedMethods: ["auction"],
        specialScenario: "none",
        isPassiveDilution: false,
        preRatio: 0.8,
        postRatio: 0.6,
        totalShares: 100000000
      }
    },
    {
      id: "preset_spec_ipo_agree",
      name: "特定股东协议转让4.8%（不足5%）",
      desc: "单方全部转让首发前股份仍不足5%，常规办理受阻。请核查联合转让、同一实控人等情形，并另核价格下限。",
      state: {
        board: "sse_main",
        showSzseDiff: true,
        identities: ["specific_shareholder"],
        officerLifecycle: "none",
        formerWasController: false,
        lockups: [],
        shareSources: ["ipo_pre"],
        redLinesTriggered: [],
        hasPreDisclosedPlan: false,
        plannedMethods: ["agreement"],
        specialScenario: "none",
        isPassiveDilution: false,
        preRatio: 4.8,
        postRatio: 0.0,
        totalShares: 100000000
      }
    },
    {
      id: "preset_star_unprofitable_tech",
      name: "科创板未盈利核心技术人员减持",
      desc: "对齐 T09：开启科创板规则，未盈利企业核心技术人员（第2年离职）适用3完整年度禁减及4年25%累积。",
      state: {
        board: "sse_star",
        showSzseDiff: false,
        identities: ["tech_core"],
        officerLifecycle: "none",
        formerWasController: false,
        lockups: ["lock_star_unprofitable"],
        shareSources: ["ipo_pre"],
        redLinesTriggered: [],
        hasPreDisclosedPlan: false,
        plannedMethods: ["auction", "inquiry"],
        specialScenario: "none",
        isPassiveDilution: false,
        preRatio: 2.0,
        postRatio: 1.5,
        totalShares: 100000000
      }
    }
  ];

  return PRESETS_DATA;
});
