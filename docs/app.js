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
toggle("[data-filter]", (b, i) => {
  const cards = $$(".card");
  cards.forEach((c) => (c.hidden = !!i && c.dataset.type !== b.dataset.filter));
  const n = cards.filter((c) => !c.hidden).length;
  $("sup").textContent = String(n).padStart(2, "0");
  $("#empty").hidden = !!n;
});
toggle(".views button", (_, i) => $(".grid").classList.toggle("rows", !!i));
const project = $("[name=project]");
if (project) {
  project.onchange = () => {
    const sale = project.selectedOptions[0].dataset.sale === "true";
    const kind = $("[name=kind]");
    kind.lastElementChild.disabled = !sale;
    kind.selectedIndex = sale ? kind.options.length - 1 : project.value ? 4 : 0;
  };
  project.onchange();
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
