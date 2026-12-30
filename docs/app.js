const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
function toggle(selector, action) {
  const buttons = $$(selector);
  buttons.forEach(
    (button, i) =>
      (button.onclick = () => {
        buttons.forEach((b) => b.setAttribute("aria-pressed", b === button));
        action(button, i);
      }),
  );
}
if ($(".grid")) {
  const cards = $$(".card"),
    grid = $(".grid");
  let filter = "전체",
    limit = 12;
  function show(reset = true) {
    if (reset) limit = 12;
    const query = $("#search").value.trim().toLowerCase();
    const visible = cards.filter(
      (c) =>
        (filter === "전체" || c.dataset.type === filter) &&
        c.textContent.toLowerCase().includes(query),
    );
    const mode = $("#sort").selectedIndex;
    if (mode === 1)
      visible.sort((a, b) =>
        a
          .querySelector("h2")
          .textContent.localeCompare(b.querySelector("h2").textContent, "ko"),
      );
    if (mode === 2)
      visible.sort(
        (a, b) =>
          Number(b.dataset.status === "운영 중") -
          Number(a.dataset.status === "운영 중"),
      );
    cards.forEach((c) => (c.hidden = true));
    for (const c of visible.slice(0, limit)) {
      grid.append(c);
      c.hidden = false;
    }
    $("sup").textContent = String(visible.length).padStart(2, "0");
    $("#empty").hidden = visible.length > 0;
    $("#more").hidden = visible.length <= limit;
  }
  toggle("[data-filter]", (b) => {
    filter = b.dataset.filter;
    show();
  });
  toggle(".views button", (_, i) => grid.classList.toggle("rows", !!i));
  $("#more").onclick = () => {
    limit += 12;
    show(false);
  };
  $("#search").oninput = $("#sort").onchange = () => show();
  show();
}
const preview = document.body.dataset.preview === "true";
const project = $("select[name=project]");
if (project) {
  const slug = new URLSearchParams(location.search).get("project");
  if (slug && Array.from(project.options).some((x) => x.value === slug))
    project.value = slug;
  project.onchange = () => {
    const sale = project.selectedOptions[0]?.dataset.sale === "true";
    const kind = $("select[name=kind]");
    for (const x of kind.options)
      x.disabled = x.dataset.sale === "true" && !sale;
    const options = Array.from(kind.options).filter((x) => !x.disabled);
    kind.value =
      options.find((x) =>
        sale
          ? x.dataset.sale === "true"
          : project.value && x.value.includes("제작"),
      )?.value ||
      options[0]?.value ||
      "";
  };
  project.onchange();
}
if ($("#period"))
  $("#period").onchange = (e) => {
    $$("[data-days]").forEach(
      (x) => (x.hidden = x.dataset.days !== e.target.value),
    );
    $("#noStats").hidden = e.target.value !== "0";
  };
const form = $("main form");
if (form && (form.elements.message || form.elements.settings)) {
  const output = document.createElement("p");
  output.setAttribute("role", "status");
  form.after(output);
  form.addEventListener("submit", (e) => {
    if (
      form.elements.settings &&
      e.submitter?.value !== "cancel" &&
      !form.querySelector("fieldset input:checked")
    ) {
      e.preventDefault();
      output.textContent = "수신할 소식을 하나 이상 선택하세요.";
      return;
    }
    if (form.elements.message && !form.elements.message.value.trim()) {
      e.preventDefault();
      output.textContent = "요청 내용을 입력하세요.";
      return;
    }
    if (!preview) return;
    e.preventDefault();
    if (project) {
      output.textContent = "입력을 확인했습니다. 실제 전송되지 않았습니다.";
      return;
    }
    const button = form.querySelector("button");
    if (!form.dataset.stage) {
      form.dataset.stage = "confirm";
      button.textContent = "구독 확인";
      output.textContent =
        "예시 확인 링크를 열었습니다. 실제 이메일은 발송되지 않습니다.";
    } else if (form.dataset.stage === "confirm") {
      form.dataset.stage = "cancel";
      button.textContent = "구독 해지";
      button.value = "cancel";
      output.textContent = "예시 구독이 확인되었습니다.";
    } else {
      form.reset();
      form.dataset.stage = "";
      button.textContent = "구독 관리 링크 받기 ↗";
      button.value = "";
      output.textContent = "예시 구독이 해지되었습니다.";
    }
  });
}
if ($("#words"))
  $("#words").oninput = (e) => {
    const v = e.target.value;
    $("#count").textContent =
      Array.from(v).length +
      "자 · 공백 제외 " +
      Array.from(v.replace(/\s/g, "")).length +
      "자";
  };
if ($("#layout"))
  $("#layout").onclick = () => $("#frames").classList.toggle("single");
if ($("#topic"))
  $("#topic").onchange = (e) =>
    $$("article").forEach((a, i) => (a.hidden = i !== e.target.selectedIndex));
if ($("#breathe"))
  $("#breathe").onclick = (e) => {
    const button = e.target,
      start = Date.now();
    button.disabled = true;
    function tick() {
      const elapsed = Math.floor((Date.now() - start) / 1000);
      $("#timer").textContent =
        elapsed >= 60
          ? "완료"
          : (elapsed % 10 < 4 ? "들이쉬기" : "내쉬기") +
            " · " +
            (60 - elapsed) +
            "초";
      if (elapsed >= 60) button.disabled = false;
      else setTimeout(tick, 250);
    }
    tick();
  };
if ($("#colors")) {
  $("#colors").onclick = () => {
    $("#palette").replaceChildren();
    for (let i = 0; i < 4; i++) {
      const color =
        "#" +
        Math.floor(Math.random() * 16777216)
          .toString(16)
          .padStart(6, "0");
      const b = document.createElement("button");
      b.style.borderTop = "100px solid " + color;
      b.textContent = color;
      b.onclick = async () => {
        try {
          await navigator.clipboard.writeText(color);
          b.textContent = "복사됨";
        } catch {
          prompt("색상 코드", color);
        }
      };
      $("#palette").append(b);
    }
  };
  $("#colors").click();
}

const roleMenu = $(".role-menu");
if (roleMenu) {
  document.addEventListener("click", (event) => {
    if (!roleMenu.contains(event.target)) roleMenu.open = false;
  });
  roleMenu.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      roleMenu.open = false;
      roleMenu.querySelector("summary").focus();
    }
  });
  roleMenu.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !roleMenu.contains(event.relatedTarget))
      roleMenu.open = false;
  });
}
