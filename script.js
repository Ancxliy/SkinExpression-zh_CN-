(function () {
  var FOLDER = 'textures/entity/totem [ Skin Player ] By Ancxliy/';
  var $ = function (id) { return document.getElementById(id); };
  var packFile = null, prefix = '', existing = { alex: null, steve: null };
  var pending = null, target = null, repl = { alex: null, steve: null };
  var LABEL = { alex: 'Alex', steve: 'Steve' };
  var mode = 'photo', X = { img: null, name: '', pending: null, n: 0, raf: 0, backEdit: {}, lidManual: false, tool: 'paint', sub: 'Alis', lastBack: null };
  function cur() { return mode === 'expr' ? X.pending : pending; }

  function setStatus(el, msg, kind) { el.textContent = msg || ''; el.className = 'status' + (kind ? ' ' + kind : ''); }
  function fmtSize(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function hasPack() { return !!packFile; }

  function refresh() {
    var any = !!(repl.alex || repl.steve);
    $('buildBtn').disabled = !(hasPack() && any);
    $('addBtn').disabled = !(cur() && target);
    var note = $('targetNote');
    if (target) {
      note.textContent = '将保存为 ' + target + '.png，位置：' + (prefix + FOLDER);
    } else {
      note.textContent = '请选择 Alex 或 Steve。';
    }
  }

  function renderQueue() {
    var ul = $('queue');
    ul.textContent = '';
    ['alex', 'steve'].forEach(function (k) {
      var li = document.createElement('li');
      var th = document.createElement('div'); th.className = 'thumb';
      var main = document.createElement('div'); main.className = 'q-main';
      var b = document.createElement('b'); b.textContent = LABEL[k];
      var s = document.createElement('span');
      li.appendChild(th); li.appendChild(main); main.appendChild(b); main.appendChild(s);
      if (repl[k]) {
        var im = document.createElement('img'); im.src = repl[k].url; im.alt = '预览 ' + LABEL[k]; th.appendChild(im);
        s.textContent = repl[k].srcName + ' \u2192 ' + k + '.png (' + repl[k].w + '\u00d7' + repl[k].h + ')';
        var rm = document.createElement('button'); rm.type = 'button'; rm.className = 'ghost'; rm.textContent = '删除';
        rm.addEventListener('click', function () { URL.revokeObjectURL(repl[k].url); repl[k] = null; renderQueue(); refresh(); });
        li.appendChild(rm);
      } else {
        th.className = 'thumb empty'; th.textContent = '\u2014';
        s.textContent = '不替换，继续使用原文件';
      }
      ul.appendChild(li);
    });
  }

  function findPath(zip, name) {
    var want = (prefix + FOLDER + name).toLowerCase(), hit = null;
    zip.forEach(function (p, f) { if (!f.dir && p.toLowerCase() === want) hit = p; });
    return hit;
  }

  async function loadPack(file) {
    setStatus($('packStatus'), '正在读取 ' + file.name + '\u2026');
    try {
      if (!window.JSZip) throw new Error('zip 库加载失败。请检查网络连接后重新加载页面。');
      var zip = await JSZip.loadAsync(file);
      var manifests = Object.keys(zip.files).filter(function (n) { return /(^|\/)manifest\.json$/i.test(n); });
      if (!manifests.length) throw new Error('未找到 manifest.json，这似乎不是 mcpack 文件。');
      manifests.sort(function (a, b) { return a.length - b.length; });
      prefix = manifests[0].slice(0, manifests[0].length - 'manifest.json'.length);
      packFile = file;
      existing.alex = findPath(zip, 'alex.png');
      existing.steve = findPath(zip, 'steve.png');
      var title = '';
      try { var m = JSON.parse(await zip.file(manifests[0]).async('string')); title = m.header && m.header.name ? m.header.name : ''; } catch (e) {}
      $('packName').textContent = (title ? title + ' \u2022 ' : '') + file.name + ' (' + fmtSize(file.size) + ')';
      $('folderShown').textContent = prefix + FOLDER;
      $('alexState').textContent = existing.alex ? 'alex.png 已存在，将被覆盖' : 'alex.png 不存在，将新建';
      $('steveState').textContent = existing.steve ? 'steve.png 已存在，将被覆盖' : 'steve.png 不存在，将新建';
      $('packInfo').hidden = false;
      setStatus($('packStatus'), '资源包读取成功。', 'ok');
    } catch (err) {
      packFile = null;
      $('packInfo').hidden = true;
      $('packName').textContent = '尚未选择文件';
      setStatus($('packStatus'), '打开文件失败：' + (err && err.message ? err.message : err), 'err');
    }
    refresh();
  }

  function toPng(file) {
    return new Promise(function (resolve, reject) {
      var u = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        var ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(u);
        c.toBlob(function (b) { b ? resolve({ blob: b, w: c.width, h: c.height }) : reject(new Error('转换为 PNG 失败。')); }, 'image/png');
      };
      img.onerror = function () { URL.revokeObjectURL(u); reject(new Error('无法将此文件作为图片读取。')); };
      img.src = u;
    });
  }

  async function loadPhoto(file) {
    try {
      var r = await toPng(file);
      if (pending) URL.revokeObjectURL(pending.url);
      pending = { blob: r.blob, w: r.w, h: r.h, srcName: file.name, url: URL.createObjectURL(r.blob) };
      var t = $('thumb'); t.className = 'thumb'; t.textContent = '';
      var im = document.createElement('img'); im.src = pending.url; im.alt = '照片预览'; t.appendChild(im);
      $('imgName').textContent = file.name;
      $('imgDims').textContent = r.w + ' \u00d7 ' + r.h + ' px \u2022 PNG';
    } catch (err) {
      pending = null;
      $('imgDims').textContent = err.message;
    }
    refresh();
  }

  function bindDrop(zoneId, input, handler) {
    var z = $(zoneId);
    ['dragenter', 'dragover'].forEach(function (e) { z.addEventListener(e, function (ev) { ev.preventDefault(); z.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (e) { z.addEventListener(e, function (ev) { ev.preventDefault(); z.classList.remove('over'); }); });
    z.addEventListener('drop', function (ev) { var f = ev.dataTransfer && ev.dataTransfer.files[0]; if (f) handler(f); });
    $(input).addEventListener('change', function (ev) { var f = ev.target.files[0]; if (f) handler(f); });
  }
  bindDrop('packDrop', 'packIn', loadPack);
  bindDrop('imgDrop', 'imgIn', loadPhoto);

  document.querySelectorAll('input[name="target"]').forEach(function (r) {
    r.addEventListener('change', function () { target = r.value; refresh(); });
  });

  $('addBtn').addEventListener('click', function () {
    var item = cur();
    if (!item || !target) return;
    if (repl[target]) URL.revokeObjectURL(repl[target].url);
    repl[target] = item;
    target = null;
    document.querySelectorAll('input[name="target"]').forEach(function (r) { r.checked = false; });
    if (mode === 'photo') {
      pending = null;
      $('imgIn').value = '';
      var t = $('thumb'); t.className = 'thumb empty'; t.textContent = '尚未选择照片';
      $('imgName').textContent = 'PNG、JPG 或 WebP';
      $('imgDims').textContent = '';
    } else {
      X.pending = null;
      exprRender();
    }
    renderQueue(); refresh();
  });

  async function deliver(blob, base) {
    var dl = null;
    try { if (window.claude && window.claude.use) dl = await window.claude.use('downloads'); } catch (e) { dl = null; }
    if (dl && dl.save) {
      await dl.save({ filename: base + '.zip', data: blob });
      return 'zip';
    }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = base + '.mcpack';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 20000);
    return 'mcpack';
  }

  $('buildBtn').addEventListener('click', async function () {
    var st = $('buildStatus'), bar = $('bar'), fill = $('barFill'), btn = $('buildBtn');
    btn.disabled = true; bar.hidden = false; fill.style.width = '0';
    setStatus(st, '正在生成资源包\u2026');
    try {
      var zip = await JSZip.loadAsync(packFile);
      ['alex', 'steve'].forEach(function (k) {
        if (repl[k]) zip.file(findPath(zip, k + '.png') || (prefix + FOLDER + k + '.png'), repl[k].blob);
      });
      var out = await zip.generateAsync(
        { type: 'blob', compression: 'DEFLATE', mimeType: 'application/octet-stream' },
        function (m) { fill.style.width = m.percent.toFixed(0) + '%'; }
      );
      var base = packFile.name.replace(/\.[^.]+$/, '') + '-edit';
      var kind = await deliver(out, base);
      setStatus(st, kind === 'zip'
        ? '已保存为 ' + base + '.zip。在 Minecraft 中打开前，请将扩展名改为 .mcpack。'
        : '完成。文件 ' + base + '.mcpack 已下载。', 'ok');
    } catch (err) {
      var code = err && err.code;
      var msg = code === 'declined' ? '下载已取消。'
        : code === 'host_unavailable' ? '此应用无法保存文件。请在浏览器或电脑上打开本页面。'
        : '生成资源包失败：' + (err && err.message ? err.message : err);
      setStatus(st, msg, 'err');
    }
    bar.hidden = true;
    refresh();
  });

  var EYES = {"1x1":[[2,4,1,1,42,16],[2,5,1,1,42,17],[1,4,1,1,42,18],[1,5,1,1,42,19],[5,4,1,1,43,16],[5,5,1,1,43,17],[6,4,1,1,43,18],[6,5,1,1,43,19]],"1x2":[[1,3,1,2,2,18],[1,4,1,2,52,16],[1,5,1,2,54,16],[6,3,1,2,3,18],[6,4,1,2,53,16],[6,5,1,2,55,16]],"2x1":[[2,2,1,1,18,32],[2,3,1,1,18,33],[2,4,1,1,16,35],[2,5,1,1,18,35],[2,6,1,1,40,32],[5,2,1,1,19,32],[5,3,1,1,19,33],[5,4,1,1,17,35],[5,5,1,1,19,35],[5,6,1,1,41,32]],"2x3":[[2,3,1,2,0,16],[2,4,1,2,0,18],[2,5,1,2,2,16],[5,3,1,2,1,16],[5,4,1,2,1,18],[5,5,1,2,3,16]],"3x1":[[2,4,1,1,18,16],[2,5,1,1,18,17],[5,4,1,1,19,16],[5,5,1,1,19,17]],"middle_3x1":[[1,4,1,1,18,18],[1,5,1,1,18,19],[6,4,1,1,19,18],[6,5,1,1,19,19]],"3x2":[[1,3,2,2,0,32],[1,4,2,2,0,34],[1,5,2,2,36,32],[5,3,2,2,2,32],[5,4,2,2,2,34],[5,5,2,2,38,32]]};
  var BROWS = {"monobrow":[[[1,1,3,1,12,16],[4,1,3,1,15,16]],[[1,2,3,1,12,17],[4,2,3,1,15,17]],[[1,3,3,1,12,18],[4,3,3,1,15,18]],[[1,4,3,1,12,19],[4,4,3,1,15,19]],[[1,5,3,1,36,16],[4,5,3,1,39,16]]],"2x1":[[[1,1,2,1,52,18],[5,1,2,1,54,18]],[[1,2,2,1,52,19],[5,2,2,1,54,19]],[[1,3,2,1,12,34],[5,3,2,1,14,34]],[[1,4,2,1,12,35],[5,4,2,1,14,35]],[[1,5,2,1,16,34],[5,5,2,1,18,34]]],"3x1":[[[0,1,3,1,36,17],[5,1,3,1,39,17]],[[0,2,3,1,36,18],[5,2,3,1,39,18]],[[0,3,3,1,36,19],[5,3,3,1,39,19]],[[0,4,3,1,12,32],[5,4,3,1,15,32]],[[0,5,3,1,12,33],[5,5,3,1,15,33]]]};
  var EYE_OPTS = [['1x1', '1x1（点状）'], ['1x2', '1x2'], ['2x1', '2x1'], ['2x3', '2x3'], ['3x1', '3x1'], ['middle_3x1', '3x1 居中'], ['3x2', '3x2']];
  var BROW_OPTS = [['none', '无动态眉毛'], ['monobrow', '一字眉（连眉）'], ['2x1', '2x1'], ['3x1', '3x1']];
  var NOSCLERA = { '1x1': 1, '1x2': 1 };
  var HAS_LID = { '2x3': 1, '3x2': 1 };
  var FACE = { x: 8, y: 8, back: [24, 0], blink: [0, 0] };

  function addOpts(sel, list) { list.forEach(function (o) { var op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; sel.appendChild(op); }); }
  addOpts($('eyeType'), EYE_OPTS);
  $('eyeType').value = '2x1';
  addOpts($('browType'), BROW_OPTS);
  $('browType').value = '2x1';

  function darken(c) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0;
    if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
    var sat = Math.min(1, (mx ? d / mx : 0) * 1.028), v = mx * 0.88;
    var cc = v * sat, xx = cc * (1 - Math.abs((h / 60) % 2 - 1)), m = v - cc, o;
    if (h < 60) o = [cc, xx, 0]; else if (h < 120) o = [xx, cc, 0]; else if (h < 180) o = [0, cc, xx];
    else if (h < 240) o = [0, xx, cc]; else if (h < 300) o = [xx, 0, cc]; else o = [cc, 0, xx];
    return [Math.round((o[0] + m) * 255), Math.round((o[1] + m) * 255), Math.round((o[2] + m) * 255), 255];
  }
  function hex(c) { return '#' + [c[0], c[1], c[2]].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); }
  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255]; }
  function luma(c) { return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; }
  function nearWhite(c) { return c[0] > 225 && c[1] > 225 && c[2] > 225; }
  function cellsOf(cb) { var out = []; for (var i = 0; i < cb[2]; i++) for (var j = 0; j < cb[3]; j++) out.push([cb[0] + i, cb[1] + j]); return out; }

  function faceCells() {
    var d = X.img.data, out = [];
    for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) {
      var i = ((FACE.y + y) * 64 + FACE.x + x) * 4;
      out.push([d[i], d[i + 1], d[i + 2], d[i + 3]]);
    }
    return out;
  }
  function variantsOf(et) { var a = EYES[et], n = a.length / 2, v = []; for (var i = 0; i < n; i++) v.push([a[i], a[i + n]]); return v; }

  function dist(a, b) { return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); }
  function marked(face, c, r) {
    var px = face[r * 8 + c];
    if (!px || px[3] === 0) return false;
    return Math.min(dist(px, face[r * 8 + 3]), dist(px, face[r * 8 + 4])) > 40;
  }

  function browScore(face, cells) {
    var groups = [];
    cells.forEach(function (p) {
      if (!marked(face, p[0], p[1])) return;
      var px = face[p[1] * 8 + p[0]], g = null;
      groups.forEach(function (x) { if (!g && dist(x.c, px) <= 25) g = x; });
      if (g) g.n++; else groups.push({ c: px, n: 1 });
    });
    var best = null;
    groups.forEach(function (x) { if (!best || x.n > best.n) best = x; });
    return best || { n: 0, c: null };
  }
  function detectBrow(bt, face) {
    var list = BROWS[bt], best = -1, bestN = 0, color = null;
    if (!list) return null;
    list.forEach(function (cubes, i) {
      var cells = []; cubes.forEach(function (cb) { cells = cells.concat(cellsOf(cb)); });
      var sc = browScore(face, cells);
      if (sc.n > bestN) { bestN = sc.n; best = i; color = sc.c; }
    });
    return best < 0 || bestN < 2 ? null : { idx: best, color: color, row: list[best][0][1] };
  }
  function autoVariant(et, face) {
    var vs = variantsOf(et), bt = $('browType').value;
    var br = detectBrow(bt === 'none' ? '2x1' : bt, face);
    var browRow = br ? br.row : -1;
    var best = 0, bestN = -1, bestRow = 99;
    vs.forEach(function (v, i) {
      var n = 0, rmin = 9;
      v.forEach(function (cb) { cellsOf(cb).forEach(function (p) { rmin = Math.min(rmin, p[1]); if (p[1] > browRow && marked(face, p[0], p[1])) n++; }); });
      if (n > bestN || (n === bestN && rmin < bestRow)) { bestN = n; best = i; bestRow = rmin; }
    });
    return best;
  }
  function eyeUnion(et, vi) {
    var u = {}, rMin = 9, rMax = -1;
    variantsOf(et)[vi].forEach(function (cb) { cellsOf(cb).forEach(function (p) { u[p[1] * 8 + p[0]] = 1; rMin = Math.min(rMin, p[1]); rMax = Math.max(rMax, p[1]); }); });
    return { set: u, rMin: rMin, rMax: rMax, cubes: variantsOf(et)[vi] };
  }
  function darkest(list, fallback) {
    var best = null;
    list.forEach(function (c) { if (c[3] > 0 && (!best || luma(c) < luma(best))) best = c; });
    return best || fallback;
  }
  function defaultBrowPos(un) { return Math.min(5, Math.max(1, un.rMin - 1)); }

  function exprDefaults() {
    var face = faceCells(), et = $('eyeType').value, bt = $('browType').value;
    X.eyeModel = autoVariant(et, face);
    X.skin = centerSkin(face, null);
    applyBrowDefaults(face, et, bt);
  }
  function applyBrowDefaults(face, et, bt) {
    var br = bt === 'none' ? null : detectBrow(bt, face);
    var un = eyeUnion(et, X.eyeModel);
    if (br) { X.browModel = br.idx; $('cBrow').value = hex(br.color); }
    else {
      X.browModel = defaultBrowPos(un) - 1;
      var bp = defaultBrowPos(un), rowCells = [];
      for (var c = 1; c <= 6; c++) rowCells.push(face[bp * 8 + c]);
      $('cBrow').value = hex(darkest(rowCells, [59, 42, 26, 255]));
    }
  }

  function centerSkin(face, browCubes) {
    var row = -1, cols = {};
    if (browCubes) browCubes.forEach(function (cb) { row = cb[1]; cellsOf(cb).forEach(function (p) { cols[p[0]] = 1; }); });
    else { var br = detectBrow('2x1', face); if (br) { row = br.row; BROWS['2x1'][br.idx].forEach(function (cb) { cellsOf(cb).forEach(function (p) { cols[p[0]] = 1; }); }); } }
    if (row >= 0) {
      var order = [3, 4, 2, 5];
      for (var i = 0; i < order.length; i++) { var px = face[row * 8 + order[i]]; if (!cols[order[i]] && px[3] > 0) return px.slice(); }
    }
    return [224, 172, 140, 255];
  }

  var C_EYE = '#3c78ff', C_BROW = '#ff8c00';

  function drawMini(cv, face, cells, color) {
    var ctx = cv.getContext('2d'), hl = {};
    cells.forEach(function (p) { hl[p[1] * 8 + p[0]] = 1; });
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 64, 64);
    for (var i = 0; i < 64; i++) {
      var c = face[i], x = (i % 8) * 8, y = Math.floor(i / 8) * 8;
      if (hl[i]) { ctx.globalAlpha = 1; ctx.fillStyle = color; }
      else { ctx.globalAlpha = 0.5 * c[3] / 255; ctx.fillStyle = 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }
      ctx.fillRect(x, y, 8, 8);
    }
    ctx.globalAlpha = 1;
  }
  function modelButton(box, idx, label, note, selected, onPick, draw) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'model';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', selected ? 'true' : 'false');
    var cv = document.createElement('canvas'); cv.className = 'px'; cv.width = 64; cv.height = 64;
    var t = document.createElement('span'); t.textContent = label;
    var sm = document.createElement('small'); sm.textContent = note || '';
    b.appendChild(cv); b.appendChild(t); b.appendChild(sm);
    draw(cv);
    b.addEventListener('click', function () {
      Array.prototype.forEach.call(box.children, function (el, k) { el.setAttribute('aria-checked', k === idx ? 'true' : 'false'); });
      onPick(idx);
    });
    box.appendChild(b);
  }
  function buildModels() {
    if (!X.img) return;
    var face = faceCells(), et = $('eyeType').value, bt = $('browType').value;
    var vs = variantsOf(et), auto = autoVariant(et, face);
    if (X.eyeModel >= vs.length) X.eyeModel = auto;
    var eb = $('eyeModels'); eb.textContent = '';
    $('eyeModelNote').textContent = '（共 ' + vs.length + ' 种，请选择与你皮肤中瞳孔位置相同的一项）';
    vs.forEach(function (v, i) {
      modelButton(eb, i, '样式 ' + (i + 1), i === auto ? '已检测到' : '', i === X.eyeModel,
        function (k) { X.eyeModel = k; exprSchedule(); },
        function (cv) { var cells = Object.keys(eyeUnion(et, i).set).map(function (k) { return [k % 8, Math.floor(k / 8)]; }); drawMini(cv, face, cells, C_EYE); });
    });
    var brows = bt === 'none' ? null : BROWS[bt];
    $('browBlock').hidden = !brows;
    var bb = $('browModels'); bb.textContent = '';
    if (!brows) return;
    $('browModelNote').textContent = '（共 ' + brows.length + ' 种，请选择你皮肤中的眉毛行）';
    if (X.browModel >= brows.length) X.browModel = 0;
    brows.forEach(function (pos, i) {
      modelButton(bb, i, '样式 ' + (i + 1), '', i === X.browModel,
        function (k) { X.browModel = k; exprSchedule(); },
        function (cv) { var cells = []; pos.forEach(function (cb) { cells = cells.concat(cellsOf(cb)); }); drawMini(cv, face, cells, C_BROW); });
    });
  }

  function drawFace(id, cells, hl) {
    var cv = $(id), ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 128, 128);
    for (var i = 0; i < 64; i++) {
      var c = cells[i], x = (i % 8) * 16, y = Math.floor(i / 8) * 16;
      if (hl && hl[i]) { ctx.globalAlpha = 1; ctx.fillStyle = hl[i]; }
      else { ctx.globalAlpha = (hl ? 0.5 : 1) * c[3] / 255; ctx.fillStyle = 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }
      ctx.fillRect(x, y, 16, 16);
    }
    ctx.globalAlpha = 1;
  }

  function exprRender() {
    if (!X.img) return;
    var face = faceCells();

    var skinAuto = centerSkin(face, browCubes);
    var skin = [0, 0, 0, 255], sc = [255, 255, 255, 255];
    var bc = rgb($('cBrow').value);
    var et = $('eyeType').value, bt = $('browType').value;
    var un = eyeUnion(et, X.eyeModel);
    var brows = bt === 'none' ? null : BROWS[bt];
    var bp = X.browModel + 1;
    var browCubes = brows && brows[bp - 1] ? brows[bp - 1] : null;
    var browColor = bc;

    function skinLike(c) {
      if (c[3] === 0) return true;
      var d = Math.abs(c[0] - skinAuto[0]) + Math.abs(c[1] - skinAuto[1]) + Math.abs(c[2] - skinAuto[2]);
      return d < 40;
    }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

    var cols0 = {};
    Object.keys(un.set).forEach(function (k) { cols0[k % 8] = 1; });
    function eyeRow(r) {
      if (r < 1 || r > 6) return false;
      if (browCubes && r === bp) return false;
      return Object.keys(cols0).some(function (c) { var px = face[r * 8 + +c]; return px[3] > 0 && !skinLike(px); });
    }
    var oMax = -1, oMin = -1;
    for (var rr = 6; rr >= 1; rr--) { if (eyeRow(rr)) { oMax = rr; break; } }
    if (oMax < 0) { oMax = un.rMax; oMin = un.rMin; }
    else { oMin = oMax; while (eyeRow(oMin - 1)) oMin--; }
    var un0 = { set: {}, rMin: oMin, rMax: oMax };
    for (var ro = oMin; ro <= oMax; ro++) Object.keys(cols0).forEach(function (c) { un0.set[ro * 8 + +c] = 1; });

    function sclAt(r, c, blocked) {
      var src = clamp(r, oMin, oMax), order = c < 4 ? [-1, 1] : [1, -1];
      for (var i = 0; i < 2; i++) {
        var n = c + order[i];
        if (n < 1 || n > 6 || un0.set[src * 8 + n] || un.set[r * 8 + n] || (blocked && blocked[n])) continue;
        var px = face[src * 8 + n];
        if (px[3] > 0 && !skinLike(px)) return { col: px, n: n };
      }
      return null;
    }

    var back = face.map(function (c) { return c.slice(); });
    var browCells = [], browCols = {}, browRow = -1, hasBrow = !!browCubes;
    if (hasBrow) browCubes.forEach(function (cb) { cellsOf(cb).forEach(function (p) { browCells.push(p); browCols[p[0]] = 1; browRow = p[1]; }); });

    function midSkin(c) {
      var dir = c < 4 ? 1 : -1, n = c;
      while (browCols[n]) n += dir;
      var px = n >= 0 && n <= 7 ? face[browRow * 8 + n] : null;
      return px && px[3] > 0 ? px.slice() : skin.slice();
    }
    if (hasBrow) browCells.forEach(function (p) { back[p[1] * 8 + p[0]] = midSkin(p[0]); });
    var sclCells = {};

    if (!NOSCLERA[et]) Object.keys(un0.set).forEach(function (k) {
      var r0 = Math.floor(k / 8), c0 = k % 8, s0 = sclAt(r0, c0);
      if (s0 && !un.set[k]) back[k] = s0.col.slice();
    });
    Object.keys(un.set).forEach(function (k) {
      var r = Math.floor(k / 8), c = k % 8;
      if (NOSCLERA[et]) { back[k] = skinAuto.slice(); return; }
      var s = sclAt(r, c);
      back[k] = (s ? s.col : sc).slice();
      if (s) {
        var kn = r * 8 + s.n;
        if (r < oMin || r > oMax) back[kn] = s.col.slice();
        sclCells[kn] = 1;
      }
    });
    if (!NOSCLERA[et] && un.rMin > 0) {
      for (var c = 0; c < 8; c++) {
        var k0 = un.rMin * 8 + c;
        if (un.set[k0] || sclCells[k0] || nearWhite(face[k0])) back[(un.rMin - 1) * 8 + c] = (un.set[k0] || sclCells[k0] ? back[k0] : sc).slice();
      }
    }

    Object.keys(X.backEdit).forEach(function (k) { back[k] = X.backEdit[k].slice(); });

    var blink = face.map(function (c) { return c.slice(); });
    if (hasBrow) {
      var foot = {};
      for (var r = oMin; r <= oMax; r++) for (var cc = 0; cc < 8; cc++) {
        var k = r * 8 + cc;

        if (cols0[cc]) foot[k] = 1;
        Object.keys(cols0).forEach(function (c0) { var s2 = sclAt(r, +c0); if (s2 && s2.n === cc) foot[k] = 1; });
      }

      var lid = null;
      [4, 3].forEach(function (c) {
        var px = face[oMin * 8 + c];
        if (!lid && px[3] > 0 && luma(px) < 235) lid = px.slice();
      });
      if (!lid) lid = skin.map(function (v, i) { return i < 3 ? Math.round(v * 0.9) : 255; });
      if (X.lidManual) lid = rgb($('cLid').value); else $('cLid').value = hex(lid);

      var blinkSkin = centerSkin(face, browCubes);

      var closeRow = HAS_LID[et] ? Math.min(7, un.rMin + 1) : un.rMax;
      Object.keys(foot).forEach(function (k) { if (Math.floor(k / 8) <= closeRow) blink[k] = blinkSkin.slice(); });
      browCells.forEach(function (p) { blink[p[1] * 8 + p[0]] = midSkin(p[0]); });
      if (HAS_LID[et]) {

        var rowBrow = un.rMin, rowLid = Math.min(7, rowBrow + 1);
        Object.keys(browCols).forEach(function (c) {
          blink[rowBrow * 8 + +c] = bc.slice();
          blink[rowLid * 8 + +c] = lid.slice();
        });
      } else {

        browCells.forEach(function (p) { if (p[1] === browRow) blink[un.rMax * 8 + p[0]] = bc.slice(); });
      }
    }

    var pupFallback = darkest(Object.keys(un0.set).map(function (k) { return face[k]; }), [26, 26, 26, 255]);
    function pupilAt(col, j) {
      var px = face[clamp(oMin + j, oMin, oMax) * 8 + col];
      return (px && px[3] > 0 && !skinLike(px) && !nearWhite(px) && luma(px) < 200) ? px : pupFallback;
    }

    var out = new ImageData(new Uint8ClampedArray(X.img.data), 64, 64);
    function put(x, y, c) { var i = (y * 64 + x) * 4; out.data[i] = c[0]; out.data[i + 1] = c[1]; out.data[i + 2] = c[2]; out.data[i + 3] = 255; }
    function fillRect(cb, col) { for (var i = 0; i < cb[2]; i++) for (var j = 0; j < cb[3]; j++) put(cb[4] + i, cb[5] + j, col); }
    for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) {
      if (hasBrow) put(FACE.blink[0] + x, FACE.blink[1] + y, blink[y * 8 + x]);
      else { var bi = ((FACE.blink[1] + y) * 64 + FACE.blink[0] + x) * 4; out.data[bi] = out.data[bi + 1] = out.data[bi + 2] = out.data[bi + 3] = 0; }
      put(FACE.back[0] + x, FACE.back[1] + y, back[y * 8 + x]);
    }
    un.cubes.forEach(function (cb) {
      for (var i = 0; i < cb[2]; i++) for (var j = 0; j < cb[3]; j++) put(cb[4] + i, cb[5] + j, pupilAt(cb[0] + i, j));
    });
    if (browCubes) browCubes.forEach(function (cb) { fillRect(cb, browColor); });

    var hl = {};
    Object.keys(un.set).forEach(function (k) { hl[k] = C_EYE; });
    if (browCubes) browCubes.forEach(function (cb) { cellsOf(cb).forEach(function (p) { hl[p[1] * 8 + p[0]] = C_BROW; }); });
    drawFace('cvSrc', face, hl);
    X.lastBack = back;
    drawFace('cvBack', back);
    drawBackEditor(back);
    $('resetBack').disabled = !Object.keys(X.backEdit).length;
    if (hasBrow) drawFace('cvBlink', blink);
    else { var bctx = $('cvBlink').getContext('2d'); bctx.clearRect(0, 0, 128, 128); }
    $('cvOut').getContext('2d').putImageData(out, 0, 0);

    var tok = ++X.n;
    $('cvOut').toBlob(function (b) {
      if (tok !== X.n || !b) return;
      if (X.pending && repl.alex !== X.pending && repl.steve !== X.pending) URL.revokeObjectURL(X.pending.url);
      X.pending = { blob: b, w: 64, h: 64, srcName: X.name + ' (expression)', url: URL.createObjectURL(b) };
      refresh();
    }, 'image/png');
  }
  function exprSchedule() {
    if (X.raf) return;
    X.raf = requestAnimationFrame(function () { X.raf = 0; exprRender(); });
  }

  async function loadExpr(file) {
    var st = $('exprStatus');
    setStatus(st, '正在读取皮肤\u2026');
    try {
      var u = URL.createObjectURL(file);
      var img = await new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('无法将此文件作为图片读取。')); }; im.src = u; });
      URL.revokeObjectURL(u);
      if (img.naturalWidth !== 64 || img.naturalHeight !== 64) {
        throw new Error('皮肤尺寸必须为 64\u00d764 像素。此文件尺寸为 ' + img.naturalWidth + '\u00d7' + img.naturalHeight + '.');
      }
      var cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
      var ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.drawImage(img, 0, 0);
      X.img = ctx.getImageData(0, 0, 64, 64);
      X.name = file.name;
      if (X.pending && repl.alex !== X.pending && repl.steve !== X.pending) URL.revokeObjectURL(X.pending.url);
      X.pending = null;
      $('exprName').textContent = file.name;
      X.backEdit = {}; X.lidManual = false;
      setSub('Alis');
      exprDefaults();
      $('exprOpts').hidden = false;
      syncLid();
      buildModels();
      buildPalettes();
      setStatus(st, '');
      exprRender();
    } catch (err) {
      X.img = null; X.pending = null;
      $('exprOpts').hidden = true;
      $('exprName').textContent = '尚未选择皮肤';
      setStatus(st, err.message, 'err');
      refresh();
    }
  }
  bindDrop('exprDrop', 'exprIn', loadExpr);

  ['eyeType', 'browType', 'cBrow', 'cLid'].forEach(function (id) {
    $(id).addEventListener('input', exprSchedule);
    $(id).addEventListener('change', exprSchedule);
  });
  $('eyeType').addEventListener('change', function () {
    if (!X.img) return;
    var face = faceCells(), et = $('eyeType').value;
    X.eyeModel = autoVariant(et, face);
    applyBrowDefaults(face, et, $('browType').value);
    buildModels();
    syncLid();
    palBrow.mark();
    exprSchedule();
  });
  $('browType').addEventListener('change', function () {
    if (X.img) { var face = faceCells(), et = $('eyeType').value; X.eyeModel = autoVariant(et, face); applyBrowDefaults(face, et, $('browType').value); palBrow.mark(); }
    buildModels();
  });

  var PALS = [];
  function makePalette(cfg) {
    var pal = {
      build: function () {
        var box = $(cfg.box); box.textContent = '';
        if (!X.img) return;
        faceCells().forEach(function (c, i) {
          var b = document.createElement('button');
          b.type = 'button';
          if (c[3] === 0) { b.disabled = true; b.setAttribute('aria-label', '空'); box.appendChild(b); return; }
          var v = cfg.valueOf(c);
          b.style.background = hex(c);
          b.setAttribute('aria-label', '颜色 ' + hex(c) + (v !== hex(c) ? ' 变为 ' + v : '') + '（第 ' + (Math.floor(i / 8) + 1) + ' 行，第 ' + (i % 8 + 1) + ' 列）');
          b.title = hex(c) + (v !== hex(c) ? ' \u2192 ' + v : '');
          b.dataset.hex = v;
          b.addEventListener('click', function () { cfg.pick(c, v); pal.mark(); exprSchedule(); });
          box.appendChild(b);
        });
        pal.mark();
      },
      mark: function () {
        var cur = cfg.get().toLowerCase();
        Array.prototype.forEach.call($(cfg.box).children, function (b) { if (b.dataset.hex) b.setAttribute('aria-pressed', b.dataset.hex === cur ? 'true' : 'false'); });
      }
    };
    if (cfg.toggle) $(cfg.toggle).addEventListener('click', function () {
      var g = $(cfg.box), open = g.hidden;
      g.hidden = !open;
      this.setAttribute('aria-expanded', open ? 'true' : 'false');
      this.textContent = open ? '隐藏颜色' : '显示皮肤中的颜色';
    });
    PALS.push(pal);
    return pal;
  }
  var palBrow = makePalette({ box: 'palGrid', toggle: 'togglePal', get: function () { return $('cBrow').value; }, valueOf: function (c) { return hex(c); }, pick: function (c, v) { $('cBrow').value = v; } });
  var palLid = makePalette({ box: 'palGridLid', toggle: 'toggleLid', get: function () { return $('cLid').value; }, valueOf: function (c) { return hex(darken(c)); }, pick: function (c, v) { $('cLid').value = v; X.lidManual = true; } });
  function buildPalettes() { PALS.forEach(function (p) { p.build(); }); }
  $('cBrow').addEventListener('input', palBrow.mark);
  $('cLid').addEventListener('input', function () { X.lidManual = true; palLid.mark(); });
  $('cBrush').addEventListener('input', function () { setTool('paint'); syncPick(); });

  var SUBS = ['Alis', 'Lid', 'Back'];
  function setSub(name) {
    X.sub = name;
    SUBS.forEach(function (n) {
      $('sub' + n).setAttribute('aria-pressed', n === name ? 'true' : 'false');
      $('pane' + n).hidden = n !== name;
    });
    if (name === 'Back') exprSchedule();
  }
  SUBS.forEach(function (n) { $('sub' + n).addEventListener('click', function () { setSub(n); }); });

  function syncLid() {
    var show = !!HAS_LID[$('eyeType').value];
    $('subLid').hidden = !show;
    if (!show) {
      $('palGridLid').hidden = true;
      $('toggleLid').setAttribute('aria-expanded', 'false');
      $('toggleLid').textContent = '显示皮肤中的颜色';
      if (X.sub === 'Lid') setSub('Alis');
    }
  }

  function drawBackEditor(back) {
    if ($('paneBack').hidden) return;
    var cv = $('cvBackEdit'), ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 256, 256);
    for (var i = 0; i < 64; i++) {
      var c = back[i];
      ctx.fillStyle = 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
      ctx.fillRect((i % 8) * 32, Math.floor(i / 8) * 32, 32, 32);
    }
    ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (var k = 0; k <= 8; k++) { ctx.moveTo(k * 32 + .5, 0); ctx.lineTo(k * 32 + .5, 256); ctx.moveTo(0, k * 32 + .5); ctx.lineTo(256, k * 32 + .5); }
    ctx.stroke();
  }

  var TOOLS = { paint: 'toolPaint', erase: 'toolErase', pick: 'toolPick' };
  function setTool(name) {
    X.tool = name;
    Object.keys(TOOLS).forEach(function (t) { $(TOOLS[t]).setAttribute('aria-pressed', t === name ? 'true' : 'false'); });
    $('pagePaint').hidden = name !== 'paint';
    $('pagePick').hidden = name !== 'pick';
    $('pageErase').hidden = name !== 'erase';
    syncPick();
  }
  function syncPick() {
    var v = $('cBrush').value;
    var bar = $('pickBar'), c = rgb(v);
    bar.style.background = v;
    bar.style.color = luma(c) > 160 ? '#1c2018' : '#ffffff';
    bar.style.textShadow = luma(c) > 160 ? 'none' : '0 1px 2px rgba(0,0,0,.35)';
    $('hexPick').textContent = v;
  }
  Object.keys(TOOLS).forEach(function (t) { $(TOOLS[t]).addEventListener('click', function () { setTool(t); }); });
  $('resetBack').addEventListener('click', function () { X.backEdit = {}; exprSchedule(); });
  (function () {
    var cv = $('cvBackEdit'), painting = false;
    function cellAt(ev) {
      var r = cv.getBoundingClientRect();
      var col = Math.min(7, Math.max(0, Math.floor((ev.clientX - r.left) / r.width * 8)));
      var row = Math.min(7, Math.max(0, Math.floor((ev.clientY - r.top) / r.height * 8)));
      return row * 8 + col;
    }
    function paintAt(ev) {
      if (!X.img) return;
      var k = cellAt(ev);
      if (X.tool === 'erase') delete X.backEdit[k]; else X.backEdit[k] = rgb($('cBrush').value);
      exprSchedule();
    }
    cv.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      if (!X.img) return;
      if (X.tool === 'pick') {

        var c = X.lastBack && X.lastBack[cellAt(ev)];
        if (c) { $('cBrush').value = hex(c); syncPick(); }
        setTool('paint');
        return;
      }
      painting = true;
      if (cv.setPointerCapture) { try { cv.setPointerCapture(ev.pointerId); } catch (e) {} }
      paintAt(ev);
    });
    cv.addEventListener('pointermove', function (ev) { if (painting) paintAt(ev); });
    ['pointerup', 'pointercancel'].forEach(function (t) { cv.addEventListener(t, function () { painting = false; }); });
  })();

  function redrawAll() {
    if (!X.img) return;
    buildModels();
    exprRender();
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) redrawAll(); });
  window.addEventListener('pageshow', redrawAll);
  window.addEventListener('focus', redrawAll);

  function setMode(m) {
    mode = m;
    $('photoPanel').hidden = m !== 'photo';
    $('exprPanel').hidden = m !== 'expr';
    $('tabPhoto').setAttribute('aria-pressed', m === 'photo' ? 'true' : 'false');
    $('tabExpr').setAttribute('aria-pressed', m === 'expr' ? 'true' : 'false');
    refresh();
  }
  $('tabPhoto').addEventListener('click', function () { setMode('photo'); });
  $('tabExpr').addEventListener('click', function () { setMode('expr'); });

  syncPick();
  renderQueue();
  refresh();
})();
