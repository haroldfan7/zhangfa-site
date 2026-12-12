/* ==========================================================================
 * 应用总控总线、安全离线存储与剪贴板双兜底 (js/app.js)
 * 严格遵循开发方案 4.3 节、8.3 节 AppBus 接口契约及 Win11 file:// 安全兜底规范
 * ========================================================================== */
(function (root) {
  "use strict";

  var STORAGE_PREFIX = "ashare_reduction_v1_";
  var STATE_KEY = "assessment_state";

  var modules = {};
  var listeners = {};
  var activeTabId = "tab-workbench";
  var selectedNodeId = "step1_identity";
  var toastTimer = null;

  function cloneObj(obj) {
    try {
      return JSON.parse(JSON.stringify(obj));
    } catch (e) {
      return {};
    }
  }

  function getDefaultState() {
    if (Array.isArray(root.PRESETS_DATA) && root.PRESETS_DATA.length > 0 && root.PRESETS_DATA[0].state) {
      return cloneObj(root.PRESETS_DATA[0].state);
    }
    return {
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
    };
  }

  function safeStorageGet(key) {
    try {
      if (typeof root.localStorage === "undefined" || !root.localStorage) return null;
      var raw = root.localStorage.getItem(STORAGE_PREFIX + key);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      if (typeof root.localStorage === "undefined" || !root.localStorage) return false;
      root.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  var savedState = safeStorageGet(STATE_KEY);
  var currentState = savedState && Array.isArray(savedState.identities) ? savedState : getDefaultState();
  var lastEval = null;

  function showToast(msg, tone) {
    var el = document.getElementById("app-toast");
    if (!el) return;
    el.textContent = msg;
    el.className = "toast show" + (tone ? " " + tone : "");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.className = "toast";
    }, 2600);
  }

  function downloadMarkdown(filename, text) {
    try {
      var blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = filename || "减持合规初步核查底稿.md";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 500);
      showToast("已触发 Markdown 底稿文件下载");
      return true;
    } catch (e) {
      showToast("文件下载受限，请手动全选复制内容", "warn");
      return false;
    }
  }

  function fallbackExecCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      ta.style.top = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return Boolean(ok);
    } catch (e) {
      return false;
    }
  }

  function safeCopyText(text, fallbackFilename) {
    if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(text).then(function () {
        showToast("已复制合规意见至剪贴板");
        return true;
      }).catch(function () {
        if (fallbackExecCopy(text)) {
          showToast("已通过兼容通道复制至剪贴板");
          return true;
        }
        downloadMarkdown(fallbackFilename || "减持合规初步核查底稿.md", text);
        return false;
      });
    }
    if (fallbackExecCopy(text)) {
      showToast("已复制合规意见至剪贴板");
      return Promise.resolve(true);
    }
    downloadMarkdown(fallbackFilename || "减持合规初步核查底稿.md", text);
    return Promise.resolve(false);
  }

  function emit(event, payload) {
    var list = listeners[event];
    if (!Array.isArray(list)) return;
    for (var i = 0; i < list.length; i += 1) {
      try {
        list[i](payload);
      } catch (e) {
        console.error("[AppBus] 事件处理器异常:", event, e);
      }
    }
  }

  function on(event, handler) {
    if (!listeners[event]) listeners[event] = [];
    if (typeof handler === "function") listeners[event].push(handler);
  }

  function syncTopbarControls() {
    var starBtn = document.getElementById("btn-toggle-star");
    var szseBtn = document.getElementById("btn-toggle-szse");
    var badge = document.getElementById("badge-board-version");
    var isStar = currentState.board === "sse_star";

    if (starBtn) {
      starBtn.textContent = "STAR: " + (isStar ? "ON" : "OFF");
      starBtn.className = "mtag toggle-tag" + (isStar ? " star-on" : "");
    }
    if (szseBtn) {
      szseBtn.textContent = "SZSE-18 DIFF: " + (currentState.showSzseDiff ? "ON" : "OFF");
      szseBtn.className = "mtag toggle-tag" + (currentState.showSzseDiff ? " on" : "");
    }
    if (badge) {
      badge.textContent = root.RULES_DATA.versionTag.replace("MAIN", isStar ? "STAR" : "MAIN");
    }
  }

  function evaluateAndNotify() {
    if (root.RuleEngine && typeof root.RuleEngine.evaluate === "function") {
      lastEval = root.RuleEngine.evaluate(currentState);
    }
    syncTopbarControls();
    safeStorageSet(STATE_KEY, currentState);

    if (modules.workbench && typeof modules.workbench.render === "function") {
      modules.workbench.render(currentState, lastEval);
    } else {
      // PR-06 阶段工作台尚未挂载时的基础 KPI 与 SVG 流程图自洽渲染
      renderFallbackShell();
    }
    emit("stateChange", { state: getState(), evalResult: lastEval });
    return lastEval;
  }

  function renderFallbackShell() {
    if (!lastEval) return;
    var kpiStrip = document.getElementById("wb-kpi-strip");
    if (kpiStrip && Array.isArray(lastEval.kpis)) {
      kpiStrip.innerHTML = lastEval.kpis.map(function (k) {
        return '<div class="kpi ' + k.tone + '"><label>' + k.label + '</label><strong>' + k.value + '</strong></div>';
      }).join("");
    }
    var stage = document.getElementById("wb-svg-stage");
    if (stage && root.FlowchartSVG) {
      root.FlowchartSVG.render(stage, lastEval, {
        selectedNodeId: selectedNodeId,
        onNodeSelect: function (nodeId) {
          selectedNodeId = nodeId;
          renderFallbackShell();
          showToast("已选中流程节点：" + nodeId);
        }
      });
    }
  }

  function getState() {
    return cloneObj(currentState);
  }

  function setState(patch, replaceAll) {
    if (replaceAll) {
      currentState = cloneObj(patch || {});
    } else {
      var next = cloneObj(currentState);
      var keys = Object.keys(patch || {});
      for (var i = 0; i < keys.length; i += 1) {
        next[keys[i]] = patch[keys[i]];
      }
      currentState = next;
    }
    return evaluateAndNotify();
  }

  function resetState() {
    currentState = {
      board: "sse_main",
      showSzseDiff: true,
      identities: [],
      officerLifecycle: "none",
      formerWasController: false,
      lockups: [],
      shareSources: [],
      redLinesTriggered: [],
      hasPreDisclosedPlan: false,
      plannedMethods: ["auction", "block_trade", "agreement"],
      specialScenario: "none",
      isPassiveDilution: false,
      preRatio: null,
      postRatio: null,
      totalShares: 100000000
    };
    selectedNodeId = "step1_identity";
    showToast("已重置全部判断参数");
    return evaluateAndNotify();
  }

  function switchTab(tabId) {
    activeTabId = tabId;
    var tabs = document.querySelectorAll(".topbar .tab");
    for (var i = 0; i < tabs.length; i += 1) {
      var isMatch = tabs[i].getAttribute("data-tab") === tabId;
      tabs[i].classList.toggle("active", isMatch);
      tabs[i].setAttribute("aria-selected", isMatch ? "true" : "false");
    }
    var panels = document.querySelectorAll(".tab-panel");
    for (var j = 0; j < panels.length; j += 1) {
      panels[j].classList.toggle("active", panels[j].id === tabId);
    }
    emit("tabChange", tabId);
  }

  function jumpToNode(nodeId) {
    selectedNodeId = nodeId || "step1_identity";
    switchTab("tab-workbench");
    if (modules.workbench && typeof modules.workbench.focusNode === "function") {
      modules.workbench.focusNode(selectedNodeId);
    } else {
      renderFallbackShell();
    }
  }

  function registerModule(name, mod) {
    if (!name || !mod) return;
    modules[name] = mod;
    if (typeof mod.init === "function") {
      try {
        mod.init(AppBus);
      } catch (e) {
        console.error("[AppBus] 模块初始化失败:", name, e);
      }
    }
    if (name === "workbench" && lastEval && typeof mod.render === "function") {
      mod.render(currentState, lastEval);
    }
  }

  function bindGlobalEvents() {
    var tabs = document.querySelectorAll(".topbar .tab");
    for (var i = 0; i < tabs.length; i += 1) {
      tabs[i].addEventListener("click", function () {
        switchTab(this.getAttribute("data-tab"));
      });
    }

    var starBtn = document.getElementById("btn-toggle-star");
    if (starBtn) {
      starBtn.addEventListener("click", function () {
        var nextBoard = currentState.board === "sse_star" ? "sse_main" : "sse_star";
        var ids = (currentState.identities || []).slice();
        if (nextBoard === "sse_main") {
          ids = ids.filter(function (x) { return x !== "tech_core"; });
        }
        setState({ board: nextBoard, identities: ids });
        showToast(nextBoard === "sse_star" ? "已开启科创板特殊规则通道" : "已切回上交所主板基准");
      });
    }

    var szseBtn = document.getElementById("btn-toggle-szse");
    if (szseBtn) {
      szseBtn.addEventListener("click", function () {
        setState({ showSzseDiff: !currentState.showSzseDiff });
      });
    }

    var toggleLeft = document.getElementById("btn-toggle-left");
    if (toggleLeft) {
      toggleLeft.addEventListener("click", function () {
        var ws = document.getElementById("workbench-grid");
        if (!ws) return;
        var collapsed = ws.classList.toggle("left-collapsed");
        toggleLeft.classList.toggle("active", collapsed);
        toggleLeft.textContent = collapsed ? "展开参数栏" : "大屏演示";
      });
    }

    var zoomIn = document.getElementById("btn-zoom-in");
    var zoomOut = document.getElementById("btn-zoom-out");
    var zoomFit = document.getElementById("btn-zoom-fit");
    var flowMode = document.getElementById("btn-flow-mode");
    var resetAll = document.getElementById("btn-reset-all");

    function updateZoomLabel(z) {
      var lbl = document.getElementById("lbl-zoom-pct");
      if (lbl) lbl.textContent = Math.round(z * 100) + "%";
      if (modules.workbench && typeof modules.workbench.render === "function") {
        modules.workbench.render(currentState, lastEval);
      } else {
        renderFallbackShell();
      }
    }

    if (zoomIn && root.FlowchartSVG) {
      zoomIn.addEventListener("click", function () { updateZoomLabel(root.FlowchartSVG.setZoom(0.1)); });
    }
    if (zoomOut && root.FlowchartSVG) {
      zoomOut.addEventListener("click", function () { updateZoomLabel(root.FlowchartSVG.setZoom(-0.1)); });
    }
    if (zoomFit && root.FlowchartSVG) {
      zoomFit.addEventListener("click", function () { updateZoomLabel(root.FlowchartSVG.fitView()); });
    }
    if (flowMode && root.FlowchartSVG) {
      flowMode.addEventListener("click", function () {
        var activeOnly = root.FlowchartSVG.toggleActiveOnly();
        flowMode.classList.toggle("active", activeOnly);
        flowMode.textContent = activeOnly ? "仅看激活路径" : "显示全景图";
        if (modules.workbench && typeof modules.workbench.render === "function") {
          modules.workbench.render(currentState, lastEval);
        } else {
          renderFallbackShell();
        }
      });
    }
    if (resetAll) {
      resetAll.addEventListener("click", resetState);
    }

    // 底部按钮默认兜底（PR-07 WorkbenchUI 挂载后可覆盖或共用）
    var btnCopy = document.getElementById("btn-copy-md");
    var btnDownload = document.getElementById("btn-download-md");
    var btnPrint = document.getElementById("btn-print-memo");
    if (btnCopy) {
      btnCopy.addEventListener("click", function () {
        if (!root.RuleEngine) return;
        var md = root.RuleEngine.toMarkdownReport(currentState, lastEval);
        safeCopyText(md, "减持合规初步核查底稿.md");
      });
    }
    if (btnDownload) {
      btnDownload.addEventListener("click", function () {
        if (!root.RuleEngine) return;
        var md = root.RuleEngine.toMarkdownReport(currentState, lastEval);
        downloadMarkdown("减持合规初步核查底稿.md", md);
      });
    }
    if (btnPrint) {
      btnPrint.addEventListener("click", function () {
        if (modules.workbench && typeof modules.workbench.openPrintMemo === "function") {
          modules.workbench.openPrintMemo();
        } else if (typeof root.print === "function") {
          root.print();
        }
      });
    }
  }

  var AppBus = {
    registerModule: registerModule,
    switchTab: switchTab,
    jumpToNode: jumpToNode,
    getState: getState,
    setState: setState,
    resetState: resetState,
    getLastEval: function () { return lastEval; },
    getSelectedNodeId: function () { return selectedNodeId; },
    setSelectedNodeId: function (id) { selectedNodeId = id; },
    getActiveTabId: function () { return activeTabId; },
    on: on,
    emit: emit,
    safeCopyText: safeCopyText,
    downloadMarkdown: downloadMarkdown,
    safeStorageGet: safeStorageGet,
    safeStorageSet: safeStorageSet,
    showToast: showToast
  };

  root.AppBus = AppBus;

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", function () {
      bindGlobalEvents();
      evaluateAndNotify();
    });
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this));
