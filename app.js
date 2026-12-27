"use strict";

const polish = `请帮我润色下面这篇文章，读者是第一次接触这个话题的普通人。请保留我的语气、事实和观点，尤其是文中的人名、数字、日期和引用。遇到不确定的地方，请单独列出来问我，先别猜。

先通读全文，找出我最想告诉读者的那件事，把它放在开头。接着按读者会提问的顺序组织段落。每段讲清一件事，长句可以拆开，重复的意思只保留一次。遇到非用不可的专业术语，第一次出现时用一句通俗的话解释清楚。原文有具体例子的地方尽量保留，别把它们改成空泛的总结。

请先给出可以直接使用的完整修改稿，再用三句话说明最重要的改动。如果有需要我核实的内容，放在最后，标出原句和问题。

原文如下：
`;
const groups = [
  ["常用", [
    "ヾ(≧▽≦*)o", [polish, "润色文章 · 长 Prompt"],
    "好的，收到！", "稍等，我看一下～", "谢谢你呀 (´▽｀)", "辛苦啦，早点休息！",
    ["请把以下内容翻译成自然、简洁的中文，保留专有名词和代码。\n", "翻译成中文"],
    "明天见！(｡･ω･)ﾉﾞ"
  ]],
  ["颜文字", ["( •̀ ω •́ )✧", "(～￣▽￣)～", "o(*￣▽￣*)ブ", "( •̀ .̫ •́ )✧", "(❁´◡`❁)", "Σ(っ °Д °;)っ", "(˘･_･˘)", "♪(´▽｀)"]],
  ["客服回复", ["您好，请问有什么可以帮您？", "麻烦发一下订单号，我帮您查查。", "今天下单，明天就能发货。", "包裹已发出，快递单号是：", "请在订单详情里点「申请售后」，选择退换货原因后提交。", "问题已经解决了，感谢您的耐心等待！"]],
  ["Prompt", [
    ["请按主题整理以下会议记录，分别列出达成的共识、待讨论的问题和行动项。行动项请写明负责人和截止日期，原文没提到的标为待确认。\n", "整理会议记录"],
    ["请检查下面的代码。按影响程度列出问题、触发条件和修复建议，每个问题附一个最小复现示例。\n", "检查代码"],
    ["请用适合初学者的语言，逐步解释下面的概念。给出一个具体例子，最后出一道练习题。\n", "解释一个概念"],
    ["请提取下文的核心观点，每个观点附上原文中对应的证据。最后写一句话摘要。\n", "提炼核心观点"],
    ["请根据下面的内容拟五个简短、准确的标题，每个不超过二十个字。\n", "帮我起标题"]
  ]],
  ["代码片段", ["git status --short", "console.log();", "python -m http.server 8000", "git log --oneline -10", ["if __name__ == \"__main__\":\n    main()", "Python 入口"], "display: flex;"]]
].map(([group, items]) => ({
  group, columns: 2, item_height: 46,
  phrases: items.map(item => {
    const [text, remark] = Array.isArray(item) ? item : [item, ""];
    return { text, remark, hotkey: "" };
  })
}));

const byId = id => document.getElementById(id);
const list = byId("phrases");
const tabs = byId("groups");
const search = byId("searchBox");
const draft = byId("draft");
const historyBox = byId("history");
const editor = byId("editor");
const editMode = byId("editMode");
const category = byId("category");
const content = byId("content");
const backup = byId("backup");
const digitKeys = byId("digitKeys");
const keys = "1234567890";
let current = 0;
let results = [];
let selected = 0;
let editing = false;
let original = null;
let insertionEnd = null;
let imeKey = "";

function selectPhrase(index, focus) {
  if (!results.length) return;
  selected = (index + results.length) % results.length;
  for (const [i, button] of Array.from(list.children).entries()) {
    button.tabIndex = i === selected ? 0 : -1;
    button.setAttribute("aria-selected", String(i === selected));
  }
  const button = list.children[selected];
  if (focus) button.focus({ preventScroll: true });
  const top = button.offsetTop;
  if (top < list.scrollTop) list.scrollTop = top;
  if (top + button.offsetHeight > list.scrollTop + list.clientHeight) {
    list.scrollTop = top + button.offsetHeight - list.clientHeight;
  }
  if (focus) button.scrollIntoView({ block: "nearest" });
}

function render() {
  const query = search.value.trim().toLowerCase();
  results = query ? groups.flatMap(g => g.phrases).filter(p =>
    [p.text, p.remark].some(value => value.toLowerCase().includes(query))
  ) : groups[current].phrases;
  const menu = byId("groupMenu");
  const group = query ? "全部" : groups[current].group;
  menu.querySelector("span").textContent = group;
  menu.setAttribute("aria-label", group + "，显示或隐藏短语分组");
  Array.from(tabs.children).forEach((button, i) => button.setAttribute("aria-pressed", String(!query && current === i)));
  list.replaceChildren();
  list.setAttribute("role", results.length ? "listbox" : "status");
  const name = query ? "搜索结果" : groups[current].group + "短语";
  list.setAttribute("aria-label", name + (editing ? "，选择要编辑的短语" : "，选择后输入"));
  list.scrollTop = 0;
  byId("keyRange").hidden = results.length < 2;
  byId("lastKey").textContent = results.length >= keys.length ? "9、0" : String(results.length);
  byId("hint").hidden = !results.length || editing;
  byId("editHint").hidden = !editing;
  if (!results.length) {
    const empty = document.createElement("p");
    empty.textContent = query ? "没找到，换个词试试？" : "点「＋」添加第一条短语";
    list.append(empty);
    return;
  }
  results.forEach((phrase, i) => {
    const button = document.createElement("button");
    button.setAttribute("role", "option");
    const key = digitKeys.checked && keys[i];
    if (key) button.setAttribute("aria-keyshortcuts", key);
    const label = document.createElement("span");
    label.textContent = phrase.remark || phrase.text;
    button.title = phrase.text;
    button.classList.toggle("remark", Boolean(phrase.remark));
    button.append(label);
    if (editing || key) {
      const badge = document.createElement("b");
      badge.textContent = editing ? "✎" : key;
      badge.setAttribute("aria-hidden", "true");
      button.append(badge);
    }
    button.onfocus = () => {
      if (i !== selected) selectPhrase(i, false);
    };
    button.onclick = () => activate(i);
    list.append(button);
  });
  selectPhrase(0, false);
}

function changeGroup(index) {
  search.value = "";
  current = index;
  render();
}

groups.forEach(({ group }, i) => {
  const button = document.createElement("button");
  button.textContent = group;
  button.onclick = () => changeGroup(i);
  tabs.append(button);
  category.add(new Option(group, String(i)));
});
byId("groupMenu").onclick = event => {
  tabs.hidden = !tabs.hidden;
  event.currentTarget.setAttribute("aria-expanded", String(!tabs.hidden));
};
search.oninput = render;
digitKeys.onchange = () => {
  const previous = selected;
  render();
  selectPhrase(previous, false);
};

function updateDraft() {
  if (!draft.value) insertionEnd = null;
  byId("chatForm").classList.toggle("long", draft.value.length > 70 || draft.value.includes("\n"));
  byId("send").disabled = !draft.value.trim();
  byId("count").textContent = draft.value ? Array.from(draft.value).length + " 字" : "";
}
function activate(index) {
  const phrase = results[index];
  if (!phrase) return;
  selectPhrase(index, true);
  if (editing) return openEditor(phrase);
  const start = draft.selectionStart;
  const previousHeight = draft.scrollHeight;
  draft.setRangeText(phrase.text, start, draft.selectionEnd, "end");
  insertionEnd = draft.selectionEnd;
  updateDraft();
  if (matchMedia("(max-width:760px)").matches) {
    byId("chatForm").scrollIntoView({ block: "nearest" });
  } else {
    draft.scrollIntoView({ block: "nearest" });
  }
  if (draft.selectionEnd !== draft.value.length) return;
  draft.scrollTop = phrase.text.length > 70 ? previousHeight - draft.clientHeight : draft.scrollHeight;
}
draft.oninput = updateDraft;
draft.onpointerdown = () => { insertionEnd = null; };
draft.onblur = () => { imeKey = ""; };
draft.onkeyup = event => {
  if (event.code === imeKey) imeKey = "";
  // WebKit 用键盘首次进入输入框时会把光标移到开头。
  if (event.key === "Tab" && insertionEnd !== null) draft.setSelectionRange(insertionEnd, insertionEnd);
  insertionEnd = null;
};
function composing(event) {
  return event.isComposing || event.keyCode === 229 || event.key === "Process";
}

draft.onkeydown = e => {
  if (composing(e)) {
    // 输入法上屏后的首个重复按键在部分浏览器中仍可能是 repeat=false。
    if (/^(?:Digit\d|Numpad\d|Enter|NumpadEnter)$/.test(e.code)) imeKey = e.code;
    return;
  }
  if (imeKey && e.code === imeKey) return e.preventDefault();
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    if (!e.repeat) byId("chatForm").requestSubmit();
  }
  if (e.key === "Escape") {
    if (results.length) selectPhrase(selected, true);
    else search.focus();
  }
};
byId("chatForm").onsubmit = e => {
  e.preventDefault();
  if (!draft.value.trim()) return;
  const bubble = document.createElement("p");
  bubble.className = "bubble outgoing";
  bubble.textContent = draft.value;
  historyBox.append(bubble);
  draft.value = "";
  updateDraft();
  historyBox.scrollTop = Math.min(historyBox.scrollHeight, bubble.offsetTop - 10);
  selectPhrase(selected, true);
};
byId("reset").onclick = () => {
  historyBox.querySelectorAll(".outgoing").forEach(item => item.remove());
  draft.value = "";
  updateDraft();
  selectPhrase(0, true);
};

window.addEventListener("keydown", event => {
  const { key, code } = event;
  if (composing(event) || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      document.querySelector("dialog[open]")) return;
  const target = document.activeElement;
  if (key === "Escape" && target.closest(".panel")) {
    if (target === search || search.value) {
      changeGroup(current);
      selectPhrase(0, true);
    } else if (editing) {
      const previous = selected;
      setEditing(false);
      selectPhrase(previous, true);
    } else return;
    event.preventDefault();
    return;
  }
  const onPage = target === document.body;
  if (!onPage && target !== search && !list.contains(target) && !tabs.contains(target)) return;
  const rect = list.getBoundingClientRect();
  if (!results.length || rect.bottom <= 0 || rect.top >= innerHeight) return;
  if (key === "Enter" && tabs.contains(target)) return;
  if (target === search && !["ArrowUp", "ArrowDown", "Enter"].includes(key)) return;
  // 小键盘只认实际打出的数字：NumLock 关闭时它是方向键，不能按键位当数字
  const digit = /^\d$/.test(key) ? key : /^Digit(\d)$/.exec(code)?.[1];
  if (digit) {
    if (!digitKeys.checked || event.target === draft || event.target === search) return;
    const index = keys.indexOf(digit);
    if (!results[index]) return;
    event.preventDefault();
    if (!event.repeat) activate(index);
    return;
  }
  const step = { ArrowUp: -2, ArrowDown: 2, ArrowLeft: -1, ArrowRight: 1 }[key];
  if (list.contains(target) && (key === "Home" || key === "End")) {
    selectPhrase(key === "Home" ? 0 : results.length - 1, true);
  } else if (step) {
    let next = selected + step;
    if (step === 2 && next >= results.length) next = selected % 2;
    if (step === -2 && next < 0) {
      next = results.length - 1;
      if (next % 2 !== selected % 2) next--;
    }
    selectPhrase(target === search ? 0 : next, true);
  } else if (key === "Enter") {
    if (!event.repeat) activate(selected);
  } else return;
  event.preventDefault();
}, true);

function setEditing(value) {
  editing = value;
  editMode.setAttribute("aria-pressed", String(value));
  editMode.querySelector("span").textContent = value ? "完成编辑" : "编辑短语";
  render();
}
editMode.onclick = () => setEditing(!editing);
document.querySelectorAll("[data-group]").forEach(link => {
  link.onclick = () => {
    if (tabs.hidden) byId("groupMenu").click();
    setEditing(false);
    changeGroup(Number(link.dataset.group));
    selectPhrase(0, true);
  };
});
function openEditor(phrase) {
  original = phrase;
  byId("editorTitle").textContent = phrase ? "编辑短语" : "添加短语";
  category.selectedIndex = phrase ? groups.findIndex(g => g.phrases.includes(phrase)) : current;
  content.value = phrase?.text ?? "";
  content.setCustomValidity("");
  byId("remark").value = phrase?.remark ?? "";
  editor.showModal();
}
byId("add").onclick = () => openEditor(null);
content.oninput = () => content.setCustomValidity("");
byId("editForm").onsubmit = event => {
  event.preventDefault();
  if (!content.value.trim()) {
    content.setCustomValidity("请输入短语内容");
    return content.reportValidity();
  }
  const phrase = original || { hotkey: "" };
  phrase.text = content.value;
  phrase.remark = byId("remark").value.trim();
  const destination = groups[category.selectedIndex].phrases;
  if (!destination.includes(phrase)) {
    const source = groups.find(g => g.phrases.includes(phrase));
    if (source) source.phrases.splice(source.phrases.indexOf(phrase), 1);
    destination.push(phrase);
  }
  editor.close();
  search.value = "";
  current = category.selectedIndex;
  setEditing(false);
  selectPhrase(destination.indexOf(phrase), true);
};

byId("export").onclick = () => {
  const total = groups.reduce((sum, g) => sum + g.phrases.length, 0);
  byId("summary").textContent = `包含全部 ${groups.length} 个分组、${total} 条短语（含示例）和一份初始设置，关闭开机自启。`;
  byId("exportError").textContent = "";
  backup.showModal();
};
byId("saveFile").onclick = async () => {
  try {
    const file = await makeBackup(groups);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([file], { type: "application/octet-stream" }));
    link.download = "QuickSay备份_" + new Date().toISOString().slice(0, 10);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    backup.close();
  } catch (error) {
    byId("exportError").textContent = error.message;
  }
};
byId("password").onclick = async () => {
  const status = byId("status");
  try {
    await navigator.clipboard.writeText("star");
    status.textContent = "已复制提取码 star";
  } catch {
    status.textContent = "请手动复制提取码 star";
  }
  setTimeout(() => { status.textContent = ""; }, 2500);
};
function showImage() {
  byId("lightbox").querySelector("img").src = document.querySelector(".preview img").src;
  byId("lightbox").showModal();
  const image = byId("original");
  image.scrollTo((image.scrollWidth - image.clientWidth) / 2, 0);
}
byId("enlarge").onclick = showImage;
document.querySelector(".preview").onclick = showImage;
document.querySelectorAll("[data-close]").forEach(button => {
  button.onclick = () => button.closest("dialog").close();
});
byId("lightbox").onclick = e => {
  if (e.target === byId("lightbox")) byId("lightbox").close();
};

function offerHint() {
  const key = "quicksay.hintSeen";
  try { if (localStorage.getItem(key)) return; } catch {}

  const demo = byId("demo");
  const hint = document.createElement("small");
  hint.textContent = "点我试试";
  hint.setAttribute("aria-hidden", "true");
  const timer = setTimeout(() => {
    list.firstElementChild.append(hint);
    remember();
    setTimeout(dismiss, 5000);
  }, 3500);

  function remember() {
    try { localStorage.setItem(key, "1"); } catch {}
  }
  function dismiss() {
    clearTimeout(timer);
    hint.remove();
    remember();
    demo.removeEventListener("pointerdown", dismiss);
    demo.removeEventListener("focusin", dismiss);
  }
  demo.addEventListener("pointerdown", dismiss);
  demo.addEventListener("focusin", dismiss);
}

render();
offerHint();
