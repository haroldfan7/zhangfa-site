/* ==========================================================================
 * 原生 SVG 交互流程图渲染引擎 (js/ui/flowchart-svg.js)
 * 严格遵循开发方案 7.5 节视觉规范与 8.3 节模块接口契约
 * 5 种状态编码：active | pass | warn | block | inactive
 * ========================================================================== */
(function (root, factory) {
  var exported = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  root.FlowchartSVG = exported;
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function () {
  "use strict";

  var SVG_NS = "http://www.w3.org/2000/svg";

  var STYLE_MAP = {
    active: {
      fill: "#132238",
      stroke: "#38BDF8",
      strokeWidth: 1.8,
      dash: "",
      opacity: 1,
      codeColor: "#38BDF8",
      titleColor: "#F8FAFC",
      subColor: "#CBD5E1",
      glow: true
    },
    pass: {
      fill: "#0F2622",
      stroke: "#34D399",
      strokeWidth: 1.5,
      dash: "",
      opacity: 1,
      codeColor: "#34D399",
      titleColor: "#ECFDF5",
      subColor: "#A7F3D0",
      glow: false
    },
    warn: {
      fill: "#251E10",
      stroke: "#FBBF24",
      strokeWidth: 1.6,
      dash: "",
      opacity: 1,
      codeColor: "#FBBF24",
      titleColor: "#FEF3C7",
      subColor: "#FDE68A",
      glow: false
    },
    block: {
      fill: "#2A121D",
      stroke: "#FB7185",
      strokeWidth: 2,
      dash: "",
      opacity: 1,
      codeColor: "#FB7185",
      titleColor: "#FFF1F2",
      subColor: "#FDA4AF",
      glow: true
    },
    inactive: {
      fill: "#0E1525",
      stroke: "#334155",
      strokeWidth: 1.1,
      dash: "4,3",
      opacity: 0.42,
      codeColor: "#64748B",
      titleColor: "#94A3B8",
      subColor: "#64748B",
      glow: false
    }
  };

  var viewState = {
    zoom: 1,
    panX: 0,
    panY: 0,
    activeOnly: false,
    dragging: false,
    startX: 0,
    startY: 0
  };

  function el(tag, attrs, textContent) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      var keys = Object.keys(attrs);
      for (var i = 0; i < keys.length; i += 1) {
        node.setAttribute(keys[i], String(attrs[keys[i]]));
      }
    }
    if (textContent !== undefined && textContent !== null) {
      node.textContent = String(textContent);
    }
    return node;
  }

  function truncate(str, maxLen) {
    var s = String(str || "");
    if (s.length <= maxLen) return s;
    return s.slice(0, maxLen - 1) + "…";
  }

  function edgeStyle(status) {
    if (status === "block") return { stroke: "#FB7185", dash: "5,3", opacity: 0.9 };
    if (status === "pass") return { stroke: "#34D399", dash: "", opacity: 0.9 };
    if (status === "warn") return { stroke: "#FBBF24", dash: "", opacity: 0.85 };
    if (status === "active") return { stroke: "#38BDF8", dash: "", opacity: 0.95 };
    return { stroke: "#334155", dash: "4,4", opacity: 0.4 };
  }

  function buildNodes(evalResult) {
    var ev = evalResult || {};
    var ns = ev.nodeStatuses || {};
    var ch = ev.channelResults || {};
    var q = ev.quotas || {};
    var ob = ev.obligations || {};
    var tk = ev.tickResult || null;

    var lockCount = (ev.triggeredLockups || []).length;
    var redCount = (ev.triggeredRedLines || []).length;

    return [
      {
        id: "step1_identity",
        x: 22, y: 28, w: 185, h: 92,
        code: "STEP_01 // IDENTITY",
        title: "主体身份识别",
        line1: ob.exemptFromGuide15 ? "非大股东/非特定股豁免轨" : "多选叠加 · 就严合并",
        line2: (ev.triggeredRuleIds || []).slice(0, 2).join(" ") || "请选择股东身份标签",
        status: ns.step1_identity || "inactive"
      },
      {
        id: "step2_lockup",
        x: 242, y: 28, w: 185, h: 92,
        code: "STEP_02 // LOCKUP",
        title: lockCount > 0 ? ("限售期拦截 (" + lockCount + "项)") : "法定/承诺限售通过",
        line1: lockCount > 0 ? "存在未届满法定或承诺锁定期" : "无IPO/定增/收购/重整锁定",
        line2: "区分仅本次股 vs 全量锁定",
        status: ns.step2_lockup || "pass"
      },
      {
        id: "step3_sources",
        x: 462, y: 28, w: 185, h: 92,
        code: "STEP_03 // SOURCES",
        title: "股份来源与扣减",
        line1: q.needsQuota90d ? "含首发前/C类受限股份" : "竞价买入/非受限来源优先",
        line2: "第27条混合持股扣减方向",
        status: ns.step3_sources || "inactive"
      },
      {
        id: "step4_prohibitions",
        x: 682, y: 28, w: 185, h: 92,
        code: "STEP_04 // REDLINES",
        title: redCount > 0 ? ("红线排查命中 (" + redCount + ")") : "消极红线排查通过",
        line1: redCount > 0 ? truncate(ev.triggeredRedLines[0].title, 18) : "无内幕/短线/窗口/破发破净",
        line2: redCount > 0 ? ("Rule: " + ev.triggeredRedLines[0].ruleId) : "全渠道红线底线清白",
        status: ns.step4_prohibitions || "pass"
      },
      {
        id: "step5_auction",
        x: 22, y: 196, w: 192, h: 94,
        code: "5A // AUCTION",
        title: "集中竞价交易",
        line1: ch.auction ? ("状态: " + ch.auction.status.toUpperCase()) : "任意连续90日 ≤ 1%",
        line2: truncate(q.auctionCap || "90日 ≤ 1% / ETF计入", 21),
        status: ns.step5_auction || "inactive"
      },
      {
        id: "step5_block",
        x: 242, y: 196, w: 192, h: 94,
        code: "5B // BLOCK TRADE",
        title: "大宗交易通道",
        line1: ch.block_trade ? ("状态: " + ch.block_trade.status.toUpperCase()) : "任意连续90日 ≤ 2%",
        line2: "受限股后续受让方锁定 6 个月",
        status: ns.step5_block || "inactive"
      },
      {
        id: "step5_agreement",
        x: 462, y: 196, w: 192, h: 94,
        code: "5C // AGREEMENT",
        title: "协议转让通道",
        line1: ch.agreement ? ch.agreement.indicator : "单方 ≥ 5% · 不受破净阻断",
        line2: "分别核查受让比例与价格下限",
        status: ns.step5_agreement || "pass"
      },
      {
        id: "step5_special",
        x: 682, y: 196, w: 185, h: 94,
        code: "5D // SPECIAL",
        title: "特殊处置 / 科创询价",
        line1: ch.inquiry && ch.inquiry.selected ? "询价转让: " + ch.inquiry.status.toUpperCase() : ns.step5_special === "warn" ? "短线交易例外待核查" : ns.step5_special === "active" ? "已启用特殊分流规则" : "常规减持（无强执/赠与）",
        line2: "司法强执/扣划/赠与/ETF/询价",
        status: ns.step5_special || "inactive"
      },
      {
        id: "step5_methods",
        x: 132, y: 356, w: 280, h: 98,
        code: "STEP_05 // QUOTA INTERSECTION",
        title: "叠加额度与方式最严交集",
        line1: truncate(q.combinedExpression || "按身份与来源合并约束", 28),
        line2: truncate(q.officerAnnualCap || "董高任期及届满6月内≤25%", 28),
        status: ns.step5_methods || "pass"
      },
      {
        id: "step6_disclosure",
        x: 472, y: 356, w: 395, h: 98,
        code: "STEP_06 // DISCLOSURE & TICK_19",
        title: "事前/事中/事后信披与刻度说",
        line1: ob.requiresPreDisclosure15TD
          ? "提前15个交易日预披露，结束后2个交易日公告结果"
          : (ob.courtForce2TDNotice ? "法院强执：收到通知后 2 交易日内披露" : "法定豁免 15 交易日预披露"),
        line2: tk && (tk.crossed5Marks.length > 0 || tk.crossed1Marks.length > 0)
          ? (tk.mustSplitOrder ? "⚠ 严禁穿透5%倍数：须前后一手(±100股)拆单停牌！" : truncate(tk.reportType, 30))
          : "第19号意见刻度说：紧盯 5% 整数倍与 1% 整数倍",
        status: ns.step6_disclosure || "warn"
      }
    ];
  }

  function render(containerEl, evalResult, options) {
    if (!containerEl) return;
    var opts = options || {};
    var selectedNodeId = opts.selectedNodeId || null;
    var onNodeSelect = typeof opts.onNodeSelect === "function" ? opts.onNodeSelect : function () {};

    containerEl.innerHTML = "";

    var nodes = buildNodes(evalResult);
    var nodeById = {};
    for (var i = 0; i < nodes.length; i += 1) {
      nodeById[nodes[i].id] = nodes[i];
    }

    var svg = el("svg", {
      viewBox: "0 0 890 482",
      width: "100%",
      height: "100%",
      xmlns: SVG_NS,
      role: "img",
      "aria-label": "A股股份减持合规判断动态流程图"
    });

    // 定义阴影/发光滤镜与箭头
    var defs = el("defs");
    var glow = el("filter", { id: "node-glow", x: "-20%", y: "-20%", width: "140%", height: "140%" });
    glow.appendChild(el("feGaussianBlur", { stdDeviation: "2.4", result: "blur" }));
    var merge = el("feMerge");
    merge.appendChild(el("feMergeNode", { in: "blur" }));
    merge.appendChild(el("feMergeNode", { in: "SourceGraphic" }));
    glow.appendChild(merge);
    defs.appendChild(glow);
    svg.appendChild(defs);

    // 可缩放与平移主图层
    var viewport = el("g", {
      id: "svg-viewport",
      transform: "translate(" + viewState.panX + "," + viewState.panY + ") scale(" + viewState.zoom + ")"
    });
    svg.appendChild(viewport);

    // 贝塞尔连线集合
    var edges = [
      { from: "step1_identity", to: "step2_lockup", d: "M 207 74 C 224 74, 224 74, 242 74", st: nodeById.step2_lockup.status },
      { from: "step2_lockup", to: "step3_sources", d: "M 427 74 C 444 74, 444 74, 462 74", st: nodeById.step3_sources.status },
      { from: "step3_sources", to: "step4_prohibitions", d: "M 647 74 C 664 74, 664 74, 682 74", st: nodeById.step4_prohibitions.status },
      // Step 4 分流至 Step 5 各渠道
      { from: "step4_prohibitions", to: "step5_auction", d: "M 774 120 C 774 162, 118 152, 118 196", st: nodeById.step5_auction.status },
      { from: "step4_prohibitions", to: "step5_block", d: "M 774 120 C 774 162, 338 152, 338 196", st: nodeById.step5_block.status },
      { from: "step4_prohibitions", to: "step5_agreement", d: "M 774 120 C 774 160, 558 156, 558 196", st: nodeById.step5_agreement.status },
      { from: "step4_prohibitions", to: "step5_special", d: "M 774 120 C 774 158, 774 165, 774 196", st: nodeById.step5_special.status },
      // Step 5 汇入 Step 5 交集汇总与 Step 6
      { from: "step5_auction", to: "step5_methods", d: "M 118 290 C 118 328, 220 326, 220 356", st: nodeById.step5_auction.status },
      { from: "step5_block", to: "step5_methods", d: "M 338 290 C 338 324, 290 324, 290 356", st: nodeById.step5_block.status },
      { from: "step5_agreement", to: "step6_disclosure", d: "M 558 290 C 558 324, 620 324, 620 356", st: nodeById.step5_agreement.status },
      { from: "step5_special", to: "step6_disclosure", d: "M 774 290 C 774 326, 740 326, 740 356", st: nodeById.step5_special.status },
      { from: "step5_methods", to: "step6_disclosure", d: "M 412 405 C 442 405, 442 405, 472 405", st: nodeById.step6_disclosure.status }
    ];

    for (var ei = 0; ei < edges.length; ei += 1) {
      var e = edges[ei];
      if (viewState.activeOnly && e.st === "inactive") continue;
      var es = edgeStyle(e.st);
      var pathAttrs = {
        d: e.d,
        stroke: es.stroke,
        "stroke-width": "2",
        fill: "none",
        opacity: es.opacity
      };
      if (es.dash) pathAttrs["stroke-dasharray"] = es.dash;
      viewport.appendChild(el("path", pathAttrs));
    }

    // 绘制节点卡片
    for (var ni = 0; ni < nodes.length; ni += 1) {
      var n = nodes[ni];
      if (viewState.activeOnly && n.status === "inactive") continue;
      var st = STYLE_MAP[n.status] || STYLE_MAP.inactive;
      var isSelected = selectedNodeId === n.id;

      var gAttrs = {
        class: "flow-node",
        "data-node-id": n.id,
        opacity: st.opacity
      };
      var g = el("g", gAttrs);

      var rectAttrs = {
        class: "node-box",
        x: n.x,
        y: n.y,
        width: n.w,
        height: n.h,
        rx: 8,
        fill: st.fill,
        stroke: isSelected ? "#38BDF8" : st.stroke,
        "stroke-width": isSelected ? "2.6" : st.strokeWidth
      };
      if (st.dash) rectAttrs["stroke-dasharray"] = st.dash;
      if (st.glow || isSelected) rectAttrs.filter = "url(#node-glow)";
      g.appendChild(el("rect", rectAttrs));

      // 状态小圆点（block 态加醒目实心红点，其余点缀）
      g.appendChild(el("circle", {
        cx: n.x + 14,
        cy: n.y + 18,
        r: n.status === "block" ? 4 : 3,
        fill: st.codeColor
      }));

      g.appendChild(el("text", {
        x: n.x + 24,
        y: n.y + 21,
        fill: st.codeColor,
        "font-size": "9.5",
        "font-family": "Consolas, ui-monospace, monospace",
        "font-weight": "700"
      }, n.code));

      g.appendChild(el("text", {
        x: n.x + 12,
        y: n.y + 44,
        fill: st.titleColor,
        "font-size": "12.5",
        "font-weight": "700"
      }, truncate(n.title, 20)));

      g.appendChild(el("text", {
        x: n.x + 12,
        y: n.y + 64,
        fill: st.subColor,
        "font-size": "10.5"
      }, n.line1));

      g.appendChild(el("text", {
        x: n.x + 12,
        y: n.y + 81,
        fill: "#94A3B8",
        "font-size": "10"
      }, n.line2));

      g.appendChild(el("title", null, n.title + "\n" + n.line1 + "\n" + n.line2));

      (function (nodeId) {
        g.addEventListener("click", function (evt) {
          evt.stopPropagation();
          onNodeSelect(nodeId);
        });
      })(n.id);

      viewport.appendChild(g);
    }

    containerEl.appendChild(svg);

    // 底部图例条
    var legend = document.createElement("div");
    legend.className = "flow-legend";
    legend.innerHTML =
      '<span class="legend-item"><i class="dot active"></i>当前激活</span>' +
      '<span class="legend-item"><i class="dot pass"></i>合规通过</span>' +
      '<span class="legend-item"><i class="dot warn"></i>附条件/信披</span>' +
      '<span class="legend-item"><i class="dot block"></i>红线阻断</span>' +
      '<span class="legend-item"><i class="dot inactive"></i>未适用</span>';
    containerEl.appendChild(legend);

    // 画布拖拽平移交互
    svg.onmousedown = function (e) {
      if (e.target && e.target.closest && e.target.closest(".flow-node")) return;
      viewState.dragging = true;
      viewState.startX = e.clientX - viewState.panX;
      viewState.startY = e.clientY - viewState.panY;
    };
    svg.onmousemove = function (e) {
      if (!viewState.dragging) return;
      viewState.panX = e.clientX - viewState.startX;
      viewState.panY = e.clientY - viewState.startY;
      viewport.setAttribute(
        "transform",
        "translate(" + viewState.panX + "," + viewState.panY + ") scale(" + viewState.zoom + ")"
      );
    };
    svg.onmouseup = function () { viewState.dragging = false; };
    svg.onmouseleave = function () { viewState.dragging = false; };
  }

  function setZoom(delta) {
    var next = Math.round((viewState.zoom + delta) * 10) / 10;
    viewState.zoom = Math.max(0.8, Math.min(1.5, next));
    return viewState.zoom;
  }

  function fitView() {
    viewState.zoom = 1;
    viewState.panX = 0;
    viewState.panY = 0;
    return viewState.zoom;
  }

  function toggleActiveOnly() {
    viewState.activeOnly = !viewState.activeOnly;
    return viewState.activeOnly;
  }

  function getViewState() {
    return {
      zoom: viewState.zoom,
      panX: viewState.panX,
      panY: viewState.panY,
      activeOnly: viewState.activeOnly
    };
  }

  return {
    render: render,
    setZoom: setZoom,
    fitView: fitView,
    toggleActiveOnly: toggleActiveOnly,
    getViewState: getViewState
  };
});
