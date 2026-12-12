/* ==========================================================================
 * 纯数学 / 日期 / 权益变动刻度说算账引擎 (js/engine/calculators.js)
 * 零 DOM 依赖、纯函数化，严格遵循 8.3 节 UMD / globalThis 双端封装契约
 * 法规基准：2026年12月（《第15号》第15/27条、《第8号》第9/28条、《第19号法律适用意见》）
 * ========================================================================== */
(function (root, factory) {
  var exported = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  root.Calculators = exported;
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function () {
  "use strict";

  /* ------------------------------------------------------------------------
   * 2025–2027 年沪深交易所工作日法定休市日历（不含常规周六日）
   * 2025 依据上证公告〔2024〕38号；2026 依据上证公告〔2025〕45号；
   * 2027 依据国办2027年部分节假日安排通知预设（可通过 extraHolidayDays 微调）。
   * ------------------------------------------------------------------------ */
  var CN_MARKET_HOLIDAYS = [
    // 2025年
    "2025-01-01",
    "2025-01-28", "2025-01-29", "2025-01-30", "2025-01-31",
    "2025-02-03", "2025-02-04",
    "2025-04-04",
    "2025-05-01", "2025-05-02", "2025-05-05",
    "2025-06-02",
    "2025-10-01", "2025-10-02", "2025-10-03", "2025-10-06", "2025-10-07", "2025-10-08",

    // 2026年
    "2026-01-01", "2026-01-02",
    "2026-02-16", "2026-02-17", "2026-02-18", "2026-02-19", "2026-02-20", "2026-02-23",
    "2026-04-06",
    "2026-05-01", "2026-05-04", "2026-05-05",
    "2026-06-19",
    "2026-09-25",
    "2026-10-01", "2026-10-02", "2026-10-05", "2026-10-06", "2026-10-07",

    // 2027年（待上交所年末正式公告最终复核）
    "2027-01-01",
    "2027-02-05", "2027-02-08", "2027-02-09", "2027-02-10", "2027-02-11", "2027-02-12",
    "2027-04-05",
    "2027-05-03", "2027-05-04", "2027-05-05",
    "2027-06-09",
    "2027-09-15",
    "2027-10-01", "2027-10-04", "2027-10-05", "2027-10-06", "2027-10-07"
  ];

  var HOLIDAY_SET = {};
  for (var hi = 0; hi < CN_MARKET_HOLIDAYS.length; hi += 1) {
    HOLIDAY_SET[CN_MARKET_HOLIDAYS[hi]] = true;
  }

  function toNonNegInt(val) {
    var n = Number(val);
    if (!isFinite(n) || n < 0) return 0;
    return Math.floor(n);
  }

  function toNonNegNum(val) {
    var n = Number(val);
    if (!isFinite(n) || n < 0) return 0;
    return n;
  }

  /* ------------------------------------------------------------------------
   * 纯 UTC YMD 日期工具（规避跨时区/夏令时偏移）
   * ------------------------------------------------------------------------ */
  function parseYMD(str) {
    if (!str || typeof str !== "string") return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str.trim());
    if (!m) return null;
    var y = parseInt(m[1], 10);
    var mo = parseInt(m[2], 10);
    var d = parseInt(m[3], 10);
    var dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
      return null;
    }
    return dt;
  }

  function formatYMD(dt) {
    var y = dt.getUTCFullYear();
    var m = String(dt.getUTCMonth() + 1);
    var d = String(dt.getUTCDate());
    return y + "-" + (m.length < 2 ? "0" + m : m) + "-" + (d.length < 2 ? "0" + d : d);
  }

  function addCalendarDays(dateStr, days) {
    var dt = parseYMD(dateStr);
    if (!dt) return null;
    dt.setUTCDate(dt.getUTCDate() + days);
    return formatYMD(dt);
  }

  function addCalendarMonths(dateStr, months) {
    var dt = parseYMD(dateStr);
    if (!dt) return null;
    var y = dt.getUTCFullYear();
    var m = dt.getUTCMonth() + months;
    var d = dt.getUTCDate();
    var targetYear = y + Math.floor(m / 12);
    var targetMonth = ((m % 12) + 12) % 12;
    var maxDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
    var finalDay = Math.min(d, maxDay);
    return formatYMD(new Date(Date.UTC(targetYear, targetMonth, finalDay)));
  }

  function addCalendarYears(dateStr, years) {
    return addCalendarMonths(dateStr, years * 12);
  }

  function isTradingDay(dateStr) {
    var dt = parseYMD(dateStr);
    if (!dt) return false;
    var dow = dt.getUTCDay();
    if (dow === 0 || dow === 6) return false;
    return !HOLIDAY_SET[dateStr];
  }

  function isHolidayClosure(dateStr) {
    var dt = parseYMD(dateStr);
    if (!dt) return false;
    var dow = dt.getUTCDay();
    return dow !== 0 && dow !== 6 && Boolean(HOLIDAY_SET[dateStr]);
  }

  function rangesOverlap(aStart, aEnd, bStart, bEnd) {
    if (!aStart || !aEnd || !bStart || !bEnd) return false;
    return aStart <= bEnd && bStart <= aEnd;
  }

  /* ------------------------------------------------------------------------
   * 1. 大股东/特定股东混合持股扣减计算器（《第15号指引》第27条）
   * ------------------------------------------------------------------------ */
  function calcMixedDeduction(params) {
    var p = params || {};
    var totalShares = toNonNegInt(p.totalShares);
    var method = p.method || "auction";
    var usedQuota90d = toNonNegInt(p.usedQuota90d);
    var priceOrDividendRestricted = Boolean(p.priceOrDividendRestricted);
    var holdings = p.holdings || {};
    var ipo = toNonNegInt(holdings.ipo);
    var classC = toNonNegInt(holdings.classC);
    var publicOffer = toNonNegInt(holdings.publicOffer);
    var auctionBought = toNonNegInt(holdings.auctionBought);
    var sellQty = toNonNegInt(p.sellQty);

    var warnings = [];
    var legalQuota = 0;
    var shareholderLegalQuota = null;
    var accountAllocationRatio = null;
    var allocationIncomplete = false;
    var deductRestricted = 0;
    var deductFree = 0;
    var excessQty = 0;
    var isCompliant = true;

    var deductIpo = 0;
    var deductClassC = 0;
    var deductPublicOffer = 0;
    var deductAuctionBought = 0;

    if (method === "auction" || method === "block_trade") {
      var shareholderCap = Math.floor(totalShares / (method === "auction" ? 100 : 50));
      shareholderLegalQuota = Math.max(0, shareholderCap - usedQuota90d);
      legalQuota = shareholderLegalQuota;
      if (p.isMultiAccount) {
        var other = p.otherAccountsRestrictedShares;
        var used = p.accountUsedQuota90d;
        var usedMissing = used == null || String(used).trim() === "";
        var accountUsed = usedMissing ? usedQuota90d : Number(used);
        if (other == null || String(other).trim() === "" || !Number.isSafeInteger(Number(other)) || Number(other) < 0 ||
            !Number.isSafeInteger(accountUsed) || accountUsed < 0 || accountUsed > usedQuota90d || !totalShares) {
          allocationIncomplete = true;
          isCompliant = false;
          legalQuota = null;
          warnings.push("【多账户分配资料不足】请补齐总股本和其他普通/信用账户（深市含托管单元）的受限无限售股份数，核实本户已用不超过股东合并已用。依《第15号》第27条第3款，当前不可确认本账户可执行额度。");
        } else {
          var current = ipo + classC;
          var all = current + Number(other);
          accountAllocationRatio = all ? current / all : 0;
          // 按持股比例分配股东上限，整数除法避免临界值误差，再分别扣减已用数。
          var accountCap = all ? Number(BigInt(shareholderCap) * BigInt(current) / BigInt(all)) : 0;
          legalQuota = Math.min(shareholderLegalQuota, Math.max(0, accountCap - accountUsed));
          if (usedMissing && usedQuota90d) warnings.push("本户已用未填，保守按股东合并已用全数扣减。");
        }
      } else {
        warnings.push("【单账户口径提示·第27条第3款】如有多个普通/信用账户（深市含托管单元），请启用多账户模式，按受限无限售股份比例分配额度。");
      }

      var restrictedPool = priceOrDividendRestricted ? 0 : (ipo + classC);
      var freePool = auctionBought + (priceOrDividendRestricted ? 0 : publicOffer);

      if (priceOrDividendRestricted) {
        warnings.push("【破发/破净/分红不达标受限态】未按第10条提前合法预披露时，首发前股、C类受限股及参与公开发行取得股均禁止通过集中竞价/大宗交易减持，仅集中竞价买入股可依法减持。");
      }

      // 1. 法定90日额度内优先扣减受限股（首发前 / C类）
      deductRestricted = allocationIncomplete ? 0 : Math.min(sellQty, legalQuota, restrictedPool);
      deductIpo = Math.min(deductRestricted, ipo);
      deductClassC = deductRestricted - deductIpo;

      // 2. 超出法定额度部分优先扣减非受限股
      var remSell = Math.max(0, sellQty - deductRestricted);
      deductFree = allocationIncomplete ? 0 : Math.min(remSell, freePool);

      deductAuctionBought = Math.min(deductFree, auctionBought);
      deductPublicOffer = Math.max(0, deductFree - deductAuctionBought);

      excessQty = allocationIncomplete ? null : Math.max(0, sellQty - deductRestricted - deductFree);
      if (excessQty > 0) {
        isCompliant = false;
        warnings.push("【违规超额告警】拟减持数量超出可动用额度/可减池 " + excessQty + " 股，若强行卖出将构成超比例违规减持（可能触发责令购回及上缴价差）。");
      }
      warnings.push("【筹划提示·第27条第4款】同一证券账户中仅持有单一来源股份的，其减持可不适用混合持股优先扣减顺序（深交所第18号第26条含托管单元）。");
    } else if (method === "agreement") {
      legalQuota = totalShares;
      var minSingle = Math.ceil(totalShares / 20);
      var agreeFreePool = auctionBought + publicOffer;
      var agreeRestrictedPool = ipo + classC;

      // 协议转让优先扣减非受限股
      deductFree = Math.min(sellQty, agreeFreePool);
      deductAuctionBought = Math.min(deductFree, auctionBought);
      deductPublicOffer = Math.max(0, deductFree - deductAuctionBought);

      var remAgreeSell = Math.max(0, sellQty - deductFree);
      deductRestricted = Math.min(remAgreeSell, agreeRestrictedPool);
      deductIpo = Math.min(deductRestricted, ipo);
      deductClassC = deductRestricted - deductIpo;

      excessQty = Math.max(0, sellQty - deductFree - deductRestricted);
      if (excessQty > 0) {
        isCompliant = false;
        warnings.push("【持股不足告警】拟协议转让数量超出账户总持股 " + excessQty + " 股。");
      }
      if (!totalShares || !sellQty) {
        isCompliant = false;
        warnings.push("协议转让比例待核查，请补录总股本和拟转让数量。");
      } else if (sellQty < minSingle) {
        isCompliant = false;
        warnings.push("【协议转让比例不达标】单个受让方受让比例须 ≥ 公司总股本 5%（至少 " + minSingle + " 股）。同一实控人、实际控制关系或多方联合向单一受让方合计转让≥5%等情形须分别核查比例与价格例外。");
      }
      if (priceOrDividendRestricted) {
        warnings.push("【渠道豁免提示】破发/破净/分红不达标不阻断合法协议转让。科创板询价另核第4号指引第5条。");
      }
      warnings.push("常规协议转让均核《协议转让办理指引》第5、6条，逐一核查受让比例与签署日（非交易日顺延）大宗交易价格下限。大股东、特定股东还须核《第15号》第14条。");
      if (classC > 0) {
        warnings.push("【C类受让锁6月提醒】通过大宗或协议转让受让的受限股未满6个月的，不得再通过协议转让减持。");
      }
      warnings.push("【筹划提示·第27条第4款】同一证券账户仅持有单一来源股份的，可不适用混合持股扣减顺序。");
    }

    var remIpo = ipo - deductIpo;
    var remClassC = classC - deductClassC;
    var remPublic = publicOffer - deductPublicOffer;
    var remAuction = auctionBought - deductAuctionBought;

    return {
      legalQuota: legalQuota,
      shareholderLegalQuota: shareholderLegalQuota,
      accountLegalQuota: legalQuota,
      accountAllocationRatio: accountAllocationRatio,
      allocationIncomplete: allocationIncomplete,
      deductRestricted: deductRestricted,
      deductFree: deductFree,
      excessQty: excessQty,
      isCompliant: isCompliant,
      deductDetail: {
        ipo: deductIpo,
        classC: deductClassC,
        publicOffer: deductPublicOffer,
        auctionBought: deductAuctionBought
      },
      remaining: {
        ipo: remIpo,
        classC: remClassC,
        publicOffer: remPublic,
        auctionBought: remAuction,
        total: remIpo + remClassC + remPublic + remAuction
      },
      warnings: warnings
    };
  }

  /* ------------------------------------------------------------------------
   * 2. 董事、高管年度 25% 可转让额度计算器（《第15号指引》第15条）
   * ------------------------------------------------------------------------ */
  function calcOfficerQuota(params) {
    var p = params || {};
    var lastYearEndShares = toNonNegInt(p.lastYearEndShares);
    var legacy = p.addedUnrestrictedBeforeBonus == null && p.addedUnrestrictedAfterBonus == null;
    var addedBefore = toNonNegInt(legacy ? p.addedUnrestricted : p.addedUnrestrictedBeforeBonus);
    var addedAfter = toNonNegInt(p.addedUnrestrictedAfterBonus);
    var addedRestricted = toNonNegInt(p.addedRestricted);
    var bonusRatio = toNonNegNum(p.bonusRatio);
    var soldBeforeBonus = toNonNegInt(p.soldBeforeBonus);
    var soldAfterBonus = toNonNegInt(p.soldAfterBonus);
    var totalCompanyShares = toNonNegInt(p.totalCompanyShares);
    var groupUsedQuota90d = toNonNegInt(p.groupUsedQuota90d);
    var method = p.method || "auction";

    var notes = [];
    var preBonusBase = lastYearEndShares + addedBefore;
    var baseShares = preBonusBase + addedAfter;
    var postBonusBase = preBonusBase + Math.floor(preBonusBase * bonusRatio) + addedAfter;
    var isUnder1000Exempt = postBonusBase > 0 && postBonusBase <= 1000;
    var postBonusAddedQuota = 0;
    var maxSellable, excessSold;
    if (!bonusRatio) {
      maxSellable = isUnder1000Exempt ? baseShares : Math.floor(baseShares / 4);
      excessSold = Math.max(0, soldBeforeBonus + soldAfterBonus - maxSellable);
    } else {
      var preCap = preBonusBase <= 1000 ? preBonusBase : Math.floor(preBonusBase / 4);
      var effectiveSold = Math.min(soldBeforeBonus, preCap);
      // 跨越千股门槛时不能把曾可一次清仓的全部持股放大成后续额度。
      var carryCap = isUnder1000Exempt ? preCap : Math.floor(preBonusBase / 4);
      var unspentBeforeBonus = Math.max(0, carryCap - effectiveSold);
      var amplifiedRemaining = unspentBeforeBonus + Math.floor(unspentBeforeBonus * bonusRatio);
      postBonusAddedQuota = isUnder1000Exempt ? addedAfter : Math.floor(addedAfter / 4);
      var available = amplifiedRemaining + postBonusAddedQuota;
      maxSellable = effectiveSold + available;
      excessSold = soldBeforeBonus - effectiveSold + Math.max(0, soldAfterBonus - available);
      notes.push("除权前基数 " + preBonusBase + " 股，剩余可转额度 " + unspentBeforeBonus +
        " 股随送转调整为 " + amplifiedRemaining + " 股。除权后新增 " + addedAfter +
        " 股未参与送转，增加额度 " + postBonusAddedQuota + " 股。");
    }
    // 历史超额不可由后续新增抵销，停止给出可执行额度。
    var remainingSellable = excessSold ? 0 : Math.max(0, maxSellable - soldBeforeBonus - soldAfterBonus);
    if (excessSold) {
      notes.push("【违规超额减持告警】分阶段核算已超额 " + excessSold + " 股，剩余可用额度为 0 股。请立即停止减持并核查整改方案。");
    }
    if (isUnder1000Exempt) {
      notes.push("《第15号》第15条规定，持股不超过1000股可一次全部转让，须核实一次性全部转让条件。");
    } else if (postBonusBase > 1000 && (preBonusBase <= 1000 || remainingSellable <= 1000)) {
      notes.push("送转或新增后总基数超过1000股，不可再适用一次清仓豁免。");
    }

    if (addedRestricted > 0) {
      notes.push("年内新增有限售条件股份 " + addedRestricted + " 股不计入当年可转让基数，将计入次年计算基数。");
    }

    var conservativeCap = remainingSellable;
    if (totalCompanyShares > 0 && (method === "auction" || method === "block_trade")) {
      var rate = method === "auction" ? 0.01 : 0.02;
      var rem90d = Math.max(0, Math.floor(totalCompanyShares * rate) - groupUsedQuota90d);
      conservativeCap = Math.min(remainingSellable, rem90d);
      notes.push("叠加股东90日法定额度（剩余 " + rem90d + " 股）与董高年度25%剩余额度（" + remainingSellable + " 股）就严取交集：保守上限 " + conservativeCap + " 股。");
    } else if (method === "agreement") {
      notes.push("协议转让不占用90日1%/2%额度，但须同时满足单方受让 ≥ 总股本5%及董高年度25%剩余额度（" + remainingSellable + " 股）。");
    }

    return {
      baseShares: baseShares,
      preBonusBase: preBonusBase,
      postBonusAddedQuota: postBonusAddedQuota,
      excessSold: excessSold,
      isCompliant: excessSold === 0,
      maxSellable: maxSellable,
      remainingSellable: remainingSellable,
      conservativeCap: conservativeCap,
      isUnder1000Exempt: isUnder1000Exempt,
      notes: notes
    };
  }

  /* ------------------------------------------------------------------------
   * 3. 合规时间线推算器（T+16交易日、3自然月区间、窗口期、提前离职）
   * ------------------------------------------------------------------------ */
  function calcTimeline(params) {
    var p = params || {};
    var preDisclosureDate = p.preDisclosureDate || null;
    var extraHolidayDays = toNonNegInt(p.extraHolidayDays);
    var reportDate = p.reportDate || null;
    var reportType = p.reportType || "annual";
    var appointDate = p.appointDate || null;
    var termYears = Number(p.termYears) || 0;
    var actualResignDate = p.actualResignDate || null;

    var earliestSellDate = null;
    var maxEndDate = null;
    var holidayCountUsed = 0;

    if (preDisclosureDate && parseYMD(preDisclosureDate)) {
      // 15个完整交易日不含公告当日，最早第16个交易日（T+16）方可首笔卖出
      var targetTradingDays = 16 + extraHolidayDays;
      var counted = 0;
      var cursor = preDisclosureDate;
      var guard = 0;
      while (counted < targetTradingDays && guard < 120) {
        cursor = addCalendarDays(cursor, 1);
        guard += 1;
        if (isHolidayClosure(cursor)) {
          holidayCountUsed += 1;
        }
        if (isTradingDay(cursor)) {
          counted += 1;
        }
      }
      holidayCountUsed += extraHolidayDays;
      earliestSellDate = cursor;

      // 最长3个自然月减持区间：依《民法典》第202条，若跨至月末无对应日（如11/30至次年2/28）则以该月最后一日为准，否则起止日减1天（如 5/10 ～ 8/9）
      var threeMonthsLater = addCalendarMonths(earliestSellDate, 3);
      var startDay = parseYMD(earliestSellDate).getUTCDate();
      var endDay = parseYMD(threeMonthsLater).getUTCDate();
      maxEndDate = endDay < startDay ? threeMonthsLater : addCalendarDays(threeMonthsLater, -1);
    }

    var calendarWarning = null;
    if ((preDisclosureDate && preDisclosureDate >= "2028-01-01") || (earliestSellDate && earliestSellDate >= "2028-01-01")) {
      calendarWarning = "所推算日期涉及 2028 年及以后年度，当前内置沪深休市表仅覆盖 2025–2027 年，请核对交易所当年休市安排并通过“额外休市天数微调”校准。";
    }

    var windowPeriods = [];
    if (reportDate && parseYMD(reportDate)) {
      var isLongWindow = reportType === "annual" || reportType === "semi_annual";
      var daysBefore = isLongWindow ? 15 : 5;
      var typeLabel = reportType === "annual"
        ? "年报"
        : (reportType === "semi_annual"
          ? "半年报"
          : (reportType === "quarterly" ? "季报" : (reportType === "forecast" ? "业绩预告" : "业绩快报")));
      windowPeriods.push({
        type: reportType,
        label: typeLabel + "前" + daysBefore + "日窗口期（自然日）",
        start: addCalendarDays(reportDate, -daysBefore),
        end: addCalendarDays(reportDate, -1),
        reportDate: reportDate
      });
    }

    var resignLockEnd = null;
    var resign25End = null;
    if (actualResignDate && parseYMD(actualResignDate)) {
      resignLockEnd = addCalendarMonths(actualResignDate, 6);
    }
    if (appointDate && parseYMD(appointDate) && termYears > 0) {
      var origTermEnd = addCalendarYears(appointDate, termYears);
      resign25End = addCalendarMonths(origTermEnd, 6);
    }

    var conflicts = [];
    if (earliestSellDate && maxEndDate) {
      for (var wi = 0; wi < windowPeriods.length; wi += 1) {
        var wp = windowPeriods[wi];
        if (rangesOverlap(earliestSellDate, maxEndDate, wp.start, wp.end)) {
          conflicts.push({
            type: "window_conflict",
            message: "拟减持区间（" + earliestSellDate + " ~ " + maxEndDate + "）与" + wp.label + "（" + wp.start + " ~ " + wp.end + "）存在重叠，在任董高在重叠期内禁止买卖。",
            overlapStart: earliestSellDate > wp.start ? earliestSellDate : wp.start,
            overlapEnd: maxEndDate < wp.end ? maxEndDate : wp.end
          });
        }
      }
      // 离任6个月禁售期为半开区间 [actualResignDate, resignLockEnd)，如 2025-07-01 离任至 2026-01-01 前不得转让，2026-01-01 当日可转让
      if (actualResignDate && resignLockEnd && earliestSellDate < resignLockEnd && maxEndDate >= actualResignDate) {
        var resignOverlapEnd = maxEndDate < resignLockEnd ? maxEndDate : addCalendarDays(resignLockEnd, -1);
        conflicts.push({
          type: "resign_lock_conflict",
          message: "拟减持区间与董高实际离任后6个月全额禁售期（" + actualResignDate + " ~ " + resignLockEnd + " 前，含起不含止）存在重叠，禁售期内不得减持。",
          overlapStart: earliestSellDate > actualResignDate ? earliestSellDate : actualResignDate,
          overlapEnd: resignOverlapEnd
        });
      }
    }

    return {
      earliestSellDate: earliestSellDate,
      maxEndDate: maxEndDate,
      windowPeriods: windowPeriods,
      conflicts: conflicts,
      resignLockEnd: resignLockEnd,
      resign25End: resign25End,
      holidayCountUsed: holidayCountUsed,
      calendarWarning: calendarWarning
    };
  }

  /* ------------------------------------------------------------------------
   * 4. 权益变动“刻度说”校验器（《第19号法律适用意见》&《第8号》第28条）
   * ------------------------------------------------------------------------ */
  function checkTickRule(params) {
    var p = params || {};
    var preRatio = toNonNegNum(p.preRatio);
    var postRatio = toNonNegNum(p.postRatio);
    var method = p.method || "auction";
    var isPassiveDilution = Boolean(p.isPassiveDilution);
    var totalShares = toNonNegInt(p.totalShares);

    var EPS = 1e-9;
    var crossed5Marks = [];
    var crossed1Marks = [];
    var alerts = [];
    var oneLotToleranceShares = 100; // 《上交所第8号指引》第28条：前后一手（±100股）

    // 股数区间含两端。起点已在区间内时，不重复计算同一刻度。
    var preShares = Math.round(totalShares * preRatio / 100);
    var postShares = Math.round(totalShares * postRatio / 100);
    if (!totalShares) {
      alerts.push("未填写公司总股本，仅按比例初筛。请补录总股本复核《第8号》第28条前后一手（±100股）边界。");
    }
    for (var m = Math.min(100, Math.floor(preRatio)); m >= 5; m -= 1) {
      var upper = Math.floor(totalShares * m / 100) + oneLotToleranceShares;
      var entered = totalShares ? preShares > upper && postShares <= upper
        : preRatio > m + EPS && postRatio <= m + EPS;
      if (entered) {
        crossed1Marks.push(m);
        if (m % 5 === 0) crossed5Marks.push(m);
      }
    }

    var isAgreement = method === "agreement";
    var isPassiveExempt = isPassiveDilution;
    var mustHalt = !isPassiveExempt && crossed5Marks.length > 0;
    var mustSplitOrder = false;
    var splitStops = [];

    if (!isPassiveExempt && !isAgreement && crossed5Marks.length > 0) {
      for (var ci = 0; ci < crossed5Marks.length; ci += 1) {
        var mark = crossed5Marks[ci];
        var targetSharesAtStop = totalShares ? totalShares * mark / 100 : null;
        var minShares = totalShares ? Math.max(0, Math.ceil(targetSharesAtStop) - oneLotToleranceShares) : null;
        var maxShares = totalShares ? Math.floor(targetSharesAtStop) + oneLotToleranceShares : null;
        if (totalShares ? postShares < minShares : postRatio < mark - EPS) mustSplitOrder = true;
        splitStops.push({
          mark: mark,
          stopRatio: mark,
          targetSharesAtStop: targetSharesAtStop,
          minSharesWithOneLot: minShares,
          maxSharesWithOneLot: maxShares
        });
      }
    }

    var hasFirst5 = crossed5Marks.indexOf(5) !== -1;
    var hasHigher5Mult = false;
    for (var hi2 = 0; hi2 < crossed5Marks.length; hi2 += 1) {
      if (crossed5Marks[hi2] > 5) {
        hasHigher5Mult = true;
        break;
      }
    }

    var reportType = "无需履行权益变动专项披露";
    var haltPeriodText = "无暂停交易要求";
    var transfereeNote = "";

    if (isPassiveExempt) {
      if (crossed5Marks.length > 0 || crossed1Marks.length > 0) {
        reportType = "免除股东权益变动报告与公告（由上市公司披露股本变动引起的被动权益变化）";
        haltPeriodText = "依《第19号法律适用意见》第四条，被动稀释免除股东报告、公告与限售义务（因减资致成第一大股东或实控人除外）。";
        alerts.push("【被动稀释提示】本次被动触及刻度由上市公司统一公告；若后续叠加主动减持，须以最新稀释后比例为基数重新紧盯 5% / 1% 刻度。");
      }
    } else if (crossed5Marks.length > 0) {
      // 减持方权益减少一律编制《简式权益变动报告书》
      reportType = "《简式权益变动报告书》（事实发生之日起 3 个交易日内报告并公告）";
      if (isAgreement) {
        haltPeriodText = "协议转让触及/跨越 5% 或 5% 整数倍：须在 3 个交易日内披露《简式权益变动报告书》，在作出报告、公告前不得再行买卖或过户。";
        transfereeNote = "【受让方提示】减持方权益减少一律编《简式》；仅当协议转让受让方受让后持股达 20%–30% 或成为第一大股东/实控人时，受让方须编制《详式权益变动报告书》。";
      } else if (hasHigher5Mult) {
        haltPeriodText = "二级市场触及 5% 整数倍（不含 5%）：事实发生之日起至公告后 3 个交易日内不得买卖（含事实发生当日，3 日自公告日次一交易日起算，第 4 交易日解禁）。";
      } else if (hasFirst5) {
        haltPeriodText = "二级市场降至/触及 5%：事实发生之日起 3 个交易日内报告公告，事实发生日至公告日（含当日）不得买卖（公告次一交易日解禁）。";
      }
      if (mustSplitOrder) {
        alerts.push("【拆单停牌红牌拦截】二级市场严禁未披露直接穿透 5% 及 5% 整数倍刻度线！须先拆单减至 " + crossed5Marks.join("%、") + "% 的前后一手（±100股）容差内暂停卖出并披露《简式权益变动报告书》，待法定禁售期满后再卖出剩余股份。");
      }
    } else if (crossed1Marks.length > 0) {
      reportType = "持股 ≥5% 权益变动 1% 提示性公告（事实发生次一交易日通知上市公司并公告）";
      haltPeriodText = "触及 1% 整数倍不触发暂停买卖。";
    }

    if (preRatio >= 5 && postRatio < 5 - EPS && !isPassiveExempt) {
      alerts.push("【失格余威联动】减持后持股降至 5% 以下：通过竞价/大宗失格的，90 日内继续竞价/大宗仍适用大股东规则；通过协议转让失格的，6 个月内仍须续守第 10–13 条（原实控人还须续守第 7 条）。");
    }

    return {
      crossed5Marks: crossed5Marks,
      crossed1Marks: crossed1Marks,
      mustHalt: mustHalt,
      mustSplitOrder: mustSplitOrder,
      splitStops: splitStops,
      oneLotToleranceShares: oneLotToleranceShares,
      haltPeriodText: haltPeriodText,
      reportType: reportType,
      transfereeNote: transfereeNote,
      isPassiveExempt: isPassiveExempt,
      alerts: alerts
    };
  }

  return {
    CN_MARKET_HOLIDAYS: CN_MARKET_HOLIDAYS,
    isTradingDay: isTradingDay,
    addCalendarDays: addCalendarDays,
    addCalendarMonths: addCalendarMonths,
    calcMixedDeduction: calcMixedDeduction,
    calcOfficerQuota: calcOfficerQuota,
    calcTimeline: calcTimeline,
    checkTickRule: checkTickRule
  };
});
