/* ==========================================================================
 * Tab 1 三栏联动工作台 & A4 底稿生成模块 (js/ui/workbench.js)
 * 严格遵循开发方案 7.4/7.7 节与 8.3 节 WorkbenchUI 接口契约
 * ========================================================================== */
(function (root) {
  "use strict";

  var bus = null;
  var activeDrawerTab = "statutes"; // statutes | faqs | cases
  var collapsedSections = {};

  function escHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function hasItem(arr, val) {
    return Array.isArray(arr) && arr.indexOf(val) !== -1;
  }

  function toggleInArray(arr, val) {
    var list = Array.isArray(arr) ? arr.slice() : [];
    var idx = list.indexOf(val);
    if (idx === -1) {
      list.push(val);
    } else {
      list.splice(idx, 1);
    }
    return list;
  }

  function findById(list, id) {
    if (!Array.isArray(list)) return null;
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function getMatchedPresetId(state) {
    var presets = root.PRESETS_DATA || [];
    for (var i = 0; i < presets.length; i += 1) {
      try {
        if (JSON.stringify(presets[i].state) === JSON.stringify(state)) {
          return presets[i].id;
        }
      } catch (e) {
        // ignore
      }
    }
    return "custom";
  }

  function renderLeftPane(state, evalResult) {
    var container = document.getElementById("wb-left-body");
    if (!container) return;
    var scrollPos = container.scrollTop;
    var rules = root.RULES_DATA || {};
    var presets = root.PRESETS_DATA || [];
    var matchedPreset = getMatchedPresetId(state);
    var html = [];

    // 预设场景选择器
    html.push('<div class="preset-bar">');
    html.push('<div class="sec-head"><span class="sec-title">[00] 典型场景预设</span><button type="button" class="sec-mini-btn" id="wb-btn-clear-all">重置清空</button></div>');
    html.push('<select id="wb-preset-select" class="preset-select" aria-label="典型实务场景预设">');
    html.push('<option value="custom"' + (matchedPreset === "custom" ? ' selected' : '') + '>-- 自定义组合参数 --</option>');
    var matchedDesc = "可多选叠加身份、限售与红线，右侧实时按就严原则输出结论。";
    for (var pi = 0; pi < presets.length; pi += 1) {
      var p = presets[pi];
      if (matchedPreset === p.id && p.desc) matchedDesc = p.desc;
      html.push('<option value="' + escHtml(p.id) + '"' + (matchedPreset === p.id ? ' selected' : '') + '>' + escHtml(p.name) + '</option>');
    }
    html.push('</select>');
    html.push('<div class="sec-hint">' + escHtml(matchedDesc) + '</div>');
    html.push('</div>');

    // [01] 身份矩阵
    html.push('<div class="sec-block">');
    html.push('<div class="sec-head" data-sec="sec1"><span class="sec-title">[01] 身份识别 · 可多选叠加</span><span class="sec-mini-btn">' + (collapsedSections.sec1 ? '展开' : '收起') + '</span></div>');
    if (!collapsedSections.sec1) {
      var ids = rules.identities || [];
      var baseIds = ids.filter(function (x) { return x.category === "base"; });
      var derivedIds = ids.filter(function (x) { return x.category !== "base"; });

      html.push('<div class="sec-sub-label">核心主体身份</div>');
      html.push('<div class="opt-grid">');
      for (var bi = 0; bi < baseIds.length; bi += 1) {
        var bObj = baseIds[bi];
        var bOn = hasItem(state.identities, bObj.id);
        html.push('<button type="button" class="opt' + (bOn ? ' on' : '') + '" data-group="identities" data-val="' + escHtml(bObj.id) + '" title="' + escHtml(bObj.label + "：" + bObj.desc) + '">' + escHtml(bObj.shortLabel) + '</button>');
      }
      html.push('</div>');

      html.push('<div class="sec-sub-label" style="margin-top:8px;">衍生 / 失格余威 / 专项身份</div>');
      html.push('<div class="opt-grid">');
      for (var di = 0; di < derivedIds.length; di += 1) {
        var dObj = derivedIds[di];
        if (dObj.id === "tech_core" && state.board !== "sse_star") continue;
        var dOn = hasItem(state.identities, dObj.id);
        html.push('<button type="button" class="opt' + (dOn ? ' on' : '') + '" data-group="identities" data-val="' + escHtml(dObj.id) + '" title="' + escHtml(dObj.label + "：" + dObj.desc) + '">' + escHtml(dObj.shortLabel) + '</button>');
      }
      html.push('</div>');

      // 董高任职状态子选择器（含董高离婚分割方）
      if (hasItem(state.identities, "director_officer") || hasItem(state.identities, "split_do")) {
        html.push('<div class="sub-control">');
        html.push('<label for="wb-officer-lifecycle">董事/高级管理人员任职阶段（状态机）</label>');
        html.push('<select id="wb-officer-lifecycle" class="term-select">');
        var stages = [
          { v: "active", l: "在任期（守25%+窗口期+预披露+2日申报）" },
          { v: "resign_within_6m", l: "实际离任未满6个月（全额禁售含新增）" },
          { v: "early_resign_after_6m", l: "提前离职满6月～原任期+6月（董高年度25%）" },
          { v: "expired", l: "原定任期届满且实际离任均满6个月（解除）" }
        ];
        for (var si = 0; si < stages.length; si += 1) {
          html.push('<option value="' + stages[si].v + '"' + (state.officerLifecycle === stages[si].v ? ' selected' : '') + '>' + escHtml(stages[si].l) + '</option>');
        }
        html.push('</select>');
        html.push('</div>');
      }

      // 一致行动人关联方身份子开关
      if (hasItem(state.identities, "concerted_party")) {
        html.push('<label class="check-row"><input type="checkbox" id="wb-concerted-ctrl"' + (state.concertedWithController !== false ? ' checked' : '') + '><span>关联方为控股股东 / 实际控制人（共同遵守第6、7条）</span></label>');
      }

      // 解除一致行动、协议失格与大股东分割的原身份
      if (hasItem(state.identities, "former_concerted_6m") || hasItem(state.identities, "dropped_by_agreement_6m") || hasItem(state.identities, "split_major")) {
        html.push('<label class="check-row"><input type="checkbox" id="wb-former-ctrl"' + (state.formerWasController ? ' checked' : '') + '><span>原身份为控股股东 / 实际控制人（分割、解除一致行动续守第6、7条，协议失格续守第7条）</span></label>');
      }

      // 特定股东自动推导提示
      if (evalResult && evalResult.triggeredRuleIds && evalResult.triggeredRuleIds.indexOf("R-ID-SPEC") !== -1 && !hasItem(state.identities, "specific_shareholder")) {
        html.push('<div class="sec-hint" style="color:var(--accent-cyan);">已自动激活[特定股东]规则（非大股东持首发前股）</div>');
      }
    }
    html.push('</div>');

    // [02] 限售期排查
    html.push('<div class="sec-block">');
    html.push('<div class="sec-head" data-sec="sec2"><span class="sec-title">[02] 法定与承诺限售</span><span class="sec-mini-btn">' + (collapsedSections.sec2 ? '展开' : '收起') + '</span></div>');
    if (!collapsedSections.sec2) {
      html.push('<div class="opt-grid">');
      var lockups = rules.lockups || [];
      for (var li = 0; li < lockups.length; li += 1) {
        var lk = lockups[li];
        if (lk.id === "lock_star_unprofitable" && state.board !== "sse_star") continue;
        var lkOn = hasItem(state.lockups, lk.id);
        var scopeText = lk.scope === "all_shares" ? "全量锁定(老股+新股)" : (lk.scope === "custom" ? "按承诺/章程范围" : "仅本次取得股份");
        var lkDisplay = lk.shortLabel || lk.label;
        html.push('<button type="button" class="opt' + (lkOn ? ' err' : '') + '" data-group="lockups" data-val="' + escHtml(lk.id) + '" title="' + escHtml("[" + scopeText + "] " + lk.label + "：" + lk.desc) + '">' + (lkOn ? '● ' : '') + escHtml(lkDisplay) + '</button>');
      }
      html.push('</div>');
    }
    html.push('</div>');

    // [03] 股份来源
    html.push('<div class="sec-block">');
    html.push('<div class="sec-head" data-sec="sec3"><span class="sec-title">[03] 股份来源分类</span><span class="sec-mini-btn">' + (collapsedSections.sec3 ? '展开' : '收起') + '</span></div>');
    if (!collapsedSections.sec3) {
      html.push('<div class="opt-grid">');
      var srcs = rules.shareSources || [];
      for (var sci = 0; sci < srcs.length; sci += 1) {
        var src = srcs[sci];
        var srcOn = hasItem(state.shareSources, src.id);
        html.push('<button type="button" class="opt' + (srcOn ? ' on' : '') + '" data-group="shareSources" data-val="' + escHtml(src.id) + '" title="' + escHtml(src.label + "：" + src.desc) + '">' + escHtml(src.shortLabel || src.label) + '</button>');
      }
      html.push('</div>');
    }
    html.push('</div>');

    // [04] 红线自检
    html.push('<div class="sec-block">');
    html.push('<div class="sec-head" data-sec="sec4"><span class="sec-title">[04] 消极与禁止红线</span><div class="sec-actions"><button type="button" class="sec-mini-btn" id="wb-btn-no-redline">一键无红线</button><span class="sec-mini-btn">' + (collapsedSections.sec4 ? '展开' : '收起') + '</span></div></div>');
    if (!collapsedSections.sec4) {
      html.push('<div class="opt-grid">');
      var reds = rules.redLines || [];
      for (var ri = 0; ri < reds.length; ri += 1) {
        var rd = reds[ri];
        var rdChecked = hasItem(state.redLinesTriggered, rd.id);
        var hit = findById(evalResult && evalResult.triggeredRedLines, rd.id);
        var rdCls = "opt";
        var rdPrefix = "";
        var rdTip = rd.title + "：" + rd.summary;
        if (hit) {
          rdCls = hit.severity === "warning" || !hit.blockedMethods.length ? "opt on" : "opt err";
          rdTip += hit.annotation;
          rdPrefix = "● ";
        } else if (rdChecked) {
          rdCls = "opt err-inactive";
          rdPrefix = "○ ";
          rdTip += "（提示：已勾选，但当前所选身份或离职阶段未触发该红线）";
        }
        html.push('<button type="button" class="' + rdCls + '" data-group="redLinesTriggered" data-val="' + escHtml(rd.id) + '" title="' + escHtml(rdTip) + '">' + rdPrefix + escHtml(rd.shortLabel || rd.title) + '</button>');
      }
      html.push('</div>');
      html.push('<label class="check-row"><input type="checkbox" id="wb-pre-disclosed"' + (state.hasPreDisclosedPlan ? ' checked' : '') + '><span>破发/破净/分红不达标前已按第10条合规预披露竞价/大宗减持计划（不豁免科创板询价）</span></label>');
    }
    html.push('</div>');

    // [05] 拟减持方式与特殊场景
    html.push('<div class="sec-block">');
    html.push('<div class="sec-head" data-sec="sec5"><span class="sec-title">[05] 减持方式与特殊场景</span><span class="sec-mini-btn">' + (collapsedSections.sec5 ? '展开' : '收起') + '</span></div>');
    if (!collapsedSections.sec5) {
      html.push('<div class="opt-grid">');
      var methods = rules.methods || [];
      for (var mi = 0; mi < methods.length; mi += 1) {
        var mt = methods[mi];
        if (mt.starOnly && state.board !== "sse_star") continue;
        var mtOn = hasItem(state.plannedMethods, mt.id);
        var channel = evalResult && evalResult.channelResults[mt.id];
        if (channel && state.specialScenario && state.specialScenario !== "none") mtOn = channel.selected;
        html.push('<button type="button" class="opt' + (mtOn ? ' on' : '') + '" data-group="plannedMethods" data-val="' + escHtml(mt.id) + '" title="' + escHtml(mt.deductionRule || mt.name) + '">' + escHtml(mt.name) + '</button>');
      }
      html.push('</div>');

      html.push('<div class="sub-control">');
      html.push('<label for="wb-special-scenario">特殊处置分流场景</label>');
      html.push('<select id="wb-special-scenario" class="term-select">');
      var spcs = rules.specialScenarios || [];
      for (var spi = 0; spi < spcs.length; spi += 1) {
        html.push('<option value="' + escHtml(spcs[spi].id) + '"' + (state.specialScenario === spcs[spi].id ? ' selected' : '') + '>' + escHtml(spcs[spi].name) + '</option>');
      }
      html.push('</select>');
      html.push('</div>');
    }
    html.push('</div>');

    // [06] 权益变动刻度说预检
    html.push('<div class="sec-block">');
    html.push('<div class="sec-head" data-sec="sec6"><span class="sec-title">[06] 权益变动与刻度说</span><span class="sec-mini-btn">' + (collapsedSections.sec6 ? '展开' : '收起') + '</span></div>');
    if (!collapsedSections.sec6) {
      html.push('<div class="inline-inputs">');
      html.push('<div><label style="font-size:10.5px;color:var(--text-muted)">减持前(%)</label><input id="wb-pre-ratio" class="term-input mono" type="number" step="any" min="0" max="100" placeholder="如 6.2" value="' + (state.preRatio !== null ? state.preRatio : '') + '"></div>');
      html.push('<div><label style="font-size:10.5px;color:var(--text-muted)">减持后(%)</label><input id="wb-post-ratio" class="term-input mono" type="number" step="any" min="0" max="100" placeholder="如 4.9" value="' + (state.postRatio !== null ? state.postRatio : '') + '"></div>');
      html.push('</div>');
      html.push('<div style="margin-top:6px;"><label style="font-size:10.5px;color:var(--text-muted)">公司总股本(股，用于前后一手±100股)</label><input id="wb-total-shares" class="term-input mono" type="number" min="1" step="10000" placeholder="如 100000000" value="' + (state.totalShares !== null && state.totalShares !== undefined ? state.totalShares : '') + '"></div>');
      html.push('<label class="check-row"><input type="checkbox" id="wb-passive-dilution"' + (state.isPassiveDilution ? ' checked' : '') + '><span>因公司增发/转股/减资导致被动稀释</span></label>');
    }
    html.push('</div>');

    container.innerHTML = html.join("");
    container.scrollTop = scrollPos;

    // 绑定左侧栏事件
    var presetSel = document.getElementById("wb-preset-select");
    if (presetSel) {
      presetSel.addEventListener("change", function () {
        var pid = this.value;
        var found = findById(presets, pid);
        if (found && found.state) {
          bus.setState(found.state, true);
          bus.showToast("已加载预设：" + found.name);
        }
      });
    }

    var clearBtn = document.getElementById("wb-btn-clear-all");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        bus.resetState();
      });
    }

    var noRedBtn = document.getElementById("wb-btn-no-redline");
    if (noRedBtn) {
      noRedBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        bus.setState({ redLinesTriggered: [], hasPreDisclosedPlan: false });
        bus.showToast("已清空第4步全部红线勾选（已保留第2步法定/承诺限售）");
      });
    }

    var secHeads = container.querySelectorAll(".sec-head[data-sec]");
    for (var shi = 0; shi < secHeads.length; shi += 1) {
      secHeads[shi].addEventListener("click", function (e) {
        if (e.target && e.target.tagName === "BUTTON") return;
        var key = this.getAttribute("data-sec");
        collapsedSections[key] = !collapsedSections[key];
        renderLeftPane(bus.getState(), bus.getLastEval());
      });
    }

    var optBtns = container.querySelectorAll(".opt[data-group]");
    for (var obi = 0; obi < optBtns.length; obi += 1) {
      optBtns[obi].addEventListener("click", function () {
        var group = this.getAttribute("data-group");
        var val = this.getAttribute("data-val");
        var cur = bus.getState();
        var nextArr = toggleInArray(cur[group], val);
        var patch = {};
        patch[group] = nextArr;
        if (group === "identities" && (val === "director_officer" || val === "split_do")) {
          var hasDoRole = hasItem(nextArr, "director_officer") || hasItem(nextArr, "split_do");
          patch.officerLifecycle = hasDoRole
            ? (cur.officerLifecycle && cur.officerLifecycle !== "none" ? cur.officerLifecycle : "active")
            : "none";
        }
        bus.setState(patch);
      });
    }

    var lifeSel = document.getElementById("wb-officer-lifecycle");
    if (lifeSel) {
      lifeSel.addEventListener("change", function () {
        bus.setState({ officerLifecycle: this.value });
      });
    }

    var concertedCtrl = document.getElementById("wb-concerted-ctrl");
    if (concertedCtrl) {
      concertedCtrl.addEventListener("change", function () {
        bus.setState({ concertedWithController: this.checked });
      });
    }

    var formerCtrl = document.getElementById("wb-former-ctrl");
    if (formerCtrl) {
      formerCtrl.addEventListener("change", function () {
        bus.setState({ formerWasController: this.checked });
      });
    }

    var preDisclosed = document.getElementById("wb-pre-disclosed");
    if (preDisclosed) {
      preDisclosed.addEventListener("change", function () {
        bus.setState({ hasPreDisclosedPlan: this.checked });
      });
    }

    var spcSel = document.getElementById("wb-special-scenario");
    if (spcSel) {
      spcSel.addEventListener("change", function () {
        bus.setState({ specialScenario: this.value });
      });
    }

    var preRatioInput = document.getElementById("wb-pre-ratio");
    var postRatioInput = document.getElementById("wb-post-ratio");
    var totalSharesInput = document.getElementById("wb-total-shares");
    if (preRatioInput) {
      preRatioInput.addEventListener("change", function () {
        bus.setState({ preRatio: this.value === "" ? null : Number(this.value) });
      });
    }
    if (postRatioInput) {
      postRatioInput.addEventListener("change", function () {
        bus.setState({ postRatio: this.value === "" ? null : Number(this.value) });
      });
    }
    if (totalSharesInput) {
      totalSharesInput.addEventListener("change", function () {
        bus.setState({ totalShares: this.value === "" ? null : Number(this.value) });
      });
    }

    var passiveCheck = document.getElementById("wb-passive-dilution");
    if (passiveCheck) {
      passiveCheck.addEventListener("change", function () {
        bus.setState({ isPassiveDilution: this.checked });
      });
    }
  }

  function renderCenterPane(evalResult) {
    var kpiStrip = document.getElementById("wb-kpi-strip");
    if (kpiStrip && evalResult && Array.isArray(evalResult.kpis)) {
      kpiStrip.innerHTML = evalResult.kpis.map(function (k) {
        return '<div class="kpi ' + escHtml(k.tone) + '"><label>' + escHtml(k.label) + '</label><strong>' + escHtml(k.value) + '</strong></div>';
      }).join("");
    }

    var stage = document.getElementById("wb-svg-stage");
    if (stage && root.FlowchartSVG) {
      root.FlowchartSVG.render(stage, evalResult, {
        selectedNodeId: bus.getSelectedNodeId(),
        onNodeSelect: function (nodeId) {
          focusNode(nodeId);
        }
      });
    }
  }

  function collectDrawerItems(nodeId, evalResult) {
    var statutes = root.STATUTES_DATA || [];
    var faqs = root.FAQ_DATA || [];
    var cases = root.CASES_DATA || [];
    var rules = root.RULES_DATA || {};

    var stepMeta = findById(rules.steps || [], nodeId);
    var sIds = stepMeta ? (stepMeta.statuteIds || []).slice() : [];
    var fIds = stepMeta ? (stepMeta.faqIds || []).slice() : [];
    var cIds = stepMeta ? (stepMeta.caseIds || []).slice() : [];

    // 针对 Step 5 子节点映射到对应 method / specialScenario
    if (nodeId === "step5_auction") {
      var mAuc = findById(rules.methods || [], "auction");
      if (mAuc) { sIds = mAuc.statuteIds.slice(); fIds = mAuc.faqIds.slice(); cIds = mAuc.caseIds.slice(); }
    } else if (nodeId === "step5_block") {
      var mBlk = findById(rules.methods || [], "block_trade");
      if (mBlk) { sIds = mBlk.statuteIds.slice(); fIds = mBlk.faqIds.slice(); cIds = mBlk.caseIds.slice(); }
    } else if (nodeId === "step5_agreement") {
      var mAgr = findById(rules.methods || [], "agreement");
      if (mAgr) { sIds = mAgr.statuteIds.slice(); fIds = mAgr.faqIds.slice(); cIds = mAgr.caseIds.slice(); }
    } else if (nodeId === "step5_special") {
      sIds = ["sse15_art21_26", "sse_star_4"];
      fIds = ["faq_19", "faq_20", "faq_21", "faq_23"];
    }

    // 融合当前评估结果命中的关联法条与问答，确保抽屉既锚定当前节点又覆盖命中规则
    if (evalResult) {
      var evS = evalResult.relatedStatuteIds || [];
      var evF = evalResult.relatedFaqIds || [];
      var evC = evalResult.relatedCaseIds || [];
      for (var i = 0; i < evS.length; i += 1) { if (sIds.indexOf(evS[i]) === -1) sIds.push(evS[i]); }
      for (var j = 0; j < evF.length; j += 1) { if (fIds.indexOf(evF[j]) === -1) fIds.push(evF[j]); }
      for (var k = 0; k < evC.length; k += 1) { if (cIds.indexOf(evC[k]) === -1) cIds.push(evC[k]); }
    }

    var matchedStatutes = [];
    for (var si = 0; si < sIds.length; si += 1) {
      var st = findById(statutes, sIds[si]);
      if (st) matchedStatutes.push(st);
    }
    var matchedFaqs = [];
    for (var fi = 0; fi < fIds.length; fi += 1) {
      var fq = findById(faqs, fIds[fi]);
      if (fq) matchedFaqs.push(fq);
    }
    var matchedCases = [];
    for (var ci = 0; ci < cases.length; ci += 1) {
      var cs = cases[ci];
      if (cIds.indexOf(cs.id) !== -1 || hasItem(cs.relatedNodeIds, nodeId)) {
        matchedCases.push(cs);
      }
    }

    return {
      nodeTitle: stepMeta ? (stepMeta.code + " · " + stepMeta.name) : nodeId,
      statutes: matchedStatutes,
      faqs: matchedFaqs,
      cases: matchedCases
    };
  }

  function renderRightPane(state, evalResult) {
    var container = document.getElementById("wb-right-body");
    var badge = document.getElementById("wb-verdict-badge");
    if (!container || !evalResult) return;

    if (badge) {
      badge.textContent = evalResult.verdictLevel.toUpperCase();
      badge.style.color = evalResult.verdictLevel === "blocked"
        ? "var(--status-block)"
        : (evalResult.verdictLevel === "conditional" ? "var(--status-warn)" : "var(--status-pass)");
    }

    var html = [];

    // 综合结论警示卡
    html.push('<div class="alert-box ' + escHtml(evalResult.verdictLevel) + '">');
    html.push('<h3>' + escHtml(evalResult.verdictTitle) + '</h3>');
    html.push('<p>' + escHtml(evalResult.verdictSummary) + '</p>');
    if (evalResult.triggeredRuleIds && evalResult.triggeredRuleIds.length > 0) {
      html.push('<div style="margin-top:6px;">' + evalResult.triggeredRuleIds.map(function (rid) {
        return '<span class="rule-id-tag">' + escHtml(rid) + '</span>';
      }).join("") + '</div>');
    }
    html.push('</div>');

    if (evalResult.triggeredRedLines.length) {
      html.push('<div class="info-block"><h4>红线与例外核查</h4><ul class="mono-list">');
      evalResult.triggeredRedLines.forEach(function (line) {
        html.push('<li>' + escHtml(line.title + line.annotation + " · " + line.summary) + '</li>');
      });
      html.push('</ul></div>');
    }

    // 刻度说预警
    if (evalResult.tickResult && (evalResult.tickResult.crossed5Marks.length > 0 || evalResult.tickResult.crossed1Marks.length > 0 || evalResult.tickResult.alerts.length > 0)) {
      var tk = evalResult.tickResult;
      html.push('<div class="info-block" style="border-color:' + (tk.mustSplitOrder ? 'var(--status-block)' : 'var(--status-warn)') + '">');
      html.push('<h4>权益变动“刻度说”联动校验 <span class="code-pill">第19号意见</span></h4>');
      html.push('<ul class="mono-list">');
      html.push('<li><span class="code-pill">REPORT</span>' + escHtml(tk.reportType) + '</li>');
      html.push('<li><span class="code-pill">HALT</span>' + escHtml(tk.haltPeriodText) + '</li>');
      for (var ai = 0; ai < tk.alerts.length; ai += 1) {
        html.push('<li style="color:#FECDD3;">' + escHtml(tk.alerts[ai]) + '</li>');
      }
      if (tk.transfereeNote) {
        html.push('<li style="color:#FDE68A;">' + escHtml(tk.transfereeNote) + '</li>');
      }
      html.push('</ul></div>');
    }

    // 关键合规执行参数
    html.push('<div class="info-block">');
    html.push('<h4>叠加执行标准与信披时间表 <span class="code-pill">就严交集</span></h4>');
    html.push('<ul class="mono-list">');
    html.push('<li><span class="code-pill">QUOTA</span>' + escHtml(evalResult.quotas.combinedExpression) + '</li>');
    html.push('<li><span class="code-pill">AGREE</span>' + escHtml(evalResult.quotas.agreementMinSingle) + '</li>');
    for (var ti = 0; ti < evalResult.timelineSteps.length; ti += 1) {
      var ts = evalResult.timelineSteps[ti];
      html.push('<li><span class="code-pill">' + escHtml(ts.phase) + '</span>' + escHtml(ts.text) + '</li>');
    }
    if (evalResult.timelineSteps.length === 0) {
      html.push('<li><span class="code-pill">DISC</span>当前无需履行《第15号》专项预披露，守通用内幕交易及公开承诺底线。</li>');
    }
    html.push('</ul></div>');

    // 科创板 / 深交所18号差异 / 实务提示
    if (evalResult.starAlerts && evalResult.starAlerts.length > 0) {
      for (var si = 0; si < evalResult.starAlerts.length; si += 1) {
        var sa = evalResult.starAlerts[si];
        html.push('<div class="szse-badge" style="border-color:rgba(56,189,248,0.45);background:rgba(56,189,248,0.1);color:#E0F2FE;">');
        html.push('<strong>[' + escHtml(sa.ruleId) + '] ' + escHtml(sa.title) + '：</strong>' + escHtml(sa.summary));
        html.push('</div>');
      }
    }

    if (state.showSzseDiff && evalResult.szseDiffs && evalResult.szseDiffs.length > 0) {
      for (var szi = 0; szi < evalResult.szseDiffs.length; szi += 1) {
        var sd = evalResult.szseDiffs[szi];
        html.push('<div class="szse-badge">');
        html.push('<strong>[深交所差异 · ' + escHtml(sd.ruleId) + '] ' + escHtml(sd.title) + '：</strong>' + escHtml(sd.summary));
        html.push('</div>');
      }
    }

    if (evalResult.practiceNotes && evalResult.practiceNotes.length > 0) {
      html.push('<div class="info-block"><h4>实务边缘口径提示</h4><ul class="mono-list">');
      for (var pni = 0; pni < evalResult.practiceNotes.length; pni += 1) {
        html.push('<li>' + escHtml(evalResult.practiceNotes[pni]) + '</li>');
      }
      html.push('</ul></div>');
    }

    // 底部三标签抽屉
    var focusedNode = bus.getSelectedNodeId() || "step1_identity";
    var drawer = collectDrawerItems(focusedNode, evalResult);

    html.push('<div class="info-block" style="margin-bottom:0;">');
    html.push('<h4>关联依据抽屉 <span class="code-pill">' + escHtml(drawer.nodeTitle) + '</span></h4>');
    html.push('<div class="drawer-tabs">');
    html.push('<button type="button" class="drawer-tab' + (activeDrawerTab === "statutes" ? ' active' : '') + '" data-dtab="statutes">法条原文 (' + drawer.statutes.length + ')</button>');
    html.push('<button type="button" class="drawer-tab' + (activeDrawerTab === "faqs" ? ' active' : '') + '" data-dtab="faqs">一本通问答 (' + drawer.faqs.length + ')</button>');
    html.push('<button type="button" class="drawer-tab' + (activeDrawerTab === "cases" ? ' active' : '') + '" data-dtab="cases">违规案例 (' + drawer.cases.length + ')</button>');
    html.push('</div>');

    if (activeDrawerTab === "statutes") {
      if (drawer.statutes.length === 0) {
        html.push('<div class="empty-placeholder">当前节点暂无直接关联法条。</div>');
      } else {
        for (var dsi = 0; dsi < drawer.statutes.length; dsi += 1) {
          var st = drawer.statutes[dsi];
          html.push('<div class="ref-card">');
          html.push('<div class="ref-card-meta">' + escHtml(st.level) + ' · ' + escHtml(st.article) + '</div>');
          html.push('<div class="ref-card-title">' + escHtml(st.law) + '</div>');
          html.push('<div class="ref-card-body">' + escHtml(st.text) + '</div>');
          html.push('</div>');
        }
      }
    } else if (activeDrawerTab === "faqs") {
      if (drawer.faqs.length === 0) {
        html.push('<div class="empty-placeholder">当前节点暂无关联实务问答。</div>');
      } else {
        for (var dfi = 0; dfi < drawer.faqs.length; dfi += 1) {
          var fq = drawer.faqs[dfi];
          html.push('<div class="ref-card">');
          html.push('<div class="ref-card-meta">一本通 Q' + fq.num + ' · ' + escHtml(fq.category) + '</div>');
          html.push('<div class="ref-card-title">' + escHtml(fq.question) + '</div>');
          html.push('<div class="ref-card-body">' + escHtml(fq.answer) + '</div>');
          html.push('</div>');
        }
      }
    } else {
      if (drawer.cases.length === 0) {
        html.push('<div class="empty-placeholder">当前节点暂未关联典型违规案例（可在 faq-cases-data.js 中 CASES_DATA 一键增补）。</div>');
      } else {
        for (var dci = 0; dci < drawer.cases.length; dci += 1) {
          var cs = drawer.cases[dci];
          html.push('<div class="ref-card">');
          html.push('<div class="ref-card-meta">' + escHtml(cs.date) + ' · ' + escHtml(cs.regulator) + '</div>');
          html.push('<div class="ref-card-title">' + escHtml(cs.title) + '</div>');
          html.push('<div class="ref-card-body">【案情】' + escHtml(cs.facts) + '\n【违规】' + escHtml(cs.violation) + '\n【处置】' + escHtml(cs.penalty) + '\n【启示】' + escHtml(cs.takeaway) + '</div>');
          html.push('</div>');
        }
      }
    }
    html.push('</div>');

    container.innerHTML = html.join("");

    var dtabs = container.querySelectorAll(".drawer-tab");
    for (var dti = 0; dti < dtabs.length; dti += 1) {
      dtabs[dti].addEventListener("click", function () {
        activeDrawerTab = this.getAttribute("data-dtab");
        renderRightPane(bus.getState(), bus.getLastEval());
      });
    }
  }

  function render(state, evalResult) {
    renderLeftPane(state, evalResult);
    renderCenterPane(evalResult);
    renderRightPane(state, evalResult);
  }

  function focusNode(nodeId) {
    if (bus) {
      bus.setSelectedNodeId(nodeId);
      renderCenterPane(bus.getLastEval());
      renderRightPane(bus.getState(), bus.getLastEval());
    }
  }

  function openPrintMemo() {
    var sheet = document.getElementById("print-memo-sheet");
    if (!sheet || !bus) return;
    var state = bus.getState();
    var ev = bus.getLastEval() || (root.RuleEngine ? root.RuleEngine.evaluate(state) : null);
    if (!ev) return;

    var statutes = root.STATUTES_DATA || [];
    var rules = root.RULES_DATA || {};
    var now = new Date();
    var today = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");

    var identityNames = (state.identities || []).map(function (id) {
      var obj = findById(rules.identities || [], id);
      return obj ? obj.label : id;
    }).join("、") || "未选择特定身份";

    var sourceNames = (state.shareSources || []).map(function (id) {
      var obj = findById(rules.shareSources || [], id);
      return obj ? obj.shortLabel : id;
    }).join("、") || "未指定";

    var html = [];
    html.push('<div class="memo-header">');
    html.push('<h1>A股上市公司股份减持合规性初步核查底稿</h1>');
    html.push('<div class="memo-meta">');
    html.push('<span><strong>核查日期：</strong>' + escHtml(today) + '</span>');
    html.push('<span><strong>适用板块：</strong>' + (state.board === "sse_star" ? "上海证券交易所科创板" : "上海证券交易所主板") + '</span>');
    html.push('<span><strong>法规基准：</strong>' + escHtml(rules.versionDate) + '（含短线交易规定、协议转让办理指引、《第15号》《第8号》指引、第19号意见及2026年7月6日主板ST 10%涨跌幅调整）</span>');
    html.push('</div>');
    html.push('<div class="memo-meta" style="margin-top:4px;">');
    html.push('<span><strong>股东身份画像：</strong>' + escHtml(identityNames) + '</span>');
    html.push('<span><strong>所持股份来源：</strong>' + escHtml(sourceNames) + '</span>');
    html.push('</div></div>');

    html.push('<div class="memo-verdict ' + escHtml(ev.verdictLevel) + '">');
    html.push('<h2>综合核查结论：' + escHtml(ev.verdictTitle) + '</h2>');
    html.push('<p>' + escHtml(ev.verdictSummary) + '</p>');
    html.push('<div style="margin-top:6px;"><strong>命中规则编号：</strong>' + (ev.triggeredRuleIds || []).map(function (r) {
      return '<span class="memo-tag">' + escHtml(r) + '</span>';
    }).join(" ") + '</div>');
    html.push('</div>');

    html.push('<div class="memo-section"><h3>一、限售期与消极禁止红线排查明细</h3>');
    if (ev.triggeredLockups.length === 0 && ev.triggeredRedLines.length === 0) {
      html.push('<p>未勾选命中法定限售期或消极禁止红线情形。</p>');
    } else {
      html.push('<table class="memo-table"><thead><tr><th style="width:120px;">Rule ID</th><th style="width:180px;">排查项</th><th>适用判定与法定例外</th></tr></thead><tbody>');
      for (var li = 0; li < ev.triggeredLockups.length; li += 1) {
        var lk = ev.triggeredLockups[li];
        html.push('<tr><td><span class="memo-tag">' + escHtml(lk.ruleId) + '</span></td><td>' + escHtml(lk.label) + '</td><td>' + escHtml(lk.desc) + '</td></tr>');
      }
      for (var ri = 0; ri < ev.triggeredRedLines.length; ri += 1) {
        var rl = ev.triggeredRedLines[ri];
        html.push('<tr><td><span class="memo-tag">' + escHtml(rl.ruleId) + '</span></td><td>' + escHtml(rl.title) + escHtml(rl.annotation) + '</td><td>' + escHtml(rl.summary + rl.exceptionText) + '</td></tr>');
      }
      html.push('</tbody></table>');
    }
    html.push('</div>');

    html.push('<div class="memo-section"><h3>二、减持渠道可行性与最严额度约束</h3>');
    html.push('<table class="memo-table"><thead><tr><th style="width:140px;">减持渠道</th><th style="width:90px;">状态</th><th>限制口径与执行说明</th></tr></thead><tbody>');
    var chKeys = Object.keys(ev.channelResults || {});
    for (var ci = 0; ci < chKeys.length; ci += 1) {
      var cr = ev.channelResults[chKeys[ci]];
      html.push('<tr><td>' + escHtml(cr.name) + '</td><td><span class="memo-tag">' + escHtml(cr.status.toUpperCase()) + '</span></td><td>' + escHtml(cr.reasons.join("；") || "按适用额度和信披要求核验") + '</td></tr>');
    }
    html.push('<tr><td>叠加最严额度</td><td><span class="memo-tag">QUOTA</span></td><td>' + escHtml(ev.quotas.combinedExpression) + '；' + escHtml(ev.quotas.agreementMinSingle) + '</td></tr>');
    html.push('</tbody></table></div>');

    html.push('<div class="memo-section"><h3>三、信息披露时间表与权益变动“刻度说”校验</h3>');
    html.push('<ul class="memo-list">');
    for (var ti = 0; ti < ev.timelineSteps.length; ti += 1) {
      var ts = ev.timelineSteps[ti];
      html.push('<li><strong>[' + escHtml(ts.phase) + ' · ' + escHtml(ts.ruleId) + ']</strong> ' + escHtml(ts.text) + '</li>');
    }
    if (ev.tickResult && ev.tickResult.alerts.length > 0) {
      for (var ai = 0; ai < ev.tickResult.alerts.length; ai += 1) {
        html.push('<li>' + escHtml(ev.tickResult.alerts[ai]) + '</li>');
      }
    }
    html.push('</ul></div>');

    if (ev.starAlerts.length > 0 || ev.szseDiffs.length > 0 || ev.practiceNotes.length > 0) {
      html.push('<div class="memo-section"><h3>四、板块差异与实务核查提示</h3><ul class="memo-list">');
      for (var si = 0; si < ev.starAlerts.length; si += 1) {
        html.push('<li><strong>[' + escHtml(ev.starAlerts[si].ruleId) + '] ' + escHtml(ev.starAlerts[si].title) + '：</strong>' + escHtml(ev.starAlerts[si].summary) + '</li>');
      }
      for (var szi = 0; szi < ev.szseDiffs.length; szi += 1) {
        html.push('<li><strong>[' + escHtml(ev.szseDiffs[szi].ruleId) + '] ' + escHtml(ev.szseDiffs[szi].title) + '：</strong>' + escHtml(ev.szseDiffs[szi].summary) + '</li>');
      }
      for (var pni = 0; pni < ev.practiceNotes.length; pni += 1) {
        html.push('<li>' + escHtml(ev.practiceNotes[pni]) + '</li>');
      }
      html.push('</ul></div>');
    }

    html.push('<div class="memo-section"><h3>五、引用核心法规依据清单</h3><ul class="memo-list">');
    var cited = ev.relatedStatuteIds || [];
    for (var sti = 0; sti < cited.length; sti += 1) {
      var st = findById(statutes, cited[sti]);
      if (st) {
        html.push('<li><strong>' + escHtml(st.law) + ' ' + escHtml(st.article) + '：</strong>' + escHtml(st.summary) + '</li>');
      }
    }
    html.push('</ul></div>');

    html.push('<div class="memo-disclaimer">特别声明：本核查底稿基于《上交所上市公司股份增减持规则理解一本通（2025年7月修订）》及截至' + escHtml(rules.versionDate) + '现行有效法律法规整理生成，对规则与情形的选取和解读均不代表、亦不能取代监管部门的正式监管政策或监管意见；正式项目实施前请结合公司章程、IPO/再融资公开承诺文件及最新交易日历由执业律师复核确认。</div>');

    sheet.innerHTML = html.join("");
    if (typeof root.print === "function") {
      root.print();
    }
  }

  function init(appBus) {
    bus = appBus;
  }

  var WorkbenchUI = {
    init: init,
    render: render,
    focusNode: focusNode,
    openPrintMemo: openPrintMemo
  };

  root.WorkbenchUI = WorkbenchUI;

  if (root.AppBus && typeof root.AppBus.registerModule === "function") {
    root.AppBus.registerModule("workbench", WorkbenchUI);
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this));
