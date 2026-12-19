// Распознавание расписания квиза с картинки.
// Работает в браузере: режет картинку на строки по розовым квадратикам с датой,
// а каждую строку на колонки (время / название / место) и читает их Tesseract'ом.
(function () {
  const WD_RU = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];

  function loadImage(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { res(img); };
      img.onerror = () => rej(new Error("Не удалось открыть картинку"));
      img.src = url;
    });
  }

  function isPink(r, g, b) { return r > 170 && r - g > 90 && b > 50 && b < 190 && g < 120; }

  // Вырезать кусок, увеличить и сделать ч/б. mode: "dark" — тёмный текст на светлом; "white" — белый текст на цветном.
  function crop(src, x, y, w, h, mode, scale) {
    scale = scale || 2;
    x = Math.max(0, Math.round(x)); y = Math.max(0, Math.round(y));
    w = Math.max(4, Math.round(Math.min(w, src.width - x))); h = Math.max(4, Math.round(Math.min(h, src.height - y)));
    const c = document.createElement("canvas");
    c.width = w * scale; c.height = h * scale;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(src, x, y, w, h, 0, 0, c.width, c.height);
    const id = ctx.getImageData(0, 0, c.width, c.height), d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      let ink;
      if (mode === "white") ink = Math.min(r, g, b) > 185;
      else ink = (0.299 * r + 0.587 * g + 0.114 * b) < 130 && !isPink(r, g, b);
      const v = ink ? 0 : 255;
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    // белая рамка, Tesseract так лучше читает
    const out = document.createElement("canvas");
    out.width = c.width + 40; out.height = c.height + 40;
    const o = out.getContext("2d");
    o.fillStyle = "#fff"; o.fillRect(0, 0, out.width, out.height);
    ctx.putImageData(id, 0, 0);
    o.drawImage(c, 20, 20);
    return out;
  }

  function findRows(cv) {
    const W = cv.width, H = cv.height;
    const d = cv.getContext("2d").getImageData(0, 0, W, H).data;
    const xMax = Math.round(W * 0.18);
    const counts = new Array(H).fill(0);
    for (let y = 0; y < H; y++) {
      let n = 0;
      for (let x = 0; x < xMax; x++) { const i = (y * W + x) * 4; if (isPink(d[i], d[i + 1], d[i + 2])) n++; }
      counts[y] = n;
    }
    const bands = [];
    let start = -1;
    for (let y = 0; y <= H; y++) {
      const on = y < H && counts[y] > W * 0.035;
      if (on && start < 0) start = y;
      if (!on && start >= 0) { bands.push([start, y - 1]); start = -1; }
    }
    const boxes = [];
    for (const [y0, y1] of bands) {
      const bh = y1 - y0 + 1;
      if (bh < H * 0.025 || bh > H * 0.15) continue;
      let x0 = xMax, x1 = 0, pink = 0;
      for (let y = y0; y <= y1; y++) for (let x = 0; x < xMax; x++) {
        const i = (y * W + x) * 4;
        if (isPink(d[i], d[i + 1], d[i + 2])) { pink++; if (x < x0) x0 = x; if (x > x1) x1 = x; }
      }
      const bw = x1 - x0 + 1, ratio = bw / bh, fill = pink / (bw * bh);
      if (ratio < 0.6 || ratio > 1.7 || fill < 0.55) continue;
      boxes.push({ x0, x1, y0, y1 });
    }
    // вертикальные разделители колонок внутри строки
    for (const b of boxes) {
      const ys = b.y0 + Math.round((b.y1 - b.y0) * 0.15), ye = b.y1 - Math.round((b.y1 - b.y0) * 0.15);
      const need = (ye - ys) * 0.7, cols = [];
      for (let x = b.x1 + 5; x < W - 5; x++) {
        let n = 0;
        for (let y = ys; y <= ye; y++) {
          const i = (y * W + x) * 4, r = d[i], g = d[i + 1], bl = d[i + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * bl, sat = Math.max(r, g, bl) - Math.min(r, g, bl);
          if (lum < 215 && sat < 60) n++;
        }
        if (n >= need) cols.push(x);
      }
      const groups = [];
      for (const x of cols) { if (groups.length && x - groups[groups.length - 1][1] <= 3) groups[groups.length - 1][1] = x; else groups.push([x, x]); }
      const thin = groups.filter(g => g[1] - g[0] < W * 0.012).map(g => (g[0] + g[1]) / 2);
      const d1 = thin.find(x => x > W * 0.17 && x < W * 0.33);
      const d2 = thin.filter(x => x > W * 0.5 && x < W * 0.85).pop();
      b.div1 = d1 || W * 0.245;
      b.div2 = d2 || W * 0.69;
    }
    return boxes;
  }

  function clean(s) {
    return (s || "")
      .replace(/[’‘`‚]/g, "'")
      .replace(/[|\[\]{}©®°"“”«»_~^=<>\\]/g, " ")
      .replace(/(\w)\s*'\s*(S)\b/g, "$1'$2")
      .replace(/\s+/g, " ")
      .trim();
  }
  function cleanLine(s) {
    s = clean(s);
    const parts = s.split(" ").filter(Boolean);
    const letters = (t) => (t.match(/[A-Za-zА-Яа-яЁё0-9]/g) || []).length;
    const hasLong = parts.some(t => letters(t) >= 3);
    const junk = (t) => letters(t) === 0 || (hasLong && t.length === 1);
    while (parts.length && junk(parts[parts.length - 1])) parts.pop();
    while (parts.length && junk(parts[0])) parts.shift();
    const out = parts.join(" ").replace(/[;,.\-—]+$/, "").trim();
    return letters(out) >= 2 ? out : "";
  }

  function parseWeekday(s) {
    s = (s || "").toLowerCase().replace(/[^а-яa-z]/g, "")
      .replace(/b/g, "в").replace(/c/g, "с").replace(/p/g, "р").replace(/t/g, "т").replace(/e/g, "е").replace(/o/g, "о").replace(/h/g, "н").replace(/k/g, "к");
    const idx = WD_RU.indexOf(s.slice(0, 2));
    return idx >= 0 ? idx : null;
  }

  async function recognizeFile(worker, file, onProgress) {
    const img = await loadImage(file);
    const scale = img.width < 1000 ? 1080 / img.width : img.width > 1600 ? 1600 / img.width : 1;
    const cv = document.createElement("canvas");
    cv.width = Math.round(img.width * scale); cv.height = Math.round(img.height * scale);
    cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
    const W = cv.width;
    const boxes = findRows(cv);
    const rows = [];
    let i = 0;
    for (const b of boxes) {
      i++; onProgress && onProgress(i, boxes.length);
      const bh = b.y1 - b.y0, bw = b.x1 - b.x0;
      const pad = bh * 0.12;
      const top = b.y0 - pad, h = bh + pad * 2;
      const read = async (canvas, params) => {
        await worker.setParameters(params);
        const r = await worker.recognize(canvas);
        return r.data.text;
      };
      const inset = bw * 0.08;
      const dayTxt = await read(crop(cv, b.x0 + inset, b.y0 + bh * 0.05, bw - inset * 2, bh * 0.55, "white", 2), { tessedit_char_whitelist: "0123456789", tessedit_pageseg_mode: "7" });
      const wdTxt = await read(crop(cv, b.x0 + inset, b.y0 + bh * 0.6, bw - inset * 2, bh * 0.36, "white", 3), { tessedit_char_whitelist: "пнвтсрчбПНВТСРЧБ", tessedit_pageseg_mode: "7" });
      const timeTxt = await read(crop(cv, b.x1 + W * 0.01, top, b.div1 - b.x1 - W * 0.02, h, "dark", 2), { tessedit_char_whitelist: "0123456789:.", tessedit_pageseg_mode: "7" });
      const titleRight = b.div2 - W * 0.088;
      const titleTxt = await read(crop(cv, b.div1 + W * 0.006, top, titleRight - b.div1 - W * 0.006, h, "dark", 2), { tessedit_char_whitelist: "", tessedit_pageseg_mode: "6" });
      const venueTxt = await read(crop(cv, b.div2 + W * 0.006, top, W * 0.975 - b.div2, h, "dark", 2), { tessedit_char_whitelist: "", tessedit_pageseg_mode: "6" });

      const dm = dayTxt.replace(/\D/g, "").slice(0, 2);
      const day = dm ? Number(dm) : null;
      const tm = timeTxt.replace(/[^\d]/g, "");
      let time = "";
      if (tm.length >= 3) { const hh = tm.slice(0, tm.length - 2).slice(-2), mm = tm.slice(-2); time = hh.padStart(2, "0") + ":" + mm; }
      const tLines = titleTxt.split("\n").map(cleanLine).filter(Boolean);
      const title = (tLines[0] || "").replace(/:$/, "");
      const subtitle = tLines.slice(1).join(" ");
      const venue = venueTxt.split("\n").map(cleanLine).filter(Boolean).join(" ");
      if (!dm && !time) continue;
      rows.push({ day: day && day >= 1 && day <= 31 ? day : null, weekday: parseWeekday(wdTxt), time, title, subtitle, venue });
    }
    return rows;
  }

  // Подобрать месяц: где день недели совпадает с подписями на картинке.
  function guessMonth(rows, now) {
    now = now || new Date();
    let best = null;
    for (let k = -2; k <= 3; k++) {
      const dt = new Date(now.getFullYear(), now.getMonth() + k, 1);
      const y = dt.getFullYear(), m = dt.getMonth();
      let score = 0;
      for (const r of rows) {
        if (r.day == null || r.weekday == null) continue;
        if (new Date(y, m, r.day).getDay() === r.weekday) score++;
      }
      const tie = Math.abs(k) + (k < 0 ? 0.5 : 0);
      if (!best || score > best.score || (score === best.score && tie < best.tie)) best = { y, m, score, tie };
    }
    return { year: best.y, month: best.m, matched: best.score };
  }

  window.QuizOCR = {
    async recognize(files, onProgress, tessOpts) {
      const worker = await Tesseract.createWorker(["rus", "eng"], 1, tessOpts || {});
      const all = [];
      try {
        let fi = 0;
        for (const f of files) {
          fi++;
          const rows = await recognizeFile(worker, f, (i, n) => onProgress && onProgress(fi, files.length, i, n));
          all.push(...rows);
        }
      } finally { await worker.terminate(); }
      const g = guessMonth(all);
      return { rows: all, year: g.year, month: g.month, matched: g.matched };
    },
    guessMonth,
  };
})();
