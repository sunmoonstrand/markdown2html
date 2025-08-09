/* eslint-disable no-undef */
(function () {
  const mdInput = document.getElementById("md-input");
  const btnSample = document.getElementById("btn-sample");
  const btnClear = document.getElementById("btn-clear");
  const btnConvert = document.getElementById("btn-convert");
  const btnCopy = document.getElementById("btn-copy");
  const btnCopyZhihu = document.getElementById("btn-copy-zhihu");
  const tplSelect = document.getElementById("tpl-select");
  const fontSize = document.getElementById("font-size");
  const lineHeight = document.getElementById("line-height");
  const preview = document.getElementById("preview");
  const docTitle = document.getElementById("doc-title");
  const toolbar = document.getElementById("md-toolbar");
  const btnBold = document.getElementById("md-bold");
  const btnItalic = document.getElementById("md-italic");
  const btnCode = document.getElementById("md-code");
  const btnH1 = document.getElementById("md-h1");
  const btnH2 = document.getElementById("md-h2");
  const btnH3 = document.getElementById("md-h3");
  const btnQuote = document.getElementById("md-quote");
  const btnUl = document.getElementById("md-ul");
  const btnOl = document.getElementById("md-ol");
  const btnLink = document.getElementById("md-link");
  const btnImage = document.getElementById("md-image");
  const btnHr = document.getElementById("md-hr");

  // 归一缩进：移除公共前导空白，避免 HTML/编辑器自动格式化导致整段 Markdown 被当作代码块
  function stripCommonIndent(text) {
    if (!text) return "";
    let s = text.replace(/^\uFEFF/, ""); // 去 BOM
    s = s.replace(/\r\n?/g, "\n"); // 统一换行
    s = s.replace(/^\n+|\n+$/g, ""); // 去首尾空行
    const lines = s.split("\n");
    let minIndent = null;
    for (const line of lines) {
      if (line.trim().length === 0) continue;
      const m = line.match(/^[ \t]*/)[0].length;
      if (minIndent === null || m < minIndent) minIndent = m;
    }
    if (!minIndent) return lines.join("\n");
    return lines
      .map((l) =>
        l.slice(Math.min(minIndent, (l.match(/^[ \t]*/) || [""])[0].length))
      )
      .join("\n");
  }
  const COMMON_SAMPLE = stripCommonIndent(
    document.getElementById("common-sample-md")?.textContent || ""
  );
  const SAMPLES = new Proxy(
    {},
    {
      get: () => COMMON_SAMPLE,
    }
  );

  let lastAppliedSample = "";
  function getSampleForTheme(theme) {
    return SAMPLES[theme] || SAMPLES.default;
  }
  function applySampleForCurrentTheme(force) {
    const sample = getSampleForTheme(tplSelect.value);
    if (
      force ||
      (mdInput.value || "").trim() === (lastAppliedSample || "").trim()
    ) {
      mdInput.value = sample;
      lastAppliedSample = sample;
      doConvert();
    }
  }

  // 安全白名单：允许的 HTML 标签与属性（简单处理）
  const ALLOWED_TAGS = new Set([
    "p",
    "a",
    "img",
    "figure",
    "figcaption",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "ul",
    "ol",
    "li",
    "strong",
    "em",
    "code",
    "pre",
    "blockquote",
    "hr",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
  ]);
  const ALLOWED_ATTRS = {
    a: new Set(["href", "title", "target", "rel"]),
    img: new Set(["src", "alt", "title", "width", "height"]),
  };

  function sanitize(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.cloneNode(true);
    if (node.nodeType !== Node.ELEMENT_NODE) return document.createTextNode("");
    const tag = node.tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      // unwrap：用子节点替代
      const fragment = document.createDocumentFragment();
      node.childNodes.forEach((child) => fragment.appendChild(sanitize(child)));
      return fragment;
    }
    const el = document.createElement(tag);
    // 复制允许的属性
    const allowed = ALLOWED_ATTRS[tag];
    if (allowed) {
      for (const attr of node.attributes) {
        if (allowed.has(attr.name)) el.setAttribute(attr.name, attr.value);
      }
    }
    node.childNodes.forEach((child) => el.appendChild(sanitize(child)));
    return el;
  }

  function renderPreview(html, theme, size, lh) {
    const doc = preview.contentDocument;
    const styleTag = `
      <style>
        body{margin:0;background:#f7f8fa}
        .wx-root{padding:20px}
        .wx-container{font-size:${size}px;line-height:${lh}}
      </style>
    `;
    const themedClass = `theme-${theme}`;
    doc.open();
    doc.write(`<!doctype html><html><head><meta charset="utf-8">${styleTag}<link rel="stylesheet" href="${
      location.origin + location.pathname.replace(/index\.html?$/, "")
    }assets/styles.css"></head><body>
      <div class="wx-root ${themedClass}">
        <div class="wx-container">
          <div class="wx-header">
            <div class="title" id="wx-preview-title">预览标题</div>
          </div>
          ${html}
        </div>
      </div>
    </body></html>`);
    doc.close();
  }

  function markdownToHtml(md) {
    // 使用 marked 渲染
    marked.setOptions({
      breaks: true,
      gfm: true,
      headerIds: false,
      mangle: false,
      smartLists: true,
      smartypants: false,
    });
    const raw = marked.parse(md || "");
    // 进行简单的 DOM 级净化
    const container = document.createElement("div");
    container.innerHTML = raw;

    // 不再抽取首个 H1，避免标题被移至顶部横幅，保留在正文中
    const frag = document.createDocumentFragment();
    Array.from(container.childNodes).forEach((n) =>
      frag.appendChild(sanitize(n))
    );
    const div = document.createElement("div");
    div.appendChild(frag);
    // 增加一些语义性元素（分隔线）
    const html = div.innerHTML.replace(
      /<hr\s*\/?>/g,
      '<div class="wx-divider"></div>'
    );
    return html;
  }

  function buildExportHtml(contentHtml, theme, size, lh) {
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>md2wx</title>
    <link rel="stylesheet" href="assets/styles.css">
    <style>.wx-container{font-size:${size}px;line-height:${lh}}</style>
    </head><body>
      <div class="wx-root theme-${theme}"><div class="wx-container">${contentHtml}</div></div>
    </body></html>`;
  }

  // 将常规段落转为对话气泡（当选择“对话·气泡”模板时）
  function enhanceForDialog(html, theme) {
    if (theme !== "dialog") return html;
    const container = document.createElement("div");
    container.innerHTML = html;

    const roleToSide = new Map();
    function getSideForRole(role) {
      if (!roleToSide.has(role)) {
        roleToSide.set(role, roleToSide.size % 2 === 0 ? "left" : "right");
      }
      return roleToSide.get(role);
    }

    const re = /^\s*([\p{L}A-Za-z0-9_]{1,12})[：:]\s*(.+)$/u;
    const paragraphs = Array.from(container.querySelectorAll("p"));
    for (const p of paragraphs) {
      const text = (p.textContent || "").trim();
      const m = re.exec(text);
      if (!m) continue;
      const role = m[1];
      const msg = m[2];
      const side = getSideForRole(role);

      const dialog = document.createElement("div");
      dialog.className = `dialog ${side}`;
      const avatar = document.createElement("div");
      avatar.className = "avatar";
      avatar.setAttribute("title", role);
      const bubble = document.createElement("div");
      bubble.className = "bubble";
      const content = document.createElement("p");
      content.textContent = msg;
      bubble.appendChild(content);
      dialog.appendChild(avatar);
      dialog.appendChild(bubble);
      p.replaceWith(dialog);
    }

    return container.innerHTML;
  }

  function applyPreviewTitle() {
    const title = (docTitle && docTitle.value.trim()) || "预览标题";
    const doc = preview.contentDocument;
    if (!doc) return;
    const el = doc.getElementById("wx-preview-title");
    if (el) el.textContent = title;
  }

  // 同步滚动：将输入区滚动映射到预览 iframe 内容
  function syncScroll() {
    const doc = preview.contentDocument;
    if (!doc) return;
    const wxContainer = doc.querySelector(".wx-container");
    if (!wxContainer) return;
    // 输入滚动比例
    const maxInputScroll = mdInput.scrollHeight - mdInput.clientHeight;
    const ratio = maxInputScroll > 0 ? mdInput.scrollTop / maxInputScroll : 0;
    // 预览滚动目标
    const maxPreviewScroll =
      doc.documentElement.scrollHeight - doc.documentElement.clientHeight;
    doc.documentElement.scrollTop = ratio * maxPreviewScroll;
    doc.body.scrollTop = ratio * maxPreviewScroll;
  }

  function doConvert() {
    let html = markdownToHtml(mdInput.value);
    html = enhanceForDialog(html, tplSelect.value);
    renderPreview(html, tplSelect.value, fontSize.value, lineHeight.value);
    applyPreviewTitle();
    syncScroll();
    return html;
  }

  // 工具：为元素追加内联样式（不会覆盖已有的 style 内容）
  function appendInlineStyle(element, cssText) {
    const existing = element.getAttribute("style");
    if (existing && existing.length > 0) {
      element.setAttribute("style", existing.replace(/;?\s*$/, "; ") + cssText);
    } else {
      element.setAttribute("style", cssText);
    }
  }

  // 将 class 驱动的主题样式转换为内联样式，适配公众号
  function inlineStylesForWechat(html, theme, size, lh) {
    const container = document.createElement("div");
    container.innerHTML = `<div class=\"wx-container\">${html}</div>`;

    const wx = container.querySelector(".wx-container");
    if (wx) {
      appendInlineStyle(
        wx,
        `font-size:${size}px;line-height:${lh};color:#2a2a2a;background:#ffffff;padding:0;`
      );
    }

    // 基础排版（标题、段落、代码、表格）
    container
      .querySelectorAll("h1")
      .forEach((el) =>
        appendInlineStyle(
          el,
          "font-size:30px;margin:0 0 18px;line-height:1.35;font-weight:700;"
        )
      );
    container
      .querySelectorAll("h2")
      .forEach((el) =>
        appendInlineStyle(
          el,
          "font-size:24px;margin:28px 0 12px;line-height:1.35;font-weight:700;"
        )
      );
    container
      .querySelectorAll("h3")
      .forEach((el) =>
        appendInlineStyle(
          el,
          "font-size:20px;margin:22px 0 10px;line-height:1.35;font-weight:600;"
        )
      );
    container
      .querySelectorAll("p")
      .forEach((el) => appendInlineStyle(el, "margin:12px 0;"));
    container
      .querySelectorAll("a")
      .forEach((el) => appendInlineStyle(el, "text-decoration:underline;"));
    container
      .querySelectorAll("img")
      .forEach((el) =>
        appendInlineStyle(el, "max-width:100%;border-radius:10px;")
      );
    container
      .querySelectorAll("blockquote")
      .forEach((el) =>
        appendInlineStyle(
          el,
          "margin:16px 0;padding:12px 16px;border-left:4px solid #eee;background:#fafafa;color:#333;"
        )
      );
    container
      .querySelectorAll("code:not(pre code)")
      .forEach((el) =>
        appendInlineStyle(
          el,
          "background:#f5f6f8;padding:2px 6px;border-radius:6px;font-family:JetBrains Mono,ui-monospace,Menlo,Consolas,monospace;"
        )
      );
    container
      .querySelectorAll("pre code")
      .forEach((el) =>
        appendInlineStyle(
          el,
          "display:block;padding:16px;overflow:auto;background:#f5f6f8;border-radius:8px;"
        )
      );
    container
      .querySelectorAll("table")
      .forEach((el) =>
        appendInlineStyle(
          el,
          "width:100%;border-collapse:collapse;margin:18px 0;font-size:14px;"
        )
      );
    container
      .querySelectorAll("th,td")
      .forEach((el) =>
        appendInlineStyle(el, "border:1px solid #eceff3;padding:10px 12px;")
      );
    container
      .querySelectorAll("thead th")
      .forEach((el) => appendInlineStyle(el, "background:#f6f8fb;"));
    container
      .querySelectorAll(".wx-divider")
      .forEach((el) =>
        appendInlineStyle(el, "height:1px;background:#efeff4;margin:24px 0;")
      );

    // 主题差异化（尽量用内联可表达的效果）
    const themeId = theme;
    switch (themeId) {
      case "elegant": {
        container
          .querySelectorAll("a")
          .forEach((el) => appendInlineStyle(el, "color:#3056d3;"));
        container
          .querySelectorAll("h2")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "border-left:6px solid #3056d3;padding-left:14px;"
            )
          );
        container
          .querySelectorAll("blockquote")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "background:#f5f7ff;border-left-color:#3056d3;"
            )
          );
        break;
      }
      case "sunny": {
        container
          .querySelectorAll("a")
          .forEach((el) => appendInlineStyle(el, "color:#e85f00;"));
        container
          .querySelectorAll("h2")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "border-bottom:2px solid #ffe0c2;padding-bottom:6px;"
            )
          );
        container
          .querySelectorAll("blockquote")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "background:#fff5eb;border-left-color:#ffd1ad;"
            )
          );
        container
          .querySelectorAll(".divider")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "height:2px;background:linear-gradient(90deg,#ffedd8,#ffd9bf);margin:20px 0;"
            )
          );
        break;
      }
      case "forest": {
        container
          .querySelectorAll("h2")
          .forEach((el) => appendInlineStyle(el, "color:#0c5132;"));
        container
          .querySelectorAll("blockquote")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "background:#ecf8f2;border-left-color:#7bd8ab;"
            )
          );
        break;
      }
      case "violet": {
        container
          .querySelectorAll("a")
          .forEach((el) => appendInlineStyle(el, "color:#6a4ae0;"));
        container
          .querySelectorAll("blockquote")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "background:#f3efff;border-left-color:#c8b8ff;"
            )
          );
        break;
      }
      case "minimal": {
        if (wx) appendInlineStyle(wx, "color:#1a1a1a;");
        container
          .querySelectorAll("h2")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "border-left:4px solid #111;padding-left:12px;"
            )
          );
        container
          .querySelectorAll("blockquote")
          .forEach((el) =>
            appendInlineStyle(el, "background:#ffffff;border-left-color:#111;")
          );
        container
          .querySelectorAll(".wx-divider")
          .forEach((el) =>
            appendInlineStyle(el, "background:#111;opacity:0.1;height:1px;")
          );
        break;
      }
      case "wechat": {
        container
          .querySelectorAll("a")
          .forEach((el) => appendInlineStyle(el, "color:#0aa15a;"));
        container
          .querySelectorAll("h2")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "border-left:6px solid #07c160;padding-left:12px;color:#0f5132;"
            )
          );
        container
          .querySelectorAll("blockquote")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "background:#f2fff8;border-left-color:#b8f1d0;color:#0f3d29;"
            )
          );
        container
          .querySelectorAll("thead th")
          .forEach((el) => appendInlineStyle(el, "background:#f1fff7;"));
        container
          .querySelectorAll(".tag")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "display:inline-block;background:#e9fff4;color:#099e59;padding:4px 10px;border-radius:999px;font-size:12px;"
            )
          );
        break;
      }
      case "dialog": {
        // 对话气泡：为结构元素添加内联样式
        container
          .querySelectorAll(".dialog")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "display:flex;gap:12px;align-items:flex-end;margin:12px 0;"
            )
          );
        container
          .querySelectorAll(".avatar")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "width:32px;height:32px;border-radius:50%;flex:0 0 auto;background:#ddd;"
            )
          );
        container
          .querySelectorAll(".bubble")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "max-width:80%;padding:10px 12px;border-radius:14px;border:1px solid #eadfff;"
            )
          );
        // 左右配色
        container
          .querySelectorAll(".left .bubble")
          .forEach((el) => appendInlineStyle(el, "background:#ffffff;"));
        container
          .querySelectorAll(".right")
          .forEach((el) =>
            appendInlineStyle(el, "flex-direction:row-reverse;")
          );
        container
          .querySelectorAll(".right .bubble")
          .forEach((el) =>
            appendInlineStyle(el, "background:#f6f1ff;border-color:#e6dcff;")
          );
        break;
      }
      case "magazine": {
        // 简化版：深色拉引与首段留白
        container
          .querySelectorAll("blockquote")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "font-size:18px;line-height:1.7;background:#f6f6f8;border-left:4px solid #111;"
            )
          );
        container
          .querySelectorAll(".wx-divider")
          .forEach((el) =>
            appendInlineStyle(el, "height:1px;background:#e6e6ea;")
          );
        break;
      }
      case "classic": {
        container
          .querySelectorAll("h2")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "border-bottom:1.5px solid #111;padding-bottom:8px;margin-top:28px;"
            )
          );
        container
          .querySelectorAll("blockquote")
          .forEach((el) =>
            appendInlineStyle(el, "background:#f7f7f8;border-left-color:#111;")
          );
        container
          .querySelectorAll(".wx-divider")
          .forEach((el) =>
            appendInlineStyle(el, "background:#111;opacity:0.15;")
          );
        container
          .querySelectorAll("a")
          .forEach((el) => appendInlineStyle(el, "color:#111;"));
        break;
      }
      case "ink": {
        container
          .querySelectorAll("h2")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "border-left:5px solid #222;padding-left:14px;"
            )
          );
        container
          .querySelectorAll("blockquote")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "background:#fbfbfb;border-left-color:#d8d8d8;"
            )
          );
        container
          .querySelectorAll(".wx-divider")
          .forEach((el) => appendInlineStyle(el, "background:#ececec;"));
        break;
      }
      case "ocean": {
        container
          .querySelectorAll("a")
          .forEach((el) => appendInlineStyle(el, "color:#1b6fff;"));
        container
          .querySelectorAll("blockquote")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "background:#e7f0ff;border-left-color:#bfd6ff;"
            )
          );
        break;
      }
      case "rose": {
        container
          .querySelectorAll("h2")
          .forEach((el) => appendInlineStyle(el, "color:#8a1426;"));
        container
          .querySelectorAll("a")
          .forEach((el) => appendInlineStyle(el, "color:#c72440;"));
        container
          .querySelectorAll("blockquote")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "background:#fff2f4;border-left-color:#ffc6cf;"
            )
          );
        container
          .querySelectorAll(".wx-divider")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "height:2px;background:linear-gradient(90deg,#ffe5ea,#ffd6dc);"
            )
          );
        break;
      }
      case "roseviolet": {
        // 蔷薇紫：与提供的 CSS 规范保持一致
        container
          .querySelectorAll("a")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "color:#664D9D;border-bottom:1px solid #664D9D;"
            )
          );
        container
          .querySelectorAll("h2")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "padding-left:10px;border-left:5px solid #DEC6FB;color:#595959;"
            )
          );
        container
          .querySelectorAll("h3")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "border-bottom:2px solid #DEC6FB;color:#595959;"
            )
          );
        container
          .querySelectorAll("blockquote")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "background:#F6EEFF;border:1px solid #DEC6FB;border-left:none;color:#595959;"
            )
          );
        container
          .querySelectorAll("em")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "background:#F6EEFF;color:#595959;font-style:normal;"
            )
          );
        container
          .querySelectorAll(".wx-divider")
          .forEach((el) =>
            appendInlineStyle(el, "height:2px;background:#d9b8fa;")
          );
        break;
      }
      case "notion": {
        container
          .querySelectorAll("h2")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "border-bottom:1px solid #ececec;padding-bottom:6px;"
            )
          );
        container
          .querySelectorAll("blockquote")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "background:#fafafa;border-left-color:#e9e9e9;"
            )
          );
        container
          .querySelectorAll("code:not(pre code)")
          .forEach((el) => appendInlineStyle(el, "background:#f6f7f8;"));
        break;
      }
      case "tech": {
        if (wx) appendInlineStyle(wx, "color:#e6e8ef;background:#0b0f1a;");
        container
          .querySelectorAll("a")
          .forEach((el) => appendInlineStyle(el, "color:#44d1ff;"));
        container
          .querySelectorAll("h2")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "border-left:4px solid #44d1ff;padding-left:12px;color:#bfe9ff;"
            )
          );
        container
          .querySelectorAll("blockquote")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "background:#0e1426;border-left-color:#44d1ff;color:#cdd7ff;"
            )
          );
        container
          .querySelectorAll(".wx-divider")
          .forEach((el) =>
            appendInlineStyle(
              el,
              "background:linear-gradient(90deg,rgba(68,209,255,0.25),rgba(124,77,255,0.25));"
            )
          );
        break;
      }
      default:
        break;
    }

    return wx ? wx.outerHTML : container.innerHTML;
  }

  // 把预览里的内容导出为可粘贴 HTML（使用内联样式，适配公众号）
  function getExportSnippet() {
    let html = markdownToHtml(mdInput.value);
    html = enhanceForDialog(html, tplSelect.value);
    return inlineStylesForWechat(
      html,
      tplSelect.value,
      fontSize.value,
      lineHeight.value
    );
  }

  // 以 HTML 富文本方式复制，兼容回退
  function copyUsingExecCommand(html) {
    const container = document.createElement("div");
    container.setAttribute("contenteditable", "true");
    container.style.position = "fixed";
    container.style.left = "-9999px";
    container.style.top = "0";
    container.innerHTML = html;
    document.body.appendChild(container);
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(container);
    selection.removeAllRanges();
    selection.addRange(range);
    const ok = document.execCommand("copy");
    selection.removeAllRanges();
    document.body.removeChild(container);
    return ok;
  }

  async function copyHtmlWechat() {
    const html = getExportSnippet();
    try {
      if (
        navigator.clipboard &&
        typeof navigator.clipboard.write === "function" &&
        typeof window.ClipboardItem === "function"
      ) {
        const item = new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([html], { type: "text/plain" }),
        });
        await navigator.clipboard.write([item]);
      } else {
        const ok = copyUsingExecCommand(html);
        if (!ok) throw new Error("execCommand copy failed");
      }
      btnCopy.textContent = "已复制";
      setTimeout(() => (btnCopy.textContent = "复制到微信公众号"), 1200);
    } catch (err) {
      // 最后兜底：退回纯文本复制，避免完全不可用
      try {
        await navigator.clipboard.writeText(html);
        btnCopy.textContent = "已复制(纯文本)";
        setTimeout(() => (btnCopy.textContent = "复制到微信公众号"), 1200);
      } catch (e) {
        btnCopy.textContent = "复制失败";
        setTimeout(() => (btnCopy.textContent = "复制到微信公众号"), 1500);
      }
    }
  }

  // 复制到知乎：沿用内联 HTML 片段
  async function copyHtmlZhihu() {
    const html = getExportSnippet();
    try {
      if (
        navigator.clipboard &&
        typeof navigator.clipboard.write === "function" &&
        typeof window.ClipboardItem === "function"
      ) {
        const item = new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([html], { type: "text/plain" }),
        });
        await navigator.clipboard.write([item]);
      } else {
        const ok = copyUsingExecCommand(html);
        if (!ok) throw new Error("execCommand copy failed");
      }
      if (btnCopyZhihu) {
        btnCopyZhihu.textContent = "已复制";
        setTimeout(() => (btnCopyZhihu.textContent = "复制到知乎"), 1200);
      }
    } catch (err) {
      try {
        await navigator.clipboard.writeText(html);
        if (btnCopyZhihu) {
          btnCopyZhihu.textContent = "已复制(纯文本)";
          setTimeout(() => (btnCopyZhihu.textContent = "复制到知乎"), 1200);
        }
      } catch (e) {
        if (btnCopyZhihu) {
          btnCopyZhihu.textContent = "复制失败";
          setTimeout(() => (btnCopyZhihu.textContent = "复制到知乎"), 1500);
        }
      }
    }
  }

  function downloadHtml() {
    let html = markdownToHtml(mdInput.value);
    html = enhanceForDialog(html, tplSelect.value);
    const exportHtml = buildExportHtml(
      html,
      tplSelect.value,
      fontSize.value,
      lineHeight.value
    );
    const blob = new Blob([exportHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "md2wx.html";
    a.click();
    URL.revokeObjectURL(url);
  }

  // 事件绑定
  btnSample.addEventListener("click", () => {
    applySampleForCurrentTheme(true);
  });
  btnClear.addEventListener("click", () => {
    mdInput.value = "";
    doConvert();
  });
  btnConvert.addEventListener("click", doConvert);
  btnCopy.addEventListener("click", copyHtmlWechat);
  if (btnCopyZhihu) btnCopyZhihu.addEventListener("click", copyHtmlZhihu);
  mdInput.addEventListener("input", doConvert);
  mdInput.addEventListener("scroll", syncScroll);
  tplSelect.addEventListener("change", () => {
    // 若当前仍是示例内容，则随主题切换示例；否则仅刷新预览
    if ((mdInput.value || "").trim() === (lastAppliedSample || "").trim()) {
      applySampleForCurrentTheme(true);
    } else {
      doConvert();
    }
  });
  fontSize.addEventListener("input", doConvert);
  lineHeight.addEventListener("input", doConvert);
  if (docTitle) docTitle.addEventListener("input", applyPreviewTitle);

  // Markdown 工具栏交互
  function surroundSelection(prefix, suffix = prefix) {
    const start = mdInput.selectionStart || 0;
    const end = mdInput.selectionEnd || 0;
    const before = mdInput.value.slice(0, start);
    const selected = mdInput.value.slice(start, end);
    const after = mdInput.value.slice(end);
    const next = `${before}${prefix}${selected}${suffix}${after}`;
    mdInput.value = next;
    const cursor = start + prefix.length + selected.length + suffix.length;
    mdInput.focus();
    mdInput.setSelectionRange(cursor, cursor);
    doConvert();
  }

  function insertAtLineStart(token) {
    const start = mdInput.selectionStart || 0;
    const value = mdInput.value;
    const lineStart = value.lastIndexOf("\n", start - 1) + 1;
    const next = value.slice(0, lineStart) + token + value.slice(lineStart);
    mdInput.value = next;
    mdInput.focus();
    mdInput.setSelectionRange(start + token.length, start + token.length);
    doConvert();
  }

  function insertBlock(text) {
    const start = mdInput.selectionStart || 0;
    const next =
      mdInput.value.slice(0, start) + text + mdInput.value.slice(start);
    mdInput.value = next;
    mdInput.focus();
    mdInput.setSelectionRange(start + text.length, start + text.length);
    doConvert();
  }

  if (toolbar) {
    if (btnBold)
      btnBold.addEventListener("click", () => surroundSelection("**"));
    if (btnItalic)
      btnItalic.addEventListener("click", () => surroundSelection("*"));
    if (btnCode)
      btnCode.addEventListener("click", () => surroundSelection("`"));
    if (btnH1) btnH1.addEventListener("click", () => insertAtLineStart("# "));
    if (btnH2) btnH2.addEventListener("click", () => insertAtLineStart("## "));
    if (btnH3) btnH3.addEventListener("click", () => insertAtLineStart("### "));
    if (btnQuote)
      btnQuote.addEventListener("click", () => insertAtLineStart("> "));
    if (btnUl) btnUl.addEventListener("click", () => insertAtLineStart("- "));
    if (btnOl) btnOl.addEventListener("click", () => insertAtLineStart("1. "));
    if (btnLink)
      btnLink.addEventListener("click", () =>
        surroundSelection("[", "](https://)")
      );
    if (btnImage)
      btnImage.addEventListener("click", () =>
        insertBlock("\n![](https://)\n")
      );
    if (btnHr)
      btnHr.addEventListener("click", () => insertBlock("\n\n---\n\n"));
  }

  // 首次渲染：默认主题为 violet，并填充对应示例
  tplSelect.value = "violet";
  applySampleForCurrentTheme(true);
  // 初次同步滚动
  syncScroll();
})();
