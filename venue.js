const shopOrigin = "https://implementation-lilac.vercel.app";
const ticketPath = /^\/popup\/ticket\/([0-9a-f]{24}\.[\w-]{43})$/;
const width = 1000;
const height = 600;
const radius = 21;
const door = { x: 468, y: 253, w: 18, h: 107 };
const stations = {
  tablet: { x: 165, y: 202, label: "등록 테이블", action: "현장 등록 화면 열기" },
  waiting: { x: 160, y: 311, label: "대기 구역", action: "휴대폰에서 대기표 확인" },
  gate: { x: 430, y: 306, label: "입장 게이트", action: "쇼핑몰 입장 확인" },
  counter: { x: 793, y: 459, label: "쇼핑 카운터", action: "실제 팝업 쇼핑몰 열기" },
};
const spots = [
  { x: 32, y: 36, w: 401, h: 196, style: "foyer", label: "접수 로비", align: "start" },
  { x: 44, y: 243, w: 289, h: 218, style: "queue", label: "대기 구역", detail: "휴대폰으로 대기표 확인", align: "end" },
  { x: 492, y: 36, w: 466, h: 525, style: "store", label: "팝업 매장", align: "start" },
  { x: 51, y: 522, w: 250, h: 67, style: "sign", label: "현장 입구", detail: "등록 테이블로 이동 ↑" },
  { x: 71, y: 107, w: 184, h: 57, style: "fixture", label: "등록 테이블", detail: "태블릿", solid: true },
  { x: 297, y: 64, w: 121, h: 78, style: "operator-side", label: "운영석", detail: "직원 구역", solid: true },
  { x: 61, y: 265, w: 52, h: 124, style: "fixture", label: "벤치", solid: true },
  { x: 255, y: 265, w: 52, h: 124, style: "fixture", label: "벤치", solid: true },
  { x: 468, y: 0, w: 18, h: 253, style: "wall", solid: true },
  { x: 468, y: 360, w: 18, h: 240, style: "wall", solid: true },
  { ...door, x: 458, w: 39, style: "threshold", label: "게이트" },
  { x: 548, y: 138, w: 160, h: 65, style: "fixture shelf", label: "러닝 의류 매대", solid: true },
  { x: 774, y: 138, w: 154, h: 65, style: "fixture shelf", label: "러닝 장비 매대", solid: true },
  { x: 663, y: 283, w: 199, h: 67, style: "fixture shelf", label: "기념품 매대", solid: true },
  { x: 707, y: 503, w: 188, h: 51, style: "fixture", label: "쇼핑 카운터", solid: true },
];
const walls = spots.filter((spot) => spot.solid);
const statuses = {
  waiting: "입장 대기 중", called: "지금 입장하세요 · 직원 확인 대기",
  admitted: "지금 입장하세요", transferred: "입장 가능",
  missed: "입장 호출 시간이 지났습니다", skipped: "대기가 종료되었습니다",
  revoked: "팝업 접근 권한이 회수되었습니다", purchased: "구매 완료 · 팝업 접근 종료",
  unavailable: "대기표가 만료되었거나 유효하지 않습니다", offline: "대기표를 불러오지 못했습니다",
};
const people = [
  { name: "서연", glyph: "서", color: "#ffd376", x: 120, y: 487 },
  { name: "민준", glyph: "민", color: "#a5dfbc", x: 180, y: 487 },
  { name: "지우", glyph: "지", color: "#cfc4f7", x: 240, y: 487 },
];
const $ = (id) => document.getElementById(id);
const pressed = new Set();
const directions = { w: [0,-1], a: [-1,0], s: [0,1], d: [1,0] };
const arrows = { ArrowUp:"w", ArrowLeft:"a", ArrowDown:"s", ArrowRight:"d" };
let selected = people[0];
let nearby = "";
let lastFrame = 0;

function place(element, { x, y, w, h }) {
  element.style.left = x / width * 100 + "%";
  element.style.top = y / height * 100 + "%";
  if (w) element.style.width = w / width * 100 + "%";
  if (h) element.style.height = h / height * 100 + "%";
}
for (const spot of spots) {
  const block = document.createElement("div");
  block.className = "feature zone " + spot.style;
  if (spot.align) {
    block.style.alignContent = spot.align;
    block.style.paddingBlock = "8px";
  }
  if (spot.label) {
    const name = document.createElement("strong");
    name.textContent = spot.label;
    block.append(name);
  }
  if (spot.detail) {
    const detail = document.createElement("small");
    detail.textContent = spot.detail;
    block.append(detail);
  }
  place(block, spot);
  $("scenery").append(block);
}
for (const person of people) {
  const picker = document.createElement("button");
  picker.type = "button";
  picker.textContent = person.name;
  picker.addEventListener("click", () => select(person));
  $("visitors").append(picker);

  const avatar = document.createElement("button");
  avatar.type = "button";
  avatar.className = "avatar";
  avatar.style.setProperty("--avatar", person.color);
  avatar.setAttribute("aria-label", person.name + " 휴대폰 보기");
  avatar.textContent = person.glyph;
  const name = document.createElement("span");
  name.textContent = person.name;
  name.setAttribute("aria-hidden", "true");
  avatar.append(name);
  avatar.addEventListener("click", () => select(person));
  place(avatar, person);
  $("avatars").append(avatar);
  Object.assign(person, { picker, avatar, token:null, status:null, expiresAt:0, lastChecked:0 });
}

function select(person) {
  selected = person;
  for (const item of people) {
    item.picker.setAttribute("aria-pressed", String(item === person));
    item.avatar.setAttribute("aria-pressed", String(item === person));
  }
  $("ticket-link").value = "";
  $("notice").textContent = "";
  renderPhone();
  renderLocation();
  scrollToPerson();
}
function ready(person) {
  return ["admitted", "transferred"].includes(person.status?.status);
}
function canEnter(person) {
  const now = Date.now();
  return Boolean(person.token && ready(person) && person.expiresAt > now && now - person.lastChecked < 15000);
}
function renderPhone() {
  const { status, token, name } = selected;
  $("phone-title").textContent = name + "의 휴대폰";
  $("ticket-status").textContent = status
    ? statuses[status.status] ?? "대기표 확인 중"
    : token ? "대기표 확인 중" : "받은 대기표를 연결하세요";
  $("ticket-number").hidden = !status?.number;
  $("ticket-number").textContent = status?.number ? status.number + "번" : "";
  $("ticket-stats").hidden = status?.status !== "waiting";
  $("rank").textContent = status?.status === "waiting" ? (status.ahead + 1) + "번째" : "";
  $("wait").textContent = status?.status === "waiting" ? status.estimatedWait : "";
  $("real-ticket").hidden = !token;
  if (token) $("real-ticket").href = shopOrigin + "/popup/ticket/" + token;
  else $("real-ticket").removeAttribute("href");
  $("reset-ticket").hidden = !token;
}
function renderLocation() {
  nearby = Object.keys(stations).find((key) => {
    const spot = stations[key];
    return Math.hypot(spot.x - selected.x, spot.y - selected.y) < 71;
  }) ?? "";
  const station = stations[nearby];
  const admitted = canEnter(selected);
  $("scenery").querySelector(".threshold").classList.toggle("open", admitted);
  $("location").textContent = station?.label ?? (selected.x > door.x ? "팝업 매장" : "WASD로 등록 테이블 또는 대기 구역에 이동하세요.");
  $("interact").textContent = station?.action ?? "가까운 장소 이용";
  if (nearby === "gate" && admitted) $("interact").textContent = "입장 확인 완료";
  $("interact").disabled = !station || (nearby === "gate" && (!ready(selected) || admitted))
    || (nearby === "counter" && !admitted);
}
function closeRoom(person) {
  person.expiresAt = 0;
  if (person.x >= door.x - radius) {
    person.x = stations.gate.x;
    person.y = stations.gate.y;
    place(person.avatar, person);
  }
}
async function refreshTicket(person) {
  const token = person.token;
  if (!token || person.loadingToken === token) return;
  person.loadingToken = token;
  try {
    const response = await fetch(shopOrigin + "/popup/venue-status", {
      method: "POST", credentials: "omit", redirect: "error",
      headers: { "Content-Type":"application/json" }, body: JSON.stringify({ ticket:token }),
      signal: AbortSignal.timeout(6000),
    });
    const status = response.status === 404 ? { status:"unavailable" } : await response.json();
    if (!response.ok && response.status !== 404) throw new Error("ticket request failed");
    if (person.token !== token) return;
    person.lastChecked = Date.now();
    person.status = status;
    if (!ready(person)) closeRoom(person);
  } catch {
    if (person.token !== token) return;
    person.status = { status:"offline" };
    closeRoom(person);
  } finally {
    if (person.loadingToken === token) person.loadingToken = null;
    if (selected === person) {
      renderPhone();
      renderLocation();
    }
  }
}
$("ticket-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const url = URL.parse($("ticket-link").value.trim());
  const match = url?.pathname.match(ticketPath);
  if (url?.origin !== shopOrigin || !match || url.username || url.password) {
    $("notice").textContent = "기존 쇼핑몰에서 보낸 개인 대기표 링크를 입력하세요.";
    return;
  }
  if (people.some((person) => person !== selected && person.token === match[1])) {
    $("notice").textContent = "이미 다른 방문객 휴대폰에 연결된 대기표입니다.";
    return;
  }
  if (selected.token !== match[1]) {
    closeRoom(selected);
    selected.connection = null;
    selected.token = match[1];
    selected.status = null;
  }
  $("ticket-link").value = "";
  $("notice").textContent = "";
  renderPhone();
  renderLocation();
  void refreshTicket(selected);
});
$("reset-ticket").addEventListener("click", () => {
  Object.assign(selected, { token:null, status:null, connection:null, lastChecked:0 });
  closeRoom(selected);
  renderPhone();
  renderLocation();
});

function interact() {
  if (!nearby || $("interact").disabled) return;
  const notice = $("notice");
  if (nearby === "tablet") {
    window.open(shopOrigin + "/popup/kiosk", "_blank", "noopener,noreferrer");
    notice.textContent = "운영자가 연결한 태블릿에서 접수합니다. 문자를 받으면 대기표 링크를 휴대폰에 입력하세요.";
  } else if (nearby === "waiting") {
    $("ticket-link").focus();
    notice.textContent = "문자로 받은 개인 대기표에서 현재 순번과 예상 대기 시간을 확인합니다.";
    void refreshTicket(selected);
  } else if (nearby === "gate") {
    const challenge = crypto.randomUUID();
    const query = new URLSearchParams({ ticket: selected.token, challenge, venue: location.origin });
    const source = window.open(shopOrigin + "/popup/venue-access?" + query,
      "_blank", "popup,width=590,height=680");
    if (source) {
      selected.connection = { source, challenge, token:selected.token };
      notice.textContent = "새 창에서 입장을 확인한 뒤 이 화면으로 돌아오세요.";
    } else {
      notice.textContent = "팝업 차단을 해제하고 입장 확인을 다시 눌러 주세요.";
    }
  } else {
    window.open(shopOrigin + "/popup/venue-access?shop=1&ticket=" + selected.token,
      "_blank", "popup,noopener,noreferrer,width=1080,height=780");
    notice.textContent = "쇼핑몰 새 창에서 입장권을 다시 확인합니다. 창이 보이지 않으면 팝업 차단 설정을 확인하세요.";
  }
}
$("interact").addEventListener("click", interact);
window.addEventListener("message", (event) => {
  if (event.origin !== shopOrigin || event.data?.type !== "sunheart:admitted") return;
  const person = people.find(({ connection, token }) => connection?.source === event.source
    && connection.challenge === event.data.challenge && connection.token === token);
  if (!person || !ready(person) || !Number.isFinite(event.data.expiresAt) || event.data.expiresAt <= Date.now()) return;
  person.connection = null;
  person.expiresAt = event.data.expiresAt;
  if (person === selected) {
    $("notice").textContent = "입장이 확인됐습니다. 게이트를 지나 쇼핑 카운터로 이동하세요.";
    renderLocation();
  }
});

function scrollToPerson() {
  const view = $("floor-scroll");
  const x = selected.x / width * $("floor").clientWidth;
  if (x < view.scrollLeft + 36) view.scrollLeft = x - 36;
  if (x > view.scrollLeft + view.clientWidth - 36) view.scrollLeft = x - view.clientWidth + 36;
}
function canMove(x, y) {
  if (x < radius || y < radius || x > width - radius || y > height - radius) return false;
  const intersects = (box) => x + radius > box.x && x - radius < box.x + box.w
    && y + radius > box.y && y - radius < box.y + box.h;
  return !walls.some(intersects) && (canEnter(selected) || !intersects(door));
}
function move(now) {
  const dt = Math.min((now - lastFrame) / 1000, 0.04);
  lastFrame = now;
  if (!canEnter(selected) && (selected.expiresAt || selected.x > door.x)) {
    closeRoom(selected);
    renderLocation();
  }
  let x = 0, y = 0;
  for (const key of pressed) {
    const [dx, dy] = directions[key];
    x += dx;
    y += dy;
  }
  if (x || y) {
    const distance = dt * 223 / Math.hypot(x, y);
    if (canMove(selected.x + x * distance, selected.y)) selected.x += x * distance;
    if (canMove(selected.x, selected.y + y * distance)) selected.y += y * distance;
    place(selected.avatar, selected);
    renderLocation();
    scrollToPerson();
  }
  requestAnimationFrame(move);
}
window.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.target instanceof HTMLInputElement) return;
  const key = arrows[event.key] ?? event.key.toLowerCase();
  if (key === "e" && !event.repeat) interact();
  if (!(key in directions)) return;
  event.preventDefault();
  pressed.add(key);
});
window.addEventListener("keyup", (event) => pressed.delete(arrows[event.key] ?? event.key.toLowerCase()));
window.addEventListener("blur", () => pressed.clear());
for (const button of document.querySelectorAll(".dpad button")) {
  button.addEventListener("pointerdown", (event) => {
    button.setPointerCapture(event.pointerId);
    pressed.add(button.dataset.key);
  });
  button.addEventListener("lostpointercapture", () => pressed.delete(button.dataset.key));
}
window.setInterval(() => {
  if (!document.hidden) for (const person of people) void refreshTicket(person);
}, 4000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) for (const person of people) void refreshTicket(person);
});
select(selected);
requestAnimationFrame(move);
