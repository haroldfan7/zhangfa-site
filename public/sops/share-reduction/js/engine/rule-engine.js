/* ==========================================================================
 * 多重身份叠加合规推理引擎 (js/engine/rule-engine.js)
 * 唯一法律逻辑真值依据：《规则逻辑真值表与边界规范.md》v1.3
 * 零 DOM 依赖、纯函数化，严格遵循 8.3 节 UMD / globalThis 双端封装契约
 * ========================================================================== */
(function (root, factory) {
  var exported = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  root.RuleEngine = exported;
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function (root) {
  "use strict";

  var Calculators = root.Calculators || (typeof require === "function" ? require("./calculators.js") : null);
  var RULES_DATA = root.RULES_DATA || (typeof require === "function" ? require("../data/rules-data.js") : null);

  function hasItem(arr, val) {
    return Array.isArray(arr) && arr.indexOf(val) !== -1;
  }

  function uniquePush(arr, val) {
    if (val && arr.indexOf(val) === -1) {
      arr.push(val);
    }
  }

  function mergeUnique(target, source) {
    if (!Array.isArray(source)) return;
    for (var i = 0; i < source.length; i += 1) {
      uniquePush(target, source[i]);
    }
  }

  function normalizeState(raw) {
    var s = raw || {};
    var rawIds = Array.isArray(s.identities) ? s.identities.slice() : [];
    var identities = [];
    for (var i = 0; i < rawIds.length; i += 1) {
      // 兼容旧版 split_party 参数，默认映射为 split_major
      uniquePush(identities, rawIds[i] === "split_party" ? "split_major" : rawIds[i]);
    }
    var hasDO = hasItem(identities, "director_officer") || hasItem(identities, "split_do");
    var officerLifecycle = s.officerLifecycle || "none";
    if (hasDO && (!officerLifecycle || officerLifecycle === "none")) {
      officerLifecycle = "active";
    }
    if (!hasDO) {
      officerLifecycle = "none";
    }
    return {
      board: s.board === "sse_star" ? "sse_star" : "sse_main",
      showSzseDiff: s.showSzseDiff !== false,
      identities: identities,
      officerLifecycle: officerLifecycle,
      formerWasController: Boolean(s.formerWasController),
      concertedWithController: s.concertedWithController !== undefined ? Boolean(s.concertedWithController) : true,
      lockups: Array.isArray(s.lockups) ? s.lockups.slice() : [],
      shareSources: Array.isArray(s.shareSources) ? s.shareSources.slice() : [],
      redLinesTriggered: Array.isArray(s.redLinesTriggered) ? s.redLinesTriggered.slice() : [],
      hasPreDisclosedPlan: Boolean(s.hasPreDisclosedPlan),
      plannedMethods: Array.isArray(s.plannedMethods) ? s.plannedMethods.slice() : [],
      specialScenario: s.specialScenario || "none",
      isPassiveDilution: Boolean(s.isPassiveDilution),
      preRatio: s.preRatio !== null && s.preRatio !== undefined && s.preRatio !== "" ? Number(s.preRatio) : null,
      postRatio: s.postRatio !== null && s.postRatio !== undefined && s.postRatio !== "" ? Number(s.postRatio) : null,
      totalShares: s.totalShares !== null && s.totalShares !== undefined && s.totalShares !== "" ? Number(s.totalShares) : null
    };
  }

  function findById(list, id) {
    if (!Array.isArray(list)) return null;
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function evaluate(rawState) {
    var state = normalizeState(rawState);
    var rules = RULES_DATA || {
      identities: [],
      lockups: [],
      shareSources: [],
      redLines: [],
      methods: [],
      specialScenarios: [],
      starRules: [],
      szseDiffs: []
    };

    var isController = hasItem(state.identities, "controlling_shareholder");
    var isConcerted = hasItem(state.identities, "concerted_party");
    var isMajor = isController || hasItem(state.identities, "major_shareholder") || isConcerted;
    var isDO = hasItem(state.identities, "director_officer");
    var isIpoCtrl = hasItem(state.identities, "ipo_controller");
    var isFormerConcerted6m = hasItem(state.identities, "former_concerted_6m");
    var isDropped90d = hasItem(state.identities, "dropped_below_5_90d");
    var isDroppedAgree6m = hasItem(state.identities, "dropped_by_agreement_6m");
    var isSplitMajor = hasItem(state.identities, "split_major");
    var isSplitDO = hasItem(state.identities, "split_do");
    var isVcFund = hasItem(state.identities, "vc_fund");
    var isTechCore = state.board === "sse_star" && hasItem(state.identities, "tech_core");

    var hasDOTrackRole = isDO || isSplitDO;
    var isOfficerActive = hasDOTrackRole && state.officerLifecycle === "active";
    var isOfficerResign6m = hasDOTrackRole && state.officerLifecycle === "resign_within_6m";
    var isOfficerEarlyAfter6m = hasDOTrackRole && state.officerLifecycle === "early_resign_after_6m";
    var isOfficerExpired = hasDOTrackRole && state.officerLifecycle === "expired";

    var hasIpoPre = hasItem(state.shareSources, "ipo_pre");
    var hasClassC = hasItem(state.shareSources, "class_c");
    var hasPublicOffer = hasItem(state.shareSources, "public_offer");
    var hasAuctionBought = hasItem(state.shareSources, "auction_bought");
    var hasNonSpecPoIncentive = hasItem(state.shareSources, "non_spec_po_incentive");

    // 判断是否为纯粹不适用《第15号指引》的非大股东定增/激励场景（T08）或已任期届满6月+离职6月的单纯前董高
    var hasActiveMajorTrack = isMajor || isFormerConcerted6m || isDropped90d || isDroppedAgree6m || isSplitMajor;
    // 特定股东系客观身份：非大股东持首发前股时自动推导激活（H3）
    var isAutoSpecific = !hasActiveMajorTrack && hasIpoPre;
    var isSpecific = hasItem(state.identities, "specific_shareholder") || isAutoSpecific;
    var hasActiveDOTrack = isOfficerActive || isOfficerResign6m || isOfficerEarlyAfter6m;
    var onlyNonSpecSource = state.shareSources.length > 0 && !hasIpoPre && !hasClassC && !hasPublicOffer && !hasAuctionBought && hasNonSpecPoIncentive;
    var isSpecificWithoutIpoPre = isSpecific && !hasIpoPre && !hasActiveMajorTrack && !hasActiveDOTrack && !isIpoCtrl && !isTechCore;
    var isGuide15Inapplicable =
      (!hasActiveMajorTrack && !hasActiveDOTrack && !isIpoCtrl && !isTechCore && (onlyNonSpecSource || isSpecificWithoutIpoPre)) ||
      (!hasActiveMajorTrack && isOfficerExpired && !isIpoCtrl && !isTechCore && !hasIpoPre);

    var relatedStatuteIds = [];
    var relatedFaqIds = [];
    var relatedCaseIds = [];
    var triggeredRuleIds = [];

    function collectRefs(ruleObj) {
      if (!ruleObj) return;
      uniquePush(triggeredRuleIds, ruleObj.ruleId);
      mergeUnique(relatedStatuteIds, ruleObj.statuteIds);
      mergeUnique(relatedFaqIds, ruleObj.faqIds);
      mergeUnique(relatedCaseIds, ruleObj.caseIds);
    }

    for (var ii = 0; ii < state.identities.length; ii += 1) {
      collectRefs(findById(rules.identities, state.identities[ii]));
    }
    if (isAutoSpecific && !hasItem(state.identities, "specific_shareholder")) {
      collectRefs(findById(rules.identities, "specific_shareholder"));
    }
    if (isController) {
      uniquePush(triggeredRuleIds, "R-ID-MAJ");
    }
    for (var si = 0; si < state.shareSources.length; si += 1) {
      collectRefs(findById(rules.shareSources, state.shareSources[si]));
    }

    // 限售期排查（按 appliesToSources 映射受限股份来源）
    var triggeredLockups = [];
    var hasAllSharesLockup = false;
    var hasRestrictedSourceLockup = false;
    var lockedSourcesMap = {};
    for (var li = 0; li < state.lockups.length; li += 1) {
      var lk = findById(rules.lockups, state.lockups[li]);
      if (!lk) continue;
      if (lk.id === "lock_star_unprofitable" && state.board !== "sse_star") continue;
      triggeredLockups.push(lk);
      collectRefs(lk);
      if (lk.scope === "all_shares" || lk.scope === "custom" || lk.appliesToSources === "all") {
        hasAllSharesLockup = true;
      } else {
        hasRestrictedSourceLockup = true;
        var mappedSources = Array.isArray(lk.appliesToSources) ? lk.appliesToSources : [];
        for (var lsi = 0; lsi < mappedSources.length; lsi += 1) {
          lockedSourcesMap[mappedSources[lsi]] = true;
        }
      }
    }

    var unlockedSources = [];
    var lockedSources = [];
    for (var sci = 0; sci < state.shareSources.length; sci += 1) {
      var srcId = state.shareSources[sci];
      if (lockedSourcesMap[srcId]) {
        lockedSources.push(srcId);
      } else {
        unlockedSources.push(srcId);
      }
    }

    // 红线排查
    var effectiveRedLineIds = state.redLinesTriggered.slice();
    if (isOfficerResign6m) {
      uniquePush(effectiveRedLineIds, "do_resign_6m");
    }

    var triggeredRedLines = [];
    var hardBlocks = [];
    var secondaryConditionalBlocks = [];
    var inquiryConditionalBlocks = [];
    var redWarnings = [];
    var shortSwingReview = "";
    var spcMeta = findById(rules.specialScenarios, state.specialScenario);

    // 特殊处置先确定实际渠道，身份、额度与披露使用同一组渠道。
    var allChannels = ["auction", "block_trade", "agreement"];
    if (state.board === "sse_star") {
      allChannels.push("inquiry");
    }
    var targetMethods = state.plannedMethods.length > 0 ? state.plannedMethods : allChannels;
    var channelResults = {};
    var specialTransfer = state.specialScenario === "judicial_transfer" || state.specialScenario === "gift";
    if (specialTransfer) targetMethods = ["agreement"];
    if (state.specialScenario === "etf") targetMethods = ["auction"];
    if (state.specialScenario === "judicial_auction") {
      targetMethods = targetMethods.filter(function (m) { return m === "auction" || m === "block_trade"; });
      if (!targetMethods.length) targetMethods = ["auction", "block_trade"];
    }
    var hasMarketPlannedMethod = hasItem(targetMethods, "auction") || hasItem(targetMethods, "block_trade");
    var concertedAppliesToController = isController || state.concertedWithController;

    for (var ri = 0; ri < effectiveRedLineIds.length; ri += 1) {
      var rl = findById(rules.redLines, effectiveRedLineIds[ri]);
      if (!rl) continue;

      // 判断该红线对当前主体身份组合是否生效
      var applies = false;
      var ats = rl.appliesToIdentities || [];
      if (hasItem(ats, "all")) {
        applies = true;
      } else {
        if (hasItem(ats, "controlling_shareholder") && isController) applies = true;
        if (hasItem(ats, "major_shareholder") && isMajor) applies = true;
        if (hasItem(ats, "concerted_party") && isConcerted) {
          if (!rl.requiresControllerForDerived || concertedAppliesToController) {
            applies = true;
          }
        }
        if (hasItem(ats, "split_major") && isSplitMajor &&
            (!rl.requiresControllerForDerived || state.formerWasController || isController)) applies = true;
        if (hasItem(ats, "ipo_controller") && isIpoCtrl) applies = true;
        if (hasItem(ats, "dropped_below_5_90d") && isDropped90d && hasMarketPlannedMethod) {
          applies = true;
        }
        if (hasItem(ats, "former_concerted_6m") && isFormerConcerted6m) {
          if (!rl.requiresControllerForDerived || state.formerWasController) {
            applies = true;
          }
        }
        if (hasItem(ats, "dropped_by_agreement_6m") && isDroppedAgree6m && state.formerWasController) {
          // 协议转让失格6个月余威，原实控人仅续守第7条（破净/分红），不续守第6条
          if (rl.id === "pb_below_1" || rl.id === "dividend_fail") {
            applies = true;
          }
        }
        if ((hasItem(ats, "director_officer") && isDO) || (hasItem(ats, "split_do") && isSplitDO)) {
          if (rl.officerActiveOnly) {
            if (isOfficerActive) applies = true;
          } else if (rl.id === "do_resign_6m") {
            if (isOfficerResign6m || isOfficerActive) applies = true;
          } else if (rl.id === "do_list_1y") {
            if (isOfficerActive || isOfficerResign6m) applies = true;
          } else {
            // 董高其他红线（立案/罚没/退市）在任期适用；提前离职满6个月（T14）及届满解除
            if (isOfficerActive) applies = true;
          }
        }
      }

      if (!applies) continue;

      // 校验是否被 hasPreDisclosedPlan 豁免（第7/8条）
      var exemptedByPrePlan = Boolean(rl.exemptIfPreDisclosed && state.hasPreDisclosedPlan);
      var reviewShortSwing = rl.id === "short_swing" && hasItem(rl.exemptSpecialScenarios, state.specialScenario);
      if (reviewShortSwing) {
        shortSwingReview = rl.reviewNote + spcMeta.name + "适用" + spcMeta.shortSwingCheck;
      }
      var entry = {
        id: rl.id,
        ruleId: rl.ruleId,
        title: rl.title,
        severity: reviewShortSwing ? "warning" : rl.severity,
        exemptedBySpecialScenario: reviewShortSwing,
        blockedMethods: reviewShortSwing ? [] : (rl.blockedMethods || []).filter(function (method) {
          return (method !== "inquiry" || state.board === "sse_star") &&
            !(exemptedByPrePlan && hasItem(rl.exemptPrePlanMethods, method));
        }),
        annotation: reviewShortSwing ? "（依2026年短线交易规定第6条核查豁免，须确认无利用信息优势谋取非法利益）" :
          exemptedByPrePlan ? "（仅竞价/大宗已预披露除外，不豁免科创板询价）" : "",
        exemptSources: (rl.exemptSources || []).slice(),
        exemptedByPrePlan: exemptedByPrePlan,
        exceptionText: rl.exceptionText,
        summary: reviewShortSwing ? spcMeta.shortSwingCheck : rl.summary
      };
      triggeredRedLines.push(entry);
      collectRefs(rl);

      if (rl.severity === "conditional_block" && hasItem(entry.blockedMethods, "inquiry")) inquiryConditionalBlocks.push(entry);
      if (entry.severity === "hard_block") {
        hardBlocks.push(entry);
      } else if (entry.severity === "conditional_block" &&
                 (hasItem(entry.blockedMethods, "auction") || hasItem(entry.blockedMethods, "block_trade"))) {
        secondaryConditionalBlocks.push(entry);
      } else {
        redWarnings.push(entry);
      }
    }

    // 检查是否存在可走的非受限股份（集中竞价买入股 / 非大股东非受限股）vs 受限/公开发行股
    var onlyAuctionBought = state.shareSources.length > 0 && hasAuctionBought && !hasIpoPre && !hasClassC && !hasPublicOffer;
    var unlockedBlockedByCond = secondaryConditionalBlocks.length > 0 &&
      (state.shareSources.length === 0 || hasItem(unlockedSources, "ipo_pre") || hasItem(unlockedSources, "class_c") || hasItem(unlockedSources, "public_offer"));
    var unlockedHasEscapeSource = hasItem(unlockedSources, "auction_bought") || hasItem(unlockedSources, "non_spec_po_incentive");

    // 计算各减持渠道结论
    var transferRatio = !state.isPassiveDilution && state.preRatio !== null && state.postRatio !== null &&
      state.preRatio > state.postRatio ? state.preRatio - state.postRatio : null;
    var agreementBelowMin = false;
    var agreementCheck = "";
    if (!specialTransfer && hasItem(targetMethods, "agreement")) uniquePush(triggeredRuleIds, "R-AGREE-GUIDE");

    for (var ci = 0; ci < allChannels.length; ci += 1) {
      var ch = allChannels[ci];
      var mMeta = findById(rules.methods, ch);
      if (hasItem(targetMethods, ch)) {
        collectRefs(mMeta);
      }
      var chStatus = "open";
      var reasons = [];

      if (hardBlocks.length > 0 || hasAllSharesLockup) {
        chStatus = "blocked";
        for (var hb = 0; hb < hardBlocks.length; hb += 1) {
          reasons.push("[" + hardBlocks[hb].ruleId + "] " + hardBlocks[hb].title);
        }
        if (hasAllSharesLockup) {
          reasons.push("命中全量股份限售期（收购18个月/破产重整实控方36个月/公开承诺）");
        }
      } else if (state.shareSources.length === 0 && hasRestrictedSourceLockup) {
        chStatus = "blocked";
        reasons.push("未指定具体股份来源且存在法定限售期，按从严原则全渠道阻断。");
      } else if (ch === "inquiry") {
        if (state.shareSources.length > 0 && !hasIpoPre) {
          chStatus = "blocked";
          reasons.push("科创板询价转让/配售仅适用于首发前股份（《科创板4号指引》）。");
        } else if (lockedSourcesMap.ipo_pre) {
          chStatus = "blocked";
          reasons.push("首发前股份尚在法定限售期（含科创板未盈利3完整年度），不可通过询价转让减持。");
        } else if (inquiryConditionalBlocks.length > 0) {
          chStatus = "blocked";
          for (var cbi = 0; cbi < inquiryConditionalBlocks.length; cbi += 1) {
            reasons.push("[" + inquiryConditionalBlocks[cbi].ruleId + "] " + inquiryConditionalBlocks[cbi].title + "阻断询价转让（《科创板4号指引》第5条，竞价/大宗预披露不豁免科创板询价）。");
          }
        }
      } else if (state.shareSources.length > 0 && unlockedSources.length === 0) {
        chStatus = "blocked";
        reasons.push("所持全部股份来源均处于对应法定限售期内，暂不可转让。");
      } else if (secondaryConditionalBlocks.length > 0 && (ch === "auction" || ch === "block_trade")) {
        if (onlyAuctionBought) {
          chStatus = "open";
          reasons.push("集中竞价买入股份依法豁免破发/破净/分红不达标限制（《第15号》第2条）。");
        } else if (unlockedBlockedByCond && unlockedHasEscapeSource) {
          chStatus = "partial";
          reasons.push("首发前/C类/公开发行取得股份被破发/破净/分红不达标阻断；仅未限售的集中竞价买入股份可依法卖出。");
        } else if (unlockedBlockedByCond) {
          chStatus = "blocked";
          for (var cb = 0; cb < secondaryConditionalBlocks.length; cb += 1) {
            reasons.push("[" + secondaryConditionalBlocks[cb].ruleId + "] " + secondaryConditionalBlocks[cb].title + "阻断二级市场竞价/大宗通道");
          }
        } else if (lockedSources.length > 0) {
          chStatus = "partial";
          reasons.push("受限股份尚在限售期；未限售且豁免破发/破净的集中竞价买入股份仍可减持。");
        }
      } else if (lockedSources.length > 0) {
        chStatus = "partial";
        reasons.push("部分股份处于对应限售期，仅未限售来源股份（如公开发行取得/竞价买入）可依法减持。");
      }

      if (shortSwingReview && chStatus !== "blocked") {
        if (!hasItem(targetMethods, ch)) {
          chStatus = "blocked";
          reasons.push("常规买卖仍受短线交易限制，本次特殊处置例外不延伸至其他渠道。");
        } else {
          reasons.push("短线交易例外待核查，仅限本次特殊处置。");
        }
      }
      if (ch === "agreement" && chStatus !== "blocked") {
        if (specialTransfer) {
          reasons.push("司法扣划/赠与按非交易过户处理，豁免单个受让方5%及价格下限。");
        } else {
          agreementBelowMin = transferRatio !== null && transferRatio < mMeta.minSingleTransfereeRatio * 100 - 1e-9;
          if (agreementBelowMin) {
            chStatus = "blocked";
            agreementCheck = "拟协议转让 " + Number(transferRatio.toFixed(9)) + "%，未达到《上交所协议转让办理指引》第5、6条常规单个受让方≥5%门槛。实际控制关系、同一实控人或多方联合向单一受让方合计转让≥5%等情形须另核，分别确认比例与价格例外。";
          } else if (transferRatio === null) {
            agreementCheck = "拟转让比例待核查，请补录减持前后比例，确认单个受让方≥5%及价格下限或适用例外。";
          } else {
            agreementCheck = "拟转让总比例已达5%，仍须逐一核实单个受让方受让比例及价格下限。";
          }
          reasons.push(agreementCheck);
        }
        if (hasItem(state.lockups, "lock_recv_6m")) {
          reasons.push("注意：大宗/协议受让未满6个月的受限股不得再通过协议转让减持。");
        }
      }

      channelResults[ch] = {
        method: ch,
        name: mMeta ? mMeta.name : ch,
        status: chStatus,
        selected: hasItem(targetMethods, ch),
        reasons: reasons
      };
    }

    // 额度计算与最严交集
    var needsQuota90d =
      (hasActiveMajorTrack && (hasIpoPre || hasClassC || state.shareSources.length === 0)) ||
      (isSpecific && hasIpoPre);
    var needsOfficer25 = (isOfficerActive || isOfficerEarlyAfter6m) &&
      state.specialScenario !== "judicial_auction" &&
      state.specialScenario !== "judicial_transfer";
    var needsTechCore25 = isTechCore && hasIpoPre;

    var auctionCapText = "不适用90日1%限制";
    var blockCapText = "不适用90日2%限制";
    if (needsQuota90d) {
      if (isVcFund && hasIpoPre) {
        auctionCapText = "创投基金反向挂钩：按投资期限适用 90日/60日/30日内≤1% 或 满60月不限";
        blockCapText = "创投基金反向挂钩：按投资期限适用 90日/60日/30日内≤2% 或 满60月不限";
      } else {
        auctionCapText = "任意连续90日 ≤ 公司总股本 1%（含ETF认申购占用）";
        blockCapText = "任意连续90日 ≤ 公司总股本 2%";
      }
    }

    var officerAnnualCapText = needsOfficer25
      ? "当年累计 ≤ 个人持股总数 25%（年初及新增后总基数 ≤1000股可一次全转）"
      : "不适用董高年度25%限制";

    var hasEffectiveClassC = hasClassC && (isMajor || isFormerConcerted6m || isSplitMajor);
    var combinedParts = [];
    if (needsOfficer25) combinedParts.push("董高年度25%剩余额度");
    if (needsQuota90d) combinedParts.push("任意连续90日 1%竞价 / 2%大宗");
    if (needsTechCore25) combinedParts.push("科创板核心技术人员4年内每年≤上市时首发前总数25%(可累积)");
    var isStarUnpCtrl = state.board === "sse_star" && isController && hasItem(state.lockups, "lock_star_unprofitable");
    if (isStarUnpCtrl) combinedParts.push("科创板未盈利实控人第4-5年每年≤总股本2%");

    var combinedExpression = "无减持比例上限（守通用底线与承诺）";
    if (isGuide15Inapplicable) {
      combinedExpression = "不适用《第15号指引》（守限售期与内幕交易底线）";
    } else if (combinedParts.length > 1) {
      combinedExpression = "min(" + combinedParts.join(", ") + ")";
    } else if (needsOfficer25) {
      combinedExpression = "董高年度 ≤25%（大股东竞价买入/公开发行股豁免1%/2%，但绝不豁免25%）";
    } else if (needsQuota90d) {
      combinedExpression = "任意连续90日 竞价 ≤1% / 大宗 ≤2%（协议转让不占该额度）";
    } else if (needsTechCore25) {
      combinedExpression = "科创板核心技术人员限售期满4年内每年 ≤ 上市时首发前总数25%（可累积）";
    }

    var appliesAgree14_1 = !isGuide15Inapplicable && (hasActiveMajorTrack || isSpecific);
    var agreementPriceFloor = state.board === "sse_star" ? "科创板通常为前收盘价80%" : "主板含ST通常为前收盘价90%";
    var agreementMinSingleText = specialTransfer ? "豁免单个受让方≥5%及价格下限（司法扣划/赠与）" :
      (appliesAgree14_1 ? "适用《第15号》第14条第1款，另核" : "不适用《第15号》第14条第1款，仍须遵守") +
      "《上交所协议转让办理指引》第5、6条。常规单个受让方≥5%，价格不低于协议签署日（非交易日顺延至次一交易日）大宗交易下限（" +
      agreementPriceFloor + "）。同一实控人等比例例外与价格例外分别核查。";

    var quotas = {
      needsQuota90d: needsQuota90d,
      needsOfficer25: needsOfficer25,
      needsTechCore25: needsTechCore25,
      auctionCap: auctionCapText,
      blockCap: blockCapText,
      officerAnnualCap: officerAnnualCapText,
      combinedExpression: combinedExpression,
      agreementMinSingle: agreementMinSingleText
    };

    // 信息披露与合规义务聚合
    var majorSourceRequiresPre = hasIpoPre || hasEffectiveClassC || state.shareSources.length === 0;
    var majorPreTrack = hasActiveMajorTrack && majorSourceRequiresPre;
    var officerPreTrack = isOfficerActive; // 在任董高(含董高离婚分割方)即使全部卖竞价买入股也不豁免15交易日预披露！

    var requiresPreDisclosure15TD =
      !isGuide15Inapplicable &&
      state.specialScenario !== "judicial_auction" &&
      hasMarketPlannedMethod &&
      (majorPreTrack || officerPreTrack);

    var courtForce2TDNotice = state.specialScenario === "judicial_auction" &&
      (hasActiveMajorTrack || isOfficerActive) && hasMarketPlannedMethod;

    // 协议转让受让方6个月锁定 & 出让方6个月失格余威（大股东仅卖竞价买入/公开发行股时豁免第14条第2、3款 -> T13；非大股东C类不再是C类 -> Q6）
    var hasRestrictedTransferSource = hasIpoPre || hasEffectiveClassC || state.shareSources.length === 0;
    var specialTransferTriggersLock6m = hasIpoPre || hasEffectiveClassC || isDroppedAgree6m || isFormerConcerted6m || state.shareSources.length === 0;
    var transfereeLock6m =
      !isGuide15Inapplicable &&
      ((hasItem(targetMethods, "block_trade") && (hasActiveMajorTrack || isSpecific) && hasRestrictedTransferSource) ||
       (hasItem(targetMethods, "agreement") && (hasActiveMajorTrack || isSpecific) && hasRestrictedTransferSource) ||
       (hasItem(targetMethods, "inquiry") && state.board === "sse_star") ||
       ((state.specialScenario === "judicial_transfer" || state.specialScenario === "gift") && specialTransferTriggersLock6m));

    var agreementExit6mTail =
      !isGuide15Inapplicable &&
      hasItem(targetMethods, "agreement") &&
      (isMajor || isSplitMajor) &&
      hasRestrictedTransferSource;

    // 刻度说检查（直接复用 Calculators.checkTickRule）
    var tickMethod = hasItem(targetMethods, "agreement") && !hasItem(targetMethods, "auction") && !hasItem(targetMethods, "block_trade")
      ? "agreement"
      : (hasItem(targetMethods, "block_trade") && !hasItem(targetMethods, "auction") ? "block_trade" : "auction");

    var tickResult = null;
    if (state.preRatio !== null && state.postRatio !== null && Calculators && typeof Calculators.checkTickRule === "function") {
      tickResult = Calculators.checkTickRule({
        preRatio: state.preRatio,
        postRatio: state.postRatio,
        method: tickMethod,
        isPassiveDilution: state.isPassiveDilution,
        totalShares: state.totalShares || 0
      });
      if (tickResult.crossed5Marks.length > 0 || tickResult.crossed1Marks.length > 0 || state.isPassiveDilution) {
        uniquePush(triggeredRuleIds, "R-TICK-CHECK");
        uniquePush(relatedStatuteIds, "csrc_op19_art1_6");
        uniquePush(relatedStatuteIds, "sse8_art28");
        uniquePush(relatedStatuteIds, "sec_art63");
        uniquePush(relatedFaqIds, "faq_33");
        uniquePush(relatedFaqIds, "faq_08");
      }
    }

    var obligations = {
      notifyBoardSecretary: isOfficerActive,
      requiresPreDisclosure15TD: requiresPreDisclosure15TD,
      courtForce2TDNotice: courtForce2TDNotice,
      resultDisclosure2TD: requiresPreDisclosure15TD,
      officerChange2TD: isOfficerActive,
      transfereeLock6m: transfereeLock6m,
      agreementExit6mTail: agreementExit6mTail,
      divorceQuotaAllocation: isSplitMajor || isSplitDO,
      exemptFromGuide15: isGuide15Inapplicable
    };

    var timelineSteps = [];
    if (spcMeta && state.specialScenario === "exchangeable_bond") {
      timelineSteps.push({ phase: "事前", ruleId: spcMeta.ruleId, text: spcMeta.summary });
    }
    if (obligations.notifyBoardSecretary) {
      timelineSteps.push({ phase: "事前", ruleId: "R-DISC-SECRETARY", text: "董事、高管买卖前须书面通知董事会秘书核查重大事项与合规性（《第8号》第4条）。" });
    }
    if (isSplitMajor) {
      timelineSteps.push({ phase: "事前", ruleId: "R-ID-SPLIT-MAJ", text: "大股东离婚/终止/分立过户前须商定并披露减持额度分配方案（未商定按持股比例）；过户后各方持续共同遵守。" + (state.formerWasController || isController ? "原实控方还须共同遵守第6、7条并核查资金占用与违规担保。" : "") });
    }
    if (isSplitDO) {
      timelineSteps.push({ phase: "事前", ruleId: "R-ID-SPLIT-DO", text: "董高离婚分割股份应及时披露情况；过出方、过入方在原定任期及届满后6个月内各自每年≤25%并持续共同遵守董高减持规定。" });
    }
    if (obligations.requiresPreDisclosure15TD) {
      timelineSteps.push({ phase: "事前", ruleId: "R-DISC-PRE", text: "首次卖出前 15 个交易日报告并披露减持计划（不含公告当日，最早 T+16 交易日卖出，每次区间 ≤3 个自然月）。" });
    } else if (obligations.courtForce2TDNotice) {
      timelineSteps.push({ phase: "事前", ruleId: "R-SPC-JUD-MKT", text: "法院通过竞价/大宗强执：豁免 15 交易日预披露，收到相关执行通知后 2 个交易日内披露。" });
    } else if (!isGuide15Inapplicable && isSpecific && hasItem(targetMethods, "auction") && !isMajor && !isOfficerActive) {
      timelineSteps.push({ phase: "事前", ruleId: "R-SRC-SPEC-IPO", text: "单纯特定股东减持首发前股份法定无需提前 15 个交易日预披露（提示核查 IPO 是否作过自愿预披露承诺）。" });
    } else if (!specialTransfer && !isGuide15Inapplicable && hasItem(targetMethods, "agreement") && !hasItem(targetMethods, "auction") && !hasItem(targetMethods, "block_trade")) {
      timelineSteps.push({ phase: "事前", ruleId: "R-CH-AGREE", text: "仅通过协议转让减持不适用第10条 15 个交易日预披露，按协议转让业务指引及权益变动规则履行披露。" });
    }

    if (tickResult && (tickResult.crossed5Marks.length > 0 || tickResult.crossed1Marks.length > 0)) {
      timelineSteps.push({
        phase: "事中",
        ruleId: !tickResult.crossed5Marks.length ? "R-TICK-1-MULT" : (tickResult.crossed5Marks[0] === 5 ? "R-TICK-5-FIRST" : "R-TICK-5-MULT"),
        text: tickResult.reportType + "；" + tickResult.haltPeriodText
      });
    }
    if (obligations.requiresPreDisclosure15TD) {
      timelineSteps.push({ phase: "事中", ruleId: "R-DISC-PROG", text: "减持区间内发生高送转、并购重组等重大事项的，同步披露减持进展并说明关联性。" });
      timelineSteps.push({ phase: "事后", ruleId: "R-DISC-RESULT", text: "减持计划实施完毕或减持时间区间届满后 2 个交易日内向交易所报告并公告结果。" });
    }
    if (obligations.officerChange2TD) {
      timelineSteps.push({ phase: "事后", ruleId: "R-DISC-DO-2D", text: "在任董事、高管所持本公司股份发生变动后 2 个交易日内通过公司在上交所网站披露。" });
    }
    if (obligations.transfereeLock6m) {
      timelineSteps.push({ phase: "事后", ruleId: "R-LOCK-RECV6M", text: isSplitMajor && !specialTransfer && (hasItem(targetMethods, "block_trade") || hasItem(targetMethods, "agreement"))
        ? "分割后，后续大宗交易/协议转让的受让方在受让后 6 个月内不得减持所受让的受限股份。该锁定不适用于分割过户本身。"
        : "大宗/协议/司法扣划/赠与/科创板询价的适用受让方受让后 6 个月内不得减持所受让股份。" });
    }
    if (obligations.agreementExit6mTail) {
      timelineSteps.push({ phase: "事后", ruleId: "R-ID-AGREE-6M", text: "若因协议转让导致不再具有大股东身份，失格后 6 个月内须继续遵守第10–13条（原实控人还须续守第7条破净/分红限制）。" });
    }

    // 板块差异与特殊场景 refs
    collectRefs(spcMeta);

    var starAlerts = [];
    if (state.board === "sse_star") {
      for (var sti = 0; sti < (rules.starRules || []).length; sti += 1) {
        var sr = rules.starRules[sti];
        if (sr.id === "star_unprofitable" && (hasItem(state.lockups, "lock_star_unprofitable") || isController || isDO || isTechCore)) {
          starAlerts.push(sr);
          collectRefs(sr);
        } else if (sr.id === "star_tech_core" && isTechCore) {
          starAlerts.push(sr);
          collectRefs(sr);
        } else if (sr.id === "star_ctrl_enhance" && (isController || hasItem(targetMethods, "inquiry"))) {
          starAlerts.push(sr);
          collectRefs(sr);
        }
      }
    }

    var szseDiffs = [];
    if (state.showSzseDiff) {
      for (var szi = 0; szi < (rules.szseDiffs || []).length; szi += 1) {
        var sd = rules.szseDiffs[szi];
        if (sd.id === "szse_passive_90d" && (state.isPassiveDilution || isDropped90d || isMajor)) {
          szseDiffs.push(sd);
          collectRefs(sd);
        } else if (sd.id === "szse_custody_unit" && (isMajor || isSpecific)) {
          szseDiffs.push(sd);
          collectRefs(sd);
        } else if (sd.id === "szse_transition" && (isSplitMajor || isSplitDO || state.specialScenario === "judicial_auction" || secondaryConditionalBlocks.length > 0)) {
          szseDiffs.push(sd);
          collectRefs(sd);
        } else if (sd.id === "szse_term_art" && isDO) {
          szseDiffs.push(sd);
          collectRefs(sd);
        }
      }
    }

    // 实务核查提示（R-PRACTICE-NOTE）
    var practiceNotes = [];
    if (shortSwingReview) practiceNotes.push(shortSwingReview);
    var selectedAgreementCheck = channelResults.agreement.selected ? agreementCheck : "";
    if (selectedAgreementCheck) practiceNotes.push("【协议转让办理核验】" + agreementCheck);
    if (isDO || isSplitDO) {
      practiceNotes.push("【监事会过渡期核查】2025年证监会/上交所指引已删除“监事”，若目标公司尚未修改章程仍设监事会或涉原监事离任未满6个月，仍须依新《公司法》第160条核查上市1年、离职半年及25%限制。");
    }
    if (isOfficerEarlyAfter6m || isOfficerExpired) {
      practiceNotes.push("【公开承诺优先原则】原董高身份本身的窗口期与预披露要求已解除。" +
        (requiresPreDisclosure15TD ? "大股东身份仍须提前 15 个交易日预披露。" : "") +
        "仍须核查IPO、定增等未届满的锁定期与预披露承诺。");
    }
    if (hardBlocks.some(function (line) { return line.id === "self_fine_unpaid" || line.id === "fund_guarantee"; })) {
      practiceNotes.push("【专项资金闭环例外】涉罚没款未缴清或资金占用/违规担保，如拟适用“减持资金专项用于缴纳罚没款/清偿解除”例外，须与监管沟通并落实专项资金闭环监管。");
    }
    if (state.hasPreDisclosedPlan && triggeredRedLines.some(function (r) { return r.exemptedByPrePlan; })) {
      practiceNotes.push("【预披露时点核验·第10条】存在破发/破净/分红不达标等不得减持情形时不得新披露减持计划；仅在相关情形发生前已依法按第10条合规预披露计划的，仅豁免对应竞价/大宗计划，不豁免科创板询价转让。");
    }
    if (isController && !isIpoCtrl && hasItem(state.redLinesTriggered, "ipo_underwater")) {
      practiceNotes.push("【破发主体核验】您勾选了“破发”但未勾选“IPO时控股股东/实控人及一致行动人”。如该主体确为IPO时实控方，请同步勾选以触发《第15号》第8条永久破发约束。");
    }
    if (isAutoSpecific && !hasItem(state.identities, "specific_shareholder")) {
      practiceNotes.push("【特定股东自动激活】当前主体非大股东但持有首发前股份，已依法自动激活《第15号》特定股东轨（90日竞价1%/大宗2%及协议转让受让锁6个月）。");
    }
    if (isConcerted && !isController && state.concertedWithController) {
      practiceNotes.push("【实控人一致行动人核查】当前按“控股股东/实际控制人的一致行动人”从严激活第6、7条及资金占用红线；若仅关联一般大股东，请在左侧取消勾选子项。");
    }
    if (!specialTransfer && hasItem(targetMethods, "agreement") && onlyAuctionBought && isMajor) {
      practiceNotes.push("【竞价买入股协议转让边界·T13】大股东协议转让全部为集中竞价买入股时，仍须遵守第14条第1款（单个受让方≥5%、价格下限比照大宗），但豁免第14条第2、3款（受让方不锁6个月、出让方失格不触发6个月余威）。");
    }

    // 综合结论判定
    var plannedStatusList = [];
    for (var pi = 0; pi < targetMethods.length; pi += 1) {
      if (channelResults[targetMethods[pi]]) {
        plannedStatusList.push(channelResults[targetMethods[pi]].status);
      }
    }
    var allBlocked = plannedStatusList.length > 0 && plannedStatusList.every(function (st) { return st === "blocked"; });
    var anyBlockedOrPartial = plannedStatusList.some(function (st) { return st === "blocked" || st === "partial"; });

    var verdictLevel = "pass";
    var verdictTitle = "合规路径可行（履行法定额度与信披义务）";
    var verdictSummary = "当前未命中绝对禁售红线，可按最严交集额度及对应事前/事中/事后信息披露流程推进减持。";

    if (hardBlocks.length > 0 || hasAllSharesLockup || allBlocked) {
      verdictLevel = "blocked";
      verdictTitle = hardBlocks.length > 0
        ? ("绝对禁止减持：命中 " + hardBlocks.length + " 项法定红线")
        : "拟选减持渠道受阻（法定限售或红线阻断）";
      verdictSummary = hardBlocks.length > 0
        ? ("触发 [" + hardBlocks.map(function (x) { return x.ruleId; }).join(", ") + "]，在相关情形消除前全渠道禁止减持（依法定专项资金闭环例外并经监管确认除外）。")
        : "当前所持拟减持股份处于法定/承诺限售期或被破发/破净/分红红线阻断，所选渠道暂不可实施。";
    } else if (isGuide15Inapplicable) {
      verdictLevel = "exempt";
      verdictTitle = "不受《上交所第15号减持指引》规制（守通用底线）";
      verdictSummary = isOfficerExpired
        ? "原董事、高管已实际离任满6个月且原定任期届满已满6个月，且非大股东/IPO实控方/不减持首发前股，解除第15号指引专项限制（仅核查公开承诺及内幕交易底线）。"
        : "持股 <5% 非大股东且非在任/余威期董高，减持定增/股权激励/员工持股定增等非首发前股份，不适用《第15号指引》（仅守限售期、内幕交易及公开承诺）。";
    } else if (anyBlockedOrPartial || secondaryConditionalBlocks.length > 0 || (tickResult && tickResult.mustSplitOrder)) {
      verdictLevel = "conditional";
      verdictTitle = "附条件分化通行：部分通道受阻或须拆单/分源执行";
      verdictSummary = secondaryConditionalBlocks.length > 0
        ? ("命中 [" + secondaryConditionalBlocks.map(function (x) { return x.ruleId; }).join(", ") + "]，二级市场竞价/大宗受限（仅竞价买入股可豁免），协议转让须另核办理条件。")
        : "请按渠道核对阻断原因与限售范围，分别执行可用路径的额度和披露要求。";
    } else if (isOfficerEarlyAfter6m && needsOfficer25 && !hasActiveMajorTrack && !isSpecific && !isIpoCtrl && !isTechCore) {
      verdictLevel = "conditional";
      verdictTitle = "提前离职余威期：仅保留年度 25% 比例限制";
      verdictSummary = "已离职满6个月且仍在原定任期届满后6个月内，仅须遵守每年不超过所持股份25%的限制；窗口期、短线交易、15日预披露及2日变动申报均不强制适用（仍须核查公开承诺）。";
    }

    if (selectedAgreementCheck && (agreementBelowMin || (transferRatio === null && targetMethods.length === 1))) {
      if (allBlocked && agreementBelowMin) {
        verdictTitle = targetMethods.length === 1 ? "协议转让未达常规5%门槛" : "所选渠道均受阻，协议转让不足5%";
        verdictSummary = agreementCheck;
      } else if (!allBlocked) {
        verdictLevel = "conditional";
        verdictTitle = agreementBelowMin ? "协议转让不足5%，其他渠道分别核验" : "协议转让办理条件待核查";
        verdictSummary = agreementCheck;
      }
    }
    if (selectedAgreementCheck && transferRatio === null && targetMethods.length > 1) {
      verdictSummary += "协议转让比例与底价尚待核查。";
    }
    if (channelResults.inquiry && channelResults.inquiry.selected && inquiryConditionalBlocks.length) {
      verdictSummary += "科创板询价转让受阻，竞价/大宗预披露不豁免询价禁令。";
    }

    if (tickResult && tickResult.mustHalt) {
      if (verdictLevel === "pass" || verdictLevel === "exempt") {
        verdictLevel = "conditional";
        verdictTitle = "触及权益变动刻度，须报告并暂停买卖";
        verdictSummary = tickResult.haltPeriodText;
      } else {
        verdictSummary += tickResult.mustSplitOrder ? "二级市场须先拆单并暂停买卖。" : "同时须报告并暂停买卖。";
      }
    }

    if (isOfficerEarlyAfter6m && (hasActiveMajorTrack || isSpecific || isIpoCtrl || isTechCore)) {
      if (verdictLevel === "pass") {
        verdictLevel = "conditional";
        verdictTitle = "提前离职后仍有其他身份，须并行核查";
        verdictSummary = "";
      }
      verdictSummary += "原董高身份的窗口期、短线交易和2个交易日变动申报要求已解除。" +
        (needsOfficer25 ? "原定任期及届满后6个月内仍守年度25%上限。" : "本次司法强执豁免董高年度25%上限。") +
        "叠加身份后适用 " + quotas.combinedExpression + "。" +
        (requiresPreDisclosure15TD ? "仍须提前 15 个交易日预披露，实施完毕或区间届满后 2 个交易日内公告结果。"
          : courtForce2TDNotice ? "收到法院执行通知后 2 个交易日内披露。" : "按对应渠道核查披露义务。");
    }

    if (shortSwingReview) {
      if (verdictLevel === "pass" || verdictLevel === "exempt") {
        verdictLevel = "conditional";
        verdictTitle = "短线交易例外待核查";
        verdictSummary = "";
      }
      verdictSummary += "须核实" + spcMeta.name + "符合第6条例外，且无利用信息优势等谋取非法利益的情形。";
    }

    // 4 格实时 KPI
    var secStatus = "OPEN";
    var secTone = "ok";
    if (channelResults.auction && channelResults.auction.status === "blocked" && (!channelResults.block_trade || channelResults.block_trade.status === "blocked")) {
      secStatus = "BLOCKED";
      secTone = "danger";
    } else if ((channelResults.auction && channelResults.auction.status === "partial") || secondaryConditionalBlocks.length > 0 || (tickResult && tickResult.mustSplitOrder)) {
      secStatus = "PARTIAL";
      secTone = "warn";
    }

    if (shortSwingReview && secStatus === "OPEN") {
      secStatus = "CHECK";
      secTone = "warn";
    }

    var quotaKpi = "NO CAP";
    var quotaTone = "ok";
    if (needsQuota90d && needsOfficer25) {
      quotaKpi = "min(25%/YR, 1%/2%)";
      quotaTone = "warn";
    } else if (needsOfficer25) {
      quotaKpi = "≤ 25%/YR";
      quotaTone = "warn";
    } else if (needsQuota90d) {
      quotaKpi = "1% / 2% · 90D";
      quotaTone = "warn";
    } else if (needsTechCore25) {
      quotaKpi = "≤ 25%/YR (CUM)";
      quotaTone = "warn";
    }

    var agreeStatus = channelResults.agreement ? channelResults.agreement.status : "blocked";
    var agreeKpi = "BLOCKED";
    var agreeTone = "danger";
    if (agreementBelowMin) {
      agreeKpi = "BLOCKED (<5%)";
    } else if (agreeStatus === "open") {
      agreeKpi = specialTransfer ? "OPEN (EXEMPT 5%)" : (transferRatio === null ? "CHECK ≥5%" : "OPEN ≥5%");
      agreeTone = !specialTransfer && transferRatio === null ? "warn" : "ok";
    } else if (agreeStatus === "partial") {
      agreeKpi = "PARTIAL";
      agreeTone = "warn";
    }

    if (shortSwingReview && agreeStatus === "open") {
      agreeKpi = "CHECK";
      agreeTone = "warn";
    }
    channelResults.agreement.indicator = agreeKpi;
    var preKpi = obligations.requiresPreDisclosure15TD
      ? "T - 15 TD"
      : (obligations.courtForce2TDNotice ? "2 TD NOTICE" : (obligations.officerChange2TD ? "POST 2 TD" : "EXEMPT"));
    var preTone = obligations.requiresPreDisclosure15TD || obligations.courtForce2TDNotice ? "warn" : "ok";

    var kpis = [
      { key: "secondaryMarket", label: "二级市场(竞价/大宗)", value: secStatus, tone: secTone },
      { key: "quotaCap", label: "叠加最严额度", value: quotaKpi, tone: quotaTone },
      { key: "agreementChannel", label: "协议转让通道", value: agreeKpi, tone: agreeTone },
      { key: "preDisclosure", label: "核心信披前置", value: preKpi, tone: preTone }
    ];

    // SVG 流程图节点状态编码 (active | pass | warn | block | inactive)
    var nodeStatuses = {
      step1_identity: state.identities.length > 0 ? "active" : "inactive",
      step2_lockup: (hasAllSharesLockup || hasRestrictedSourceLockup) ? "block" : (state.identities.length > 0 ? "pass" : "inactive"),
      step3_sources: state.shareSources.length > 0 ? (isGuide15Inapplicable ? "pass" : "active") : "inactive",
      step4_prohibitions: hardBlocks.length > 0 ? "block" : (secondaryConditionalBlocks.length > 0 ? "block" : (redWarnings.length > 0 ? "warn" : "pass")),
      step5_methods: allBlocked ? "block" : (anyBlockedOrPartial || shortSwingReview || (selectedAgreementCheck && transferRatio === null) ? "warn" : "pass"),
      step5_auction: channelResults.auction ? (channelResults.auction.status === "blocked" ? "block" : (channelResults.auction.status === "partial" || shortSwingReview ? "warn" : "pass")) : "inactive",
      step5_block: channelResults.block_trade ? (channelResults.block_trade.status === "blocked" ? "block" : (channelResults.block_trade.status === "partial" || shortSwingReview ? "warn" : "pass")) : "inactive",
      step5_agreement: channelResults.agreement ? (channelResults.agreement.status === "blocked" ? "block" : (agreeTone === "warn" ? "warn" : "pass")) : "inactive",
      step5_special: channelResults.inquiry && channelResults.inquiry.selected
        ? (channelResults.inquiry.status === "blocked" ? "block" : "pass")
        : (shortSwingReview ? "warn" : state.specialScenario !== "none" ? "active" : "inactive"),
      step6_disclosure: (tickResult && tickResult.mustSplitOrder) ? "block" : (timelineSteps.length > 0 ? "warn" : "pass")
    };

    return {
      verdictLevel: verdictLevel,
      verdictTitle: verdictTitle,
      verdictSummary: verdictSummary,
      kpis: kpis,
      nodeStatuses: nodeStatuses,
      channelResults: channelResults,
      quotas: quotas,
      obligations: obligations,
      tickResult: tickResult,
      timelineSteps: timelineSteps,
      triggeredRedLines: triggeredRedLines,
      triggeredLockups: triggeredLockups,
      triggeredRuleIds: triggeredRuleIds,
      szseDiffs: szseDiffs,
      starAlerts: starAlerts,
      practiceNotes: practiceNotes,
      relatedStatuteIds: relatedStatuteIds,
      relatedFaqIds: relatedFaqIds,
      relatedCaseIds: relatedCaseIds
    };
  }

  function toMarkdownReport(rawState, evalResult) {
    var state = normalizeState(rawState);
    var res = evalResult || evaluate(state);
    var lines = [];
    lines.push("# A股上市公司股份减持合规性初步核查意见（底稿）");
    lines.push("");
    lines.push("- **适用板块**：" + (state.board === "sse_star" ? "上交所科创板（已启用科创板特殊规则）" : "上交所主板") + (state.showSzseDiff ? "（附深交所第18号指引差异提示）" : ""));
    lines.push("- **法规基准**：" + RULES_DATA.versionDate + "（含短线交易规定和协议转让办理指引，对齐新《公司法》、证监会2025年修正规章、《上交所第15号》《第8号》指引及2026年7月6日主板ST股10%涨跌幅调整）");
    lines.push("- **综合合规结论**：**" + res.verdictTitle + "**");
    lines.push("- **结论摘要**：" + res.verdictSummary);
    lines.push("- **命中规则编号**：`" + (res.triggeredRuleIds.join("`, `") || "NONE") + "`");
    lines.push("");

    lines.push("## 一、核心执行指标与渠道评估");
    for (var ki = 0; ki < res.kpis.length; ki += 1) {
      lines.push("- **" + res.kpis[ki].label + "**：`" + res.kpis[ki].value + "`");
    }
    lines.push("- **最严额度交集**：" + res.quotas.combinedExpression);
    lines.push("- **协议转让底限**：" + res.quotas.agreementMinSingle);
    lines.push("");

    var chKeys = Object.keys(res.channelResults);
    for (var ci = 0; ci < chKeys.length; ci += 1) {
      var cr = res.channelResults[chKeys[ci]];
      lines.push("  - " + cr.name + "：`[" + cr.status.toUpperCase() + "]` " + (cr.reasons.join("；") || "按适用额度和信披要求核验"));
    }
    lines.push("");

    if (res.triggeredRedLines.length > 0 || res.triggeredLockups.length > 0) {
      lines.push("## 二、命中限售期与红线清单");
      for (var li = 0; li < res.triggeredLockups.length; li += 1) {
        var lk = res.triggeredLockups[li];
        lines.push("- **[" + lk.ruleId + "] " + lk.label + "**：" + lk.desc);
      }
      for (var ri = 0; ri < res.triggeredRedLines.length; ri += 1) {
        var rl = res.triggeredRedLines[ri];
        lines.push("- **[" + rl.ruleId + "] " + rl.title + "**" + rl.annotation + "：" + rl.summary + rl.exceptionText);
      }
      lines.push("");
    }

    lines.push("## 三、信息披露与权益变动“刻度说”时间表");
    if (res.timelineSteps.length === 0) {
      lines.push("- 当前无需履行《第15号指引》专项预披露或进展公告（仍须严守内幕交易及公开承诺底线）。");
    } else {
      for (var ti = 0; ti < res.timelineSteps.length; ti += 1) {
        var ts = res.timelineSteps[ti];
        lines.push("- **[" + ts.phase + " · " + ts.ruleId + "]** " + ts.text);
      }
    }
    if (res.tickResult && res.tickResult.alerts && res.tickResult.alerts.length > 0) {
      for (var ai = 0; ai < res.tickResult.alerts.length; ai += 1) {
        lines.push("- " + res.tickResult.alerts[ai]);
      }
    }
    lines.push("");

    if (res.starAlerts.length > 0 || res.szseDiffs.length > 0 || res.practiceNotes.length > 0) {
      lines.push("## 四、板块差异与实务核查提示");
      for (var si = 0; si < res.starAlerts.length; si += 1) {
        lines.push("- **[" + res.starAlerts[si].ruleId + "] " + res.starAlerts[si].title + "**：" + res.starAlerts[si].summary);
      }
      for (var szi = 0; szi < res.szseDiffs.length; szi += 1) {
        lines.push("- **[" + res.szseDiffs[szi].ruleId + "] " + res.szseDiffs[szi].title + "**：" + res.szseDiffs[szi].summary);
      }
      for (var pi = 0; pi < res.practiceNotes.length; pi += 1) {
        lines.push("- " + res.practiceNotes[pi]);
      }
      lines.push("");
    }

    lines.push("> 特别声明：本底稿系依据截至" + RULES_DATA.versionDate + "公开法规规则自动生成的初步合规核查辅助意见，不构成亦不能替代监管部门的正式监管意见或执业律师结合全套原始档案出具的正式法律意见书。");
    return lines.join("\n");
  }

  return {
    evaluate: evaluate,
    toMarkdownReport: toMarkdownReport
  };
});
