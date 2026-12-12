/* ==========================================================================
 * Tab 4 法条原文、《一本通》33问与典型违规案例速查库 (js/ui/library-view.js)
 * 严格遵循开发方案第 3/7.6 节与 8.3 节 LibraryViewUI 接口契约
 * ========================================================================== */
(function (root, factory) {
  var exported = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  root.LibraryViewUI = exported;
  if (root.AppBus && typeof root.AppBus.registerModule === "function") {
    root.AppBus.registerModule("library", exported);
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function (root) {
  "use strict";

  var bus = null;
  var currentSource = "all";
  var currentQuery = "";
  var statuteNodeMap = null;

  var NODE_LABELS = {
    step1_identity: "01 身份识别",
    step2_lockup: "02 限售期",
    step3_sources: "03 股份来源",
    step4_prohibitions: "04 禁止红线",
    step5_auction: "5A 集中竞价",
    step5_block: "5B 大宗交易",
    step5_agreement: "5C 协议转让",
    step5_special: "5D 特殊处置",
    step5_methods: "05 额度交集",
    step6_disclosure: "06 信披与刻度说"
  };

  var SOURCE_FILTERS = [
    { id: "all", label: "全部资料" },
    { id: "faq", label: "《一本通》33问" },
    { id: "cases", label: "典型违规案例" },
    { id: "agree", label: "《协议转让办理指引》" },
    { id: "short", label: "《短线交易监管规定》" },
    { id: "sse15", label: "《上交所 15 号》" },
    { id: "sse8", label: "《上交所 8 号》" },
    { id: "csrc_reduce", label: "《减持暂行办法》" },
    { id: "csrc_do", label: "《董高持股变动规则》" },
    { id: "op19", label: "《19号意见》与《收购办法》" },
    { id: "sec_comp", label: "《证券法》《公司法》" },
    { id: "szse18", label: "《深交所 18 号》" },
    { id: "star", label: "《科创板规则》" },
    { id: "other_statutes", label: "上市/定增/重组/重整/创投" }
  ];

  var HOT_KEYWORDS = [
    "离婚",
    "ETF",
    "破发",
    "破净",
    "刻度说",
    "司法扣划",
    "员工持股计划",
    "25%",
    "提前离职",
    "竞价买入"
  ];

  function escHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escRegExp(str) {
    return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function parseKeywords(query) {
    var raw = String(query || "").trim();
    if (!raw) return [];
    return raw.split(/\s+/).filter(function (k) { return k.length > 0; });
  }

  function highlightText(text, keywords) {
    var safe = escHtml(text);
    if (!keywords || keywords.length === 0) return safe;
    var sorted = keywords.slice().sort(function (a, b) { return b.length - a.length; });
    var pattern = sorted.map(escRegExp).join("|");
    if (!pattern) return safe;
    var regex = new RegExp("(" + pattern + ")", "gi");
    return safe.replace(regex, '<mark class="hl">$1</mark>');
  }

  function addNodeRef(map, sid, nodeId) {
    if (!sid || !nodeId || !NODE_LABELS[nodeId]) return;
    if (!map[sid]) map[sid] = [];
    if (map[sid].indexOf(nodeId) === -1) {
      map[sid].push(nodeId);
    }
  }

  function buildStatuteNodeMap() {
    var map = {};
    var rules = root.RULES_DATA || {};
    var faqs = root.FAQ_DATA || [];

    var steps = rules.steps || [];
    for (var i = 0; i < steps.length; i += 1) {
      var st = steps[i];
      var sids = st.statuteIds || [];
      for (var j = 0; j < sids.length; j += 1) {
        addNodeRef(map, sids[j], st.id);
      }
    }

    var buckets = [
      { list: rules.identities || [], node: "step1_identity" },
      { list: rules.lockups || [], node: "step2_lockup" },
      { list: rules.shareSources || [], node: "step3_sources" },
      { list: rules.redLines || [], node: "step4_prohibitions" },
      { list: rules.specialScenarios || [], node: "step5_special" },
      { list: rules.starRules || [], node: "step2_lockup" },
      { list: rules.szseDiffs || [], node: "step1_identity" }
    ];
    for (var bi = 0; bi < buckets.length; bi += 1) {
      var b = buckets[bi];
      for (var itemIdx = 0; itemIdx < b.list.length; itemIdx += 1) {
        var item = b.list[itemIdx];
        var itemSids = item.statuteIds || [];
        for (var k = 0; k < itemSids.length; k += 1) {
          addNodeRef(map, itemSids[k], b.node);
        }
      }
    }

    var methods = rules.methods || [];
    var methodNodeMap = {
      auction: "step5_auction",
      block_trade: "step5_block",
      agreement: "step5_agreement",
      inquiry: "step5_special"
    };
    for (var mi = 0; mi < methods.length; mi += 1) {
      var m = methods[mi];
      var mNode = methodNodeMap[m.id] || "step5_methods";
      var mSids = m.statuteIds || [];
      for (var mk = 0; mk < mSids.length; mk += 1) {
        addNodeRef(map, mSids[mk], mNode);
      }
    }

    for (var fi = 0; fi < faqs.length; fi += 1) {
      var fq = faqs[fi];
      var fNodes = fq.relatedNodeIds || [];
      var fSids = fq.statuteIds || [];
      for (var fs = 0; fs < fSids.length; fs += 1) {
        for (var fn = 0; fn < fNodes.length; fn += 1) {
          addNodeRef(map, fSids[fs], fNodes[fn]);
        }
      }
    }

    return map;
  }

  function getStatuteSourceKey(statute) {
    var id = statute.id || "";
    if (/^(sec|comp)_/.test(id)) return "sec_comp";
    if (/^csrc_reduce_/.test(id)) return "csrc_reduce";
    if (/^csrc_do_/.test(id)) return "csrc_do";
    if (/^sse_agree_/.test(id)) return "agree";
    if (/^csrc_short_swing_/.test(id)) return "short";
    if (/^sse15_/.test(id)) return "sse15";
    if (/^sse8_/.test(id)) return "sse8";
    if (/^(csrc_op19_|acq_)/.test(id)) return "op19";
    if (/^szse18_/.test(id)) return "szse18";
    if (/^sse_star_/.test(id)) return "star";
    return "other_statutes";
  }

  function matchesAllKeywords(haystack, keywords) {
    if (!keywords || keywords.length === 0) return true;
    var lower = String(haystack || "").toLowerCase();
    for (var i = 0; i < keywords.length; i += 1) {
      if (lower.indexOf(keywords[i].toLowerCase()) === -1) {
        return false;
      }
    }
    return true;
  }

  function collectItems() {
    if (!statuteNodeMap) {
      statuteNodeMap = buildStatuteNodeMap();
    }
    var statutes = root.STATUTES_DATA || [];
    var faqs = root.FAQ_DATA || [];
    var cases = root.CASES_DATA || [];
    var keywords = parseKeywords(currentQuery);

    var results = [];

    // 1. 《一本通》33问
    if (currentSource === "all" || currentSource === "faq") {
      for (var fi = 0; fi < faqs.length; fi += 1) {
        var fq = faqs[fi];
        var fHaystack = [
          "Q" + fq.num,
          fq.category,
          fq.question,
          fq.answer,
          (fq.tags || []).join(" ")
        ].join(" ");
        if (matchesAllKeywords(fHaystack, keywords)) {
          results.push({
            kind: "faq",
            badge: "一本通 Q" + fq.num,
            meta: fq.category + (fq.statuteIds && fq.statuteIds.length ? (" · 关联法条 " + fq.statuteIds.length + " 项") : ""),
            title: fq.question,
            body: fq.answer,
            tags: fq.tags || [],
            nodeIds: (fq.relatedNodeIds || []).filter(function (nid) { return Boolean(NODE_LABELS[nid]); })
          });
        }
      }
    }

    // 2. 法规原文摘编
    if (currentSource !== "faq" && currentSource !== "cases") {
      for (var si = 0; si < statutes.length; si += 1) {
        var st = statutes[si];
        var srcKey = getStatuteSourceKey(st);
        if (currentSource !== "all" && currentSource !== srcKey) continue;
        var sHaystack = [
          st.law,
          st.article,
          st.level,
          st.summary,
          st.text,
          (st.tags || []).join(" ")
        ].join(" ");
        if (matchesAllKeywords(sHaystack, keywords)) {
          var mappedNodes = (statuteNodeMap[st.id] || ["step1_identity"]).slice(0, 3);
          results.push({
            kind: "statute",
            badge: st.level,
            meta: st.article + " · 生效/修订日期：" + (st.effectiveDate || "--"),
            title: st.law + " " + st.article,
            summary: st.summary,
            body: st.text,
            tags: st.tags || [],
            nodeIds: mappedNodes
          });
        }
      }
    }

    // 3. 典型违规案例
    if (currentSource === "all" || currentSource === "cases") {
      for (var ci = 0; ci < cases.length; ci += 1) {
        var cs = cases[ci];
        var cHaystack = [
          cs.title,
          cs.date,
          cs.regulator,
          cs.facts,
          cs.violation,
          cs.penalty,
          cs.takeaway,
          (cs.tags || []).join(" ")
        ].join(" ");
        if (matchesAllKeywords(cHaystack, keywords)) {
          results.push({
            kind: "case",
            badge: "典型违规案例",
            meta: cs.date + " · " + cs.regulator,
            title: cs.title,
            body: "【案情】" + cs.facts + "\n【违规】" + cs.violation + "\n【处置】" + cs.penalty + "\n【启示】" + cs.takeaway,
            tags: cs.tags || [],
            nodeIds: (cs.relatedNodeIds || []).filter(function (nid) { return Boolean(NODE_LABELS[nid]); })
          });
        }
      }
    }

    return {
      items: results,
      keywords: keywords,
      counts: {
        statutes: statutes.length,
        faqs: faqs.length,
        cases: cases.length
      }
    };
  }

  function renderSkeleton() {
    var host = document.getElementById("library-root");
    if (!host) return;
    host.innerHTML =
      '<section class="card">' +
        '<div class="card-hd">' +
          '<span>LAW_LIBRARY // 法规原文 · 《一本通》33问 · 典型违规案例速查库</span>' +
          '<span id="lib-stats-pill" class="code-pill">--</span>' +
        '</div>' +
        '<div class="card-bd">' +
          '<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap;">' +
            '<input id="lib-search-input" class="term-input" type="search" style="flex:1;min-width:260px;padding:8px 11px;font-size:13px;" placeholder="实时关键词检索（支持空格多词组合，如：离婚、ETF、破发、刻度说、司法扣划、员工持股计划、25%）">' +
            '<button type="button" id="lib-btn-clear" class="sec-mini-btn" style="padding:7px 12px;font-size:12px;">清空检索</button>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:10px;">' +
            '<span style="font-size:11px;color:var(--text-muted);font-family:var(--font-mono);">HOT_TAGS:</span>' +
            HOT_KEYWORDS.map(function (kw) {
              return '<button type="button" class="sec-mini-btn lib-hot-kw" data-kw="' + escHtml(kw) + '">' + escHtml(kw) + '</button>';
            }).join("") +
          '</div>' +
          '<div id="lib-source-filters" class="opt-grid" style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid var(--border-default);">' +
            SOURCE_FILTERS.map(function (sf) {
              return '<button type="button" class="opt' + (sf.id === currentSource ? ' on' : '') + '" data-src="' + escHtml(sf.id) + '">' + escHtml(sf.label) + '</button>';
            }).join("") +
          '</div>' +
          '<div id="lib-results-list"></div>' +
        '</div>' +
      '</section>';

    var searchInput = document.getElementById("lib-search-input");
    if (searchInput) {
      searchInput.value = currentQuery;
      searchInput.addEventListener("input", function () {
        currentQuery = this.value;
        renderResults();
      });
    }

    var clearBtn = document.getElementById("lib-btn-clear");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        currentQuery = "";
        currentSource = "all";
        if (searchInput) searchInput.value = "";
        syncFilterButtons();
        renderResults();
      });
    }

    var hotBtns = host.querySelectorAll(".lib-hot-kw");
    for (var hi = 0; hi < hotBtns.length; hi += 1) {
      hotBtns[hi].addEventListener("click", function () {
        currentQuery = this.getAttribute("data-kw") || "";
        if (searchInput) searchInput.value = currentQuery;
        renderResults();
      });
    }

    var filterBtns = host.querySelectorAll("#lib-source-filters .opt[data-src]");
    for (var fi = 0; fi < filterBtns.length; fi += 1) {
      filterBtns[fi].addEventListener("click", function () {
        currentSource = this.getAttribute("data-src") || "all";
        syncFilterButtons();
        renderResults();
      });
    }

    renderResults();
  }

  function syncFilterButtons() {
    var btns = document.querySelectorAll("#lib-source-filters .opt[data-src]");
    for (var i = 0; i < btns.length; i += 1) {
      var isOn = btns[i].getAttribute("data-src") === currentSource;
      btns[i].classList.toggle("on", isOn);
    }
  }

  function renderResults() {
    var listEl = document.getElementById("lib-results-list");
    var statsEl = document.getElementById("lib-stats-pill");
    if (!listEl) return;

    var data = collectItems();
    var items = data.items;
    var keywords = data.keywords;

    if (statsEl) {
      statsEl.textContent = "命中 " + items.length + " 条 / 共 " + (data.counts.statutes + data.counts.faqs + data.counts.cases) + " 条";
    }

    if (items.length === 0) {
      listEl.innerHTML = '<div class="empty-placeholder">未检索到匹配的法条、问答或案例，请更换关键词或切换“全部资料”重试。</div>';
      return;
    }

    var html = [];
    for (var i = 0; i < items.length; i += 1) {
      var it = items[i];
      var borderStyle = it.kind === "case"
        ? "border-left:3px solid var(--status-block);"
        : (it.kind === "faq" ? "border-left:3px solid var(--accent-cyan);" : "border-left:3px solid var(--status-warn);");

      html.push('<article class="ref-card" style="' + borderStyle + '">');
      html.push('<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:4px;">');
      html.push('<div class="ref-card-meta" style="margin-bottom:0;"><span class="rule-id-tag">' + escHtml(it.badge) + '</span>' + highlightText(it.meta, keywords) + '</div>');

      if (it.nodeIds && it.nodeIds.length > 0) {
        html.push('<div style="display:flex;gap:5px;flex-wrap:wrap;">');
        for (var ni = 0; ni < it.nodeIds.length; ni += 1) {
          var nid = it.nodeIds[ni];
          var nLabel = NODE_LABELS[nid] || nid;
          html.push('<button type="button" class="sec-mini-btn lib-jump-btn" data-node="' + escHtml(nid) + '" title="跳转至 Tab 1 流程图并高亮该节点">定位至 ' + escHtml(nLabel) + ' →</button>');
        }
        html.push('</div>');
      }
      html.push('</div>');

      html.push('<div class="ref-card-title" style="font-size:13px;">' + highlightText(it.title, keywords) + '</div>');
      if (it.summary) {
        html.push('<div style="font-size:12px;color:#E0F2FE;margin-bottom:4px;">【核心要点】' + highlightText(it.summary, keywords) + '</div>');
      }
      html.push('<div class="ref-card-body">' + highlightText(it.body, keywords) + '</div>');

      if (it.tags && it.tags.length > 0) {
        html.push('<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:7px;">');
        for (var ti = 0; ti < it.tags.length; ti += 1) {
          html.push('<span class="sec-mini-btn" style="cursor:default;color:var(--text-muted);">#' + highlightText(it.tags[ti], keywords) + '</span>');
        }
        html.push('</div>');
      }
      html.push('</article>');
    }

    listEl.innerHTML = html.join("");

    var jumpBtns = listEl.querySelectorAll(".lib-jump-btn[data-node]");
    for (var ji = 0; ji < jumpBtns.length; ji += 1) {
      jumpBtns[ji].addEventListener("click", function () {
        var targetNode = this.getAttribute("data-node");
        if (bus && typeof bus.jumpToNode === "function") {
          bus.jumpToNode(targetNode);
          if (typeof bus.showToast === "function") {
            bus.showToast("已定位至流程图节点：" + (NODE_LABELS[targetNode] || targetNode));
          }
        }
      });
    }
  }

  function init(appBus) {
    bus = appBus;
    renderSkeleton();
  }

  var LibraryViewUI = {
    init: init,
    render: renderResults,
    setFilter: function (sourceId) {
      currentSource = sourceId || "all";
      syncFilterButtons();
      renderResults();
    },
    setQuery: function (q) {
      currentQuery = String(q || "");
      var input = document.getElementById("lib-search-input");
      if (input) input.value = currentQuery;
      renderResults();
    },
    getMatches: function (sourceId, query) {
      var prevSource = currentSource;
      var prevQuery = currentQuery;
      if (sourceId !== undefined) currentSource = sourceId;
      if (query !== undefined) currentQuery = query;
      var res = collectItems().items;
      currentSource = prevSource;
      currentQuery = prevQuery;
      return res;
    }
  };

  return LibraryViewUI;
});
