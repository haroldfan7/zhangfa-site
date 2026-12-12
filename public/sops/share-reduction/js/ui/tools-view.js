/* ==========================================================================
 * Tab 2（混合持股扣减 + 董高25%）& Tab 3（时间线 + 刻度说）视图 (js/ui/tools-view.js)
 * 严格遵循开发方案第 3/7.6 节与 8.3 节 ToolsViewUI 接口契约
 * ========================================================================== */
(function (root) {
  "use strict";

  var bus = null;

  function escHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtNum(n) {
    var v = Number(n) || 0;
    return v.toLocaleString("zh-CN");
  }

  function val(id) {
    var el = document.getElementById(id);
    return el ? el.value : "";
  }

  function numVal(id) {
    var v = Number(val(id));
    return isFinite(v) ? v : 0;
  }

  function checkedVal(id) {
    var el = document.getElementById(id);
    return Boolean(el && el.checked);
  }

  function renderTab2Skeleton() {
    var host = document.getElementById("tools-calc-root");
    if (!host) return;
    host.innerHTML =
      '<div class="two-col-grid">' +
        '<section class="card">' +
          '<div class="card-hd"><span>CALC_01 // 大股东/特定股东混合持股扣减测算器</span><span class="code-pill">第15号第27条</span></div>' +
          '<div class="card-bd">' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">' +
              '<button type="button" class="sec-mini-btn" id="btn-load-t02">加载 T02 股东丁(1.5%)</button>' +
              '<button type="button" class="sec-mini-btn" id="btn-load-t17">加载 T17 破净混合态</button>' +
            '</div>' +
            '<div class="form-grid">' +
              '<div class="form-field"><label>公司总股本 (A+B+H, 股)</label><input id="mix-total" class="term-input mono" type="number" min="1" value="100000000"></div>' +
              '<div class="form-field"><label>拟减持方式</label><select id="mix-method" class="term-select"><option value="auction">集中竞价交易 (90日1%)</option><option value="block_trade">大宗交易 (90日2%)</option><option value="agreement">协议转让 (单方≥5%)</option></select></div>' +
              '<div class="form-field"><label>股东合并90日已用受限额度 (股)</label><input id="mix-used" class="term-input mono" type="number" min="0" value="0"></div>' +
              '<div class="form-field"><label>本次拟减持股数 (股)</label><input id="mix-sell" class="term-input mono" type="number" min="0" value="1500000"></div>' +
              '<div class="form-field"><label>① 首发前股份 (股)</label><input id="mix-ipo" class="term-input mono" type="number" min="0" value="0"></div>' +
              '<div class="form-field"><label>② C类其他受限股 (股)</label><input id="mix-classc" class="term-input mono" type="number" min="0" value="8000000"></div>' +
              '<div class="form-field"><label>③ 参与公开发行取得股 (股)</label><input id="mix-public" class="term-input mono" type="number" min="0" value="0"></div>' +
              '<div class="form-field"><label>④ 集中竞价买入股 (股)</label><input id="mix-auc" class="term-input mono" type="number" min="0" value="2000000"></div>' +
            '</div>' +
            '<div id="mix-account-options">' +
              '<label class="check-row"><input id="mix-multi-account" type="checkbox"><span>多个普通或信用证券账户（深市含托管单元），按受限股份比例分配本账户额度</span></label>' +
              '<div id="mix-account-fields" hidden><div class="form-grid">' +
                '<div class="form-field"><label for="mix-other-restricted">其他账户受限无限售股合计 (股，必填)</label><input id="mix-other-restricted" class="term-input mono" type="number" min="0" placeholder="仅有非受限股时填 0"></div>' +
                '<div class="form-field"><label for="mix-account-used">本账户90日已用受限额度 (股)</label><input id="mix-account-used" class="term-input mono" type="number" min="0" placeholder="留空按股东合并已用扣减"></div>' +
              '</div></div>' +
            '</div>' +
            '<label class="check-row" style="margin-bottom:10px;"><input id="mix-restricted" type="checkbox"><span>当前处于破发 / 破净 / 分红不达标且无已预披露计划（屏蔽受限与公开发行股）</span></label>' +
            '<div id="mix-output"></div>' +
          '</div>' +
        '</section>' +
        '<section class="card">' +
          '<div class="card-hd"><span>CALC_02 // 董事、高管年度 25% 可转让额度测算器</span><span class="code-pill">第15号第15条</span></div>' +
          '<div class="card-bd">' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">' +
              '<button type="button" class="sec-mini-btn" id="btn-load-t18">加载 T18 (≤1000股全转)</button>' +
              '<button type="button" class="sec-mini-btn" id="btn-load-bonus">加载权益分派(10转10)</button>' +
            '</div>' +
            '<div class="form-grid">' +
              '<div class="form-field"><label>上年末持股总数 (股)</label><input id="do-last-end" class="term-input mono" type="number" min="0" value="100000"></div>' +
              '<div class="form-field"><label>除权前新增无限售股 (参与送转, 股)</label><input id="do-add-unres-before" class="term-input mono" type="number" min="0" value="0"></div>' +
              '<div class="form-field"><label>除权后新增无限售股 (不参与送转, 股)</label><input id="do-add-unres-after" class="term-input mono" type="number" min="0" value="0"></div>' +
              '<div class="form-field"><label>年内新增有限售股份 (股, 计入次年)</label><input id="do-add-res" class="term-input mono" type="number" min="0" value="50000"></div>' +
              '<div class="form-field"><label>年内权益分派送转比例 (如10转10填1)</label><input id="do-bonus" class="term-input mono" type="number" min="0" step="0.1" value="1"></div>' +
              '<div class="form-field"><label>分派除权前已减持数 (股)</label><input id="do-sold-before" class="term-input mono" type="number" min="0" value="10000"></div>' +
              '<div class="form-field"><label>分派除权后已减持数 (股)</label><input id="do-sold-after" class="term-input mono" type="number" min="0" value="5000"></div>' +
              '<div class="form-field"><label>公司总股本 (叠加大股东额度, 0不叠加)</label><input id="do-co-total" class="term-input mono" type="number" min="0" value="100000000"></div>' +
              '<div class="form-field"><label>90日内合并已用受限额度 (股)</label><input id="do-co-used" class="term-input mono" type="number" min="0" value="0"></div>' +
              '<div class="form-field"><label>叠加减持方式</label><select id="do-method" class="term-select"><option value="auction">集中竞价 (1%)</option><option value="block_trade">大宗交易 (2%)</option><option value="agreement">协议转让 (≥5%)</option></select></div>' +
            '</div>' +
            '<label class="check-row" style="margin-bottom:10px;"><input id="do-apply-90d" type="checkbox" checked><span>同时具备大股东 / 特定股东身份且减持受限股份（叠扣90日1%/2%额度）</span></label>' +
            '<div id="do-output"></div>' +
          '</div>' +
        '</section>' +
      '</div>';

    var inputs = host.querySelectorAll("input, select");
    for (var i = 0; i < inputs.length; i += 1) {
      inputs[i].addEventListener("input", computeTab2);
      inputs[i].addEventListener("change", computeTab2);
    }

    document.getElementById("btn-load-t02").addEventListener("click", function () {
      document.getElementById("mix-multi-account").checked = false;
      document.getElementById("mix-other-restricted").value = "";
      document.getElementById("mix-account-used").value = "";
      document.getElementById("mix-total").value = "100000000";
      document.getElementById("mix-method").value = "auction";
      document.getElementById("mix-used").value = "0";
      document.getElementById("mix-sell").value = "1500000";
      document.getElementById("mix-ipo").value = "0";
      document.getElementById("mix-classc").value = "8000000";
      document.getElementById("mix-public").value = "0";
      document.getElementById("mix-auc").value = "2000000";
      document.getElementById("mix-restricted").checked = false;
      computeTab2();
    });

    document.getElementById("btn-load-t17").addEventListener("click", function () {
      document.getElementById("mix-multi-account").checked = false;
      document.getElementById("mix-other-restricted").value = "";
      document.getElementById("mix-account-used").value = "";
      document.getElementById("mix-total").value = "100000000";
      document.getElementById("mix-method").value = "auction";
      document.getElementById("mix-used").value = "0";
      document.getElementById("mix-sell").value = "1500000";
      document.getElementById("mix-ipo").value = "5000000";
      document.getElementById("mix-classc").value = "0";
      document.getElementById("mix-public").value = "2000000";
      document.getElementById("mix-auc").value = "1000000";
      document.getElementById("mix-restricted").checked = true;
      computeTab2();
    });

    document.getElementById("btn-load-t18").addEventListener("click", function () {
      document.getElementById("do-last-end").value = "800";
      document.getElementById("do-add-unres-before").value = "0";
      document.getElementById("do-add-unres-after").value = "0";
      document.getElementById("do-add-res").value = "0";
      document.getElementById("do-bonus").value = "0";
      document.getElementById("do-sold-before").value = "0";
      document.getElementById("do-sold-after").value = "0";
      document.getElementById("do-co-total").value = "0";
      computeTab2();
    });

    document.getElementById("btn-load-bonus").addEventListener("click", function () {
      document.getElementById("do-last-end").value = "100000";
      document.getElementById("do-add-unres-before").value = "0";
      document.getElementById("do-add-unres-after").value = "0";
      document.getElementById("do-add-res").value = "50000";
      document.getElementById("do-bonus").value = "1";
      document.getElementById("do-sold-before").value = "10000";
      document.getElementById("do-sold-after").value = "5000";
      document.getElementById("do-co-total").value = "100000000";
      document.getElementById("do-co-used").value = "0";
      document.getElementById("do-method").value = "auction";
      computeTab2();
    });

    computeTab2();
  }

  function computeTab2() {
    var Calc = root.Calculators;
    if (!Calc) return;

    // 1. 混合持股扣减
    var ipo = numVal("mix-ipo");
    var classC = numVal("mix-classc");
    var pub = numVal("mix-public");
    var auc = numVal("mix-auc");
    var sellQty = numVal("mix-sell");
    var mixRes = Calc.calcMixedDeduction({
      totalShares: numVal("mix-total"),
      method: val("mix-method"),
      usedQuota90d: numVal("mix-used"),
      isMultiAccount: checkedVal("mix-multi-account"),
      otherAccountsRestrictedShares: val("mix-other-restricted"),
      accountUsedQuota90d: val("mix-account-used"),
      priceOrDividendRestricted: checkedVal("mix-restricted"),
      holdings: { ipo: ipo, classC: classC, publicOffer: pub, auctionBought: auc },
      sellQty: sellQty
    });

    var mixOut = document.getElementById("mix-output");
    document.getElementById("mix-account-options").hidden = mixRes.shareholderLegalQuota === null;
    document.getElementById("mix-account-fields").hidden = !checkedVal("mix-multi-account");
    if (mixOut && mixRes.allocationIncomplete) {
      mixOut.innerHTML = '<div class="alert-box blocked"><h3>待补齐多账户资料</h3><p>股东90日剩余总额度 ' +
        fmtNum(mixRes.shareholderLegalQuota) + ' 股，本账户额度待核定。</p><p>' + escHtml(mixRes.warnings[0]) + '</p></div>';
    } else if (mixOut) {
      var denom = Math.max(1, sellQty);
      var pctRes = (mixRes.deductRestricted / denom) * 100;
      var pctFree = (mixRes.deductFree / denom) * 100;
      var pctExc = (mixRes.excessQty / denom) * 100;

      var h = [];
      h.push('<div class="alert-box ' + (mixRes.isCompliant ? 'pass' : 'blocked') + '">');
      h.push('<h3>' + (mixRes.isCompliant ? '数量校验通过，其他办理条件另核' : '违规超额 / 比例不达标红牌预警') + '</h3>');
      if (mixRes.shareholderLegalQuota !== null) {
        var ratio = mixRes.accountAllocationRatio;
        h.push('<p>股东90日剩余总额度 ' + fmtNum(mixRes.shareholderLegalQuota) + ' 股' +
          (ratio === null ? '' : ' · 本账户分配可用额度 ' + fmtNum(mixRes.accountLegalQuota) +
            ' 股（占比 ' + (ratio * 100).toFixed(2) + '%）') + '</p>');
      }
      h.push('<p>扣受限股：<span class="mono">' + fmtNum(mixRes.deductRestricted) + '</span> 股 | 扣非受限股：<span class="mono">' + fmtNum(mixRes.deductFree) + '</span> 股 | 超额：<span class="mono">' + fmtNum(mixRes.excessQty) + '</span> 股</p>');
      h.push('</div>');

      h.push('<div class="stacked-bar" title="扣减构成堆叠比例条">');
      h.push('<div class="seg-restricted" style="width:' + pctRes.toFixed(2) + '%"></div>');
      h.push('<div class="seg-free" style="width:' + pctFree.toFixed(2) + '%"></div>');
      h.push('<div class="seg-excess" style="width:' + pctExc.toFixed(2) + '%"></div>');
      h.push('</div>');
      h.push('<div style="display:flex;gap:14px;font-size:11px;color:var(--text-muted);margin-bottom:8px;">');
      h.push('<span><i class="dot warn"></i> 扣受限股 ' + pctRes.toFixed(1) + '%</span>');
      h.push('<span><i class="dot pass"></i> 扣非受限股 ' + pctFree.toFixed(1) + '%</span>');
      h.push('<span><i class="dot block"></i> 违规超额 ' + pctExc.toFixed(1) + '%</span>');
      h.push('</div>');

      h.push('<table class="data-table"><thead><tr><th>股份来源</th><th>减持前</th><th>本次扣减</th><th>减持后剩余</th></tr></thead><tbody>');
      h.push('<tr><td>① 首发前股份</td><td class="num">' + fmtNum(ipo) + '</td><td class="num">' + fmtNum(mixRes.deductDetail.ipo) + '</td><td class="num">' + fmtNum(mixRes.remaining.ipo) + '</td></tr>');
      h.push('<tr><td>② C类受限股</td><td class="num">' + fmtNum(classC) + '</td><td class="num">' + fmtNum(mixRes.deductDetail.classC) + '</td><td class="num">' + fmtNum(mixRes.remaining.classC) + '</td></tr>');
      h.push('<tr><td>③ 公开发行取得</td><td class="num">' + fmtNum(pub) + '</td><td class="num">' + fmtNum(mixRes.deductDetail.publicOffer) + '</td><td class="num">' + fmtNum(mixRes.remaining.publicOffer) + '</td></tr>');
      h.push('<tr><td>④ 竞价买入股</td><td class="num">' + fmtNum(auc) + '</td><td class="num">' + fmtNum(mixRes.deductDetail.auctionBought) + '</td><td class="num">' + fmtNum(mixRes.remaining.auctionBought) + '</td></tr>');
      h.push('<tr><th>合计</th><th class="num">' + fmtNum(ipo + classC + pub + auc) + '</th><th class="num">' + fmtNum(mixRes.deductRestricted + mixRes.deductFree) + '</th><th class="num">' + fmtNum(mixRes.remaining.total) + '</th></tr>');
      h.push('</tbody></table>');

      if (mixRes.warnings.length > 0) {
        h.push('<div class="info-block" style="margin-top:10px;"><h4>合规提示与筹划</h4><ul class="mono-list">');
        for (var wi = 0; wi < mixRes.warnings.length; wi += 1) {
          h.push('<li>' + escHtml(mixRes.warnings[wi]) + '</li>');
        }
        h.push('</ul></div>');
      }
      mixOut.innerHTML = h.join("");
    }

    // 2. 董高 25% 测算
    var doRes = Calc.calcOfficerQuota({
      lastYearEndShares: numVal("do-last-end"),
      addedUnrestrictedBeforeBonus: numVal("do-add-unres-before"),
      addedUnrestrictedAfterBonus: numVal("do-add-unres-after"),
      addedRestricted: numVal("do-add-res"),
      bonusRatio: numVal("do-bonus"),
      soldBeforeBonus: numVal("do-sold-before"),
      soldAfterBonus: numVal("do-sold-after"),
      totalCompanyShares: checkedVal("do-apply-90d") ? numVal("do-co-total") : 0,
      groupUsedQuota90d: numVal("do-co-used"),
      method: val("do-method")
    });

    var doOut = document.getElementById("do-output");
    if (doOut) {
      var dh = [];
      if (doRes.excessSold) {
        dh.push('<div class="alert-box blocked"><h3>已超额减持 ' + fmtNum(doRes.excessSold) +
          ' 股，请停止减持</h3><p>全年上限 ' + fmtNum(doRes.maxSellable) + ' 股，剩余可用 0 股。</p></div>');
      }
      dh.push('<div class="kpi-strip" style="border-radius:6px;border:1px solid var(--border-default);margin-bottom:10px;">');
      dh.push('<div class="kpi"><label>当年计算基数</label><strong>' + fmtNum(doRes.baseShares) + '</strong></div>');
      dh.push('<div class="kpi ' + (doRes.isUnder1000Exempt ? 'ok' : 'warn') + '"><label>累计可转额度</label><strong>' + fmtNum(doRes.maxSellable) + '</strong></div>');
      dh.push('<div class="kpi ok"><label>剩余可减持数</label><strong>' + fmtNum(doRes.remainingSellable) + '</strong></div>');
      dh.push('<div class="kpi warn"><label>最严保守上限</label><strong>' + fmtNum(doRes.conservativeCap) + '</strong></div>');
      dh.push('</div>');

      if (doRes.isUnder1000Exempt && doRes.isCompliant) {
        dh.push('<div class="alert-box pass"><h3>命中 ≤1000 股一次全转豁免</h3><p>年初基数及新增无限售股后总基数不超过 1000 股，可一次性全部转让，不受 25% 比例限制。</p></div>');
      }

      dh.push('<div class="info-block"><h4>测算依据与分派拆解明细</h4><ul class="mono-list">');
      for (var ni = 0; ni < doRes.notes.length; ni += 1) {
        dh.push('<li>' + escHtml(doRes.notes[ni]) + '</li>');
      }
      if (doRes.notes.length === 0) {
        dh.push('<li>按《第15号》第15条：以上年末持股加年内新增无限售股为基数，当年可转让不超过25%。</li>');
      }
      dh.push('</ul></div>');
      doOut.innerHTML = dh.join("");
    }
  }

  function renderTab3Skeleton() {
    var host = document.getElementById("tools-timeline-root");
    if (!host) return;
    host.innerHTML =
      '<div class="two-col-grid">' +
        '<section class="card">' +
          '<div class="card-hd"><span>TIME_01 // 关键时间节点与窗口期冲突推算</span><span class="code-pill">2025–2027 休市表</span></div>' +
          '<div class="card-bd">' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">' +
              '<button type="button" class="sec-mini-btn" id="btn-load-t03">加载 T03 / 一本通Q2 提前离职案例</button>' +
            '</div>' +
            '<div class="form-grid">' +
              '<div class="form-field"><label>拟发布预披露公告日 (T日)</label><input id="tl-pre-date" class="term-input mono" type="date" value="2025-04-30"></div>' +
              '<div class="form-field"><label>区间内额外休市天数微调 (天)</label><input id="tl-extra-hol" class="term-input mono" type="number" min="0" max="30" value="0"></div>' +
              '<div class="form-field"><label>定期报告/业绩预告预约公告日</label><input id="tl-rep-date" class="term-input mono" type="date" value="2025-05-30"></div>' +
              '<div class="form-field"><label>报告/公告类型</label><select id="tl-rep-type" class="term-select"><option value="annual">年度报告 (前15自然日)</option><option value="semi_annual">半年度报告 (前15自然日)</option><option value="quarterly">季度报告 (前5自然日)</option><option value="forecast">业绩预告 (前5自然日)</option><option value="express">业绩快报 (前5自然日)</option></select></div>' +
              '<div class="form-field"><label>董高任职起始日</label><input id="tl-appoint" class="term-input mono" type="date" value="2025-03-01"></div>' +
              '<div class="form-field"><label>原定任期 (年)</label><input id="tl-term" class="term-input mono" type="number" min="1" max="10" value="3"></div>' +
              '<div class="form-field"><label>实际离职日期 (可选)</label><input id="tl-resign" class="term-input mono" type="date" value="2025-07-01"></div>' +
            '</div>' +
            '<div id="tl-output"></div>' +
          '</div>' +
        '</section>' +
        '<section class="card">' +
          '<div class="card-hd"><span>TICK_02 // 权益变动“刻度说”校验器</span><span class="code-pill">第19号意见 &amp; 第8号第28条</span></div>' +
          '<div class="card-bd">' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">' +
              '<button type="button" class="sec-mini-btn" id="btn-load-t05">加载 T05 (5.8%→4.9% 穿透拦截)</button>' +
              '<button type="button" class="sec-mini-btn" id="btn-load-t04">加载 T04 (8.0%→2.5% 协议跨5%)</button>' +
            '</div>' +
            '<div class="form-grid">' +
              '<div class="form-field"><label>减持前持股比例 (%)</label><input id="tk-pre" class="term-input mono" type="number" step="any" min="0" max="100" value="5.8"></div>' +
              '<div class="form-field"><label>减持后持股比例 (%)</label><input id="tk-post" class="term-input mono" type="number" step="any" min="0" max="100" value="4.9"></div>' +
              '<div class="form-field"><label>减持交易方式</label><select id="tk-method" class="term-select"><option value="auction">集中竞价交易 (二级市场)</option><option value="block_trade">大宗交易 (二级市场)</option><option value="agreement">协议转让</option></select></div>' +
              '<div class="form-field"><label>公司总股本 (计算±100股前后一手)</label><input id="tk-total" class="term-input mono" type="number" min="0" value="100000000"></div>' +
            '</div>' +
            '<label class="check-row" style="margin-bottom:10px;"><input id="tk-passive" type="checkbox"><span>因公司增发/可转债转股/减资导致被动稀释</span></label>' +
            '<div id="tk-output"></div>' +
          '</div>' +
        '</section>' +
      '</div>';

    var inputs = host.querySelectorAll("input, select");
    for (var i = 0; i < inputs.length; i += 1) {
      inputs[i].addEventListener("input", computeTab3);
      inputs[i].addEventListener("change", computeTab3);
    }

    document.getElementById("btn-load-t03").addEventListener("click", function () {
      document.getElementById("tl-pre-date").value = "2025-04-30";
      document.getElementById("tl-extra-hol").value = "0";
      document.getElementById("tl-rep-date").value = "2025-05-30";
      document.getElementById("tl-rep-type").value = "annual";
      document.getElementById("tl-appoint").value = "2025-03-01";
      document.getElementById("tl-term").value = "3";
      document.getElementById("tl-resign").value = "2025-07-01";
      computeTab3();
    });

    document.getElementById("btn-load-t05").addEventListener("click", function () {
      document.getElementById("tk-pre").value = "5.8";
      document.getElementById("tk-post").value = "4.9";
      document.getElementById("tk-method").value = "auction";
      document.getElementById("tk-total").value = "100000000";
      document.getElementById("tk-passive").checked = false;
      computeTab3();
    });

    document.getElementById("btn-load-t04").addEventListener("click", function () {
      document.getElementById("tk-pre").value = "8.0";
      document.getElementById("tk-post").value = "2.5";
      document.getElementById("tk-method").value = "agreement";
      document.getElementById("tk-total").value = "100000000";
      document.getElementById("tk-passive").checked = false;
      computeTab3();
    });

    computeTab3();
  }

  function computeTab3() {
    var Calc = root.Calculators;
    if (!Calc) return;

    // 1. 时间线推算
    var tlRes = Calc.calcTimeline({
      preDisclosureDate: val("tl-pre-date"),
      extraHolidayDays: numVal("tl-extra-hol"),
      reportDate: val("tl-rep-date"),
      reportType: val("tl-rep-type"),
      appointDate: val("tl-appoint"),
      termYears: numVal("tl-term"),
      actualResignDate: val("tl-resign")
    });

    var tlOut = document.getElementById("tl-output");
    if (tlOut) {
      var h = [];
      h.push('<div class="kpi-strip" style="border-radius:6px;border:1px solid var(--border-default);margin-bottom:10px;">');
      h.push('<div class="kpi ok"><label>最早首笔卖出(T+16)</label><strong>' + escHtml(tlRes.earliestSellDate || "--") + '</strong></div>');
      h.push('<div class="kpi warn"><label>3自然月截止日</label><strong>' + escHtml(tlRes.maxEndDate || "--") + '</strong></div>');
      h.push('<div class="kpi ' + (tlRes.resignLockEnd ? 'danger' : '') + '"><label>离职禁售至(不含当日)</label><strong>' + escHtml(tlRes.resignLockEnd || "--") + '</strong></div>');
      h.push('<div class="kpi warn"><label>25%限额守至(不含当日)</label><strong>' + escHtml(tlRes.resign25End || "--") + '</strong></div>');
      h.push('</div>');

      // 可视化时间轴色带
      h.push('<div class="timeline-track" title="安全减持窗口与窗口期禁售带示意图">');
      h.push('<div style="position:absolute;left:6%;right:14%;top:10px;height:14px;background:rgba(52,211,153,0.28);border:1px solid var(--status-pass);border-radius:3px;font-size:10px;line-height:14px;padding-left:6px;color:#ECFDF5;">减持窗口: ' + escHtml((tlRes.earliestSellDate || "") + " ~ " + (tlRes.maxEndDate || "")) + '</div>');
      if (tlRes.windowPeriods.length > 0) {
        var wp = tlRes.windowPeriods[0];
        h.push('<div style="position:absolute;left:18%;width:32%;bottom:8px;height:14px;background:rgba(251,113,133,0.3);border:1px dashed var(--status-block);border-radius:3px;font-size:10px;line-height:14px;padding-left:6px;color:#FFE4E6;">' + escHtml(wp.label + ": " + wp.start + "~" + wp.end) + '</div>');
      }
      h.push('</div>');

      h.push('<div class="info-block"><h4>时间口径与冲突校验（已计入节假日 ' + tlRes.holidayCountUsed + ' 天）</h4><ul class="mono-list">');
      if (tlRes.conflicts.length > 0) {
        for (var ci = 0; ci < tlRes.conflicts.length; ci += 1) {
          h.push('<li style="color:#FECDD3;">● ' + escHtml(tlRes.conflicts[ci].message) + '</li>');
        }
      } else {
        h.push('<li style="color:#A7F3D0;">当前推算区间与所设定期报告窗口期及离职禁售期无冲突。</li>');
      }
      h.push('<li>说明：预披露15日与变动申报2日均为<strong>交易日</strong>；窗口期15日/5日与3个自然月区间为<strong>自然日</strong>（遇长假或推迟预约请以交易所公告系统为准）。</li>');
      if (tlRes.calendarWarning) {
        h.push('<li style="color:#FDE68A;">⚠ ' + escHtml(tlRes.calendarWarning) + '</li>');
      }
      h.push('</ul></div>');
      tlOut.innerHTML = h.join("");
    }

    // 2. 刻度说校验
    var preR = numVal("tk-pre");
    var postR = numVal("tk-post");
    var tkRes = Calc.checkTickRule({
      preRatio: preR,
      postRatio: postR,
      method: val("tk-method"),
      isPassiveDilution: checkedVal("tk-passive"),
      totalShares: numVal("tk-total")
    });

    var tkOut = document.getElementById("tk-output");
    if (tkOut) {
      var th = [];
      // 0% - 30% 刻度尺
      th.push('<div class="tick-ruler">');
      for (var mark = 0; mark <= 30; mark += 1) {
        var leftPct = (mark / 30) * 94 + 3;
        var isMajor = mark % 5 === 0;
        var isHit = tkRes.crossed5Marks.indexOf(mark) !== -1 || tkRes.crossed1Marks.indexOf(mark) !== -1;
        if (!isMajor && !isHit) continue;
        th.push('<div class="tick-mark' + (isMajor ? ' major' : '') + (isHit ? ' hit' : '') + '" style="left:' + leftPct.toFixed(1) + '%"></div>');
        th.push('<div class="tick-label" style="left:' + leftPct.toFixed(1) + '%;color:' + (isHit ? 'var(--status-block)' : 'var(--text-muted)') + '">' + mark + '%</div>');
      }
      // 高亮减持区间条
      var minR = Math.max(0, Math.min(30, postR));
      var maxR = Math.max(0, Math.min(30, preR));
      var barLeft = (minR / 30) * 94 + 3;
      var barWidth = Math.max(0.5, ((maxR - minR) / 30) * 94);
      th.push('<div style="position:absolute;left:' + barLeft.toFixed(1) + '%;width:' + barWidth.toFixed(1) + '%;bottom:6px;height:10px;background:rgba(56,189,248,0.45);border:1px solid var(--accent-cyan);border-radius:3px;"></div>');
      th.push('</div>');

      var boxClass = tkRes.mustSplitOrder ? "blocked" : (tkRes.mustHalt || tkRes.crossed1Marks.length > 0 ? "conditional" : "pass");
      th.push('<div class="alert-box ' + boxClass + '">');
      th.push('<h3>' + (tkRes.mustSplitOrder ? '拦截警告：严禁二级市场直接穿透 5% 整数倍刻度！' : escHtml(tkRes.reportType)) + '</h3>');
      th.push('<p>' + escHtml(tkRes.haltPeriodText) + '</p>');
      th.push('</div>');

      th.push('<div class="info-block"><h4>刻度触发明细与前后一手容差（±' + tkRes.oneLotToleranceShares + '股）</h4><ul class="mono-list">');
      th.push('<li><span class="code-pill">5%_MARKS</span>触及/跨越 5% 倍数：' + (tkRes.crossed5Marks.length ? tkRes.crossed5Marks.join("%, ") + "%" : "无") + '</li>');
      th.push('<li><span class="code-pill">1%_MARKS</span>触及 1% 整数倍（≥5%区）：' + (tkRes.crossed1Marks.length ? tkRes.crossed1Marks.join("%, ") + "%" : "无") + '</li>');
      th.push('<li><span class="code-pill">REPORT</span>' + escHtml(tkRes.reportType) + '</li>');
      for (var si = 0; si < tkRes.splitStops.length; si += 1) {
        var sp = tkRes.splitStops[si];
        if (sp.targetSharesAtStop !== null) {
          th.push('<li><span class="code-pill">STOP_' + sp.mark + '%</span>须在持股 ' + fmtNum(sp.minSharesWithOneLot) + ' ～ ' + fmtNum(sp.maxSharesWithOneLot) + ' 股内暂停买卖并披露</li>');
        }
      }
      if (tkRes.transfereeNote) {
        th.push('<li style="color:#FDE68A;">' + escHtml(tkRes.transfereeNote) + '</li>');
      }
      for (var ai = 0; ai < tkRes.alerts.length; ai += 1) {
        th.push('<li style="color:#FECDD3;">' + escHtml(tkRes.alerts[ai]) + '</li>');
      }
      th.push('</ul></div>');
      tkOut.innerHTML = th.join("");
    }
  }

  function init(appBus) {
    bus = appBus;
    renderTab2Skeleton();
    renderTab3Skeleton();
  }

  var ToolsViewUI = {
    init: init,
    recalculate: function () {
      computeTab2();
      computeTab3();
    }
  };

  root.ToolsViewUI = ToolsViewUI;

  if (root.AppBus && typeof root.AppBus.registerModule === "function") {
    root.AppBus.registerModule("tools", ToolsViewUI);
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this));
