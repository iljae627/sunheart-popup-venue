import { createVenue, places } from "./scene.js";

const shop = "https://implementation-lilac.vercel.app";
const ticketPath = /^\/popup\/ticket\/([a-f0-9]{24}\.[\w-]{43})$/;
const statusLabels = {
  waiting:"입장 대기 중", called:"지금 입장하세요 · 직원 확인 대기",
  admitted:"지금 입장하세요", transferred:"입장 가능",
  missed:"입장 호출 시간이 지났습니다", skipped:"대기가 종료되었습니다",
  dayEnded:"해당 운영일이 끝났습니다 · 현장에서 다시 등록하세요",
  revoked:"팝업 접근 권한이 회수되었습니다", purchased:"구매 완료 · 팝업 접근 종료",
  unavailable:"대기표가 만료되었거나 유효하지 않습니다", offline:"대기표를 불러오지 못했습니다",
};
const $ = (id) => document.getElementById(id);
const keys = new Set();
const won = new Intl.NumberFormat("ko-KR");
const connectionWindow = "sunheart-cart-" + crypto.randomUUID();
let scene;
let ticket = null;
let ticketStatus = null;
let ticketCheckedAt = 0;
let loadingTicket = null;
let popup = null;
let cartAccess = null;
let activeProduct = null;
let busy = false;
let nearby = null;
let gate = false;
let lastLocation = "";

function notice(message) {
  $("notice").textContent = message;
}

function ready() {
  return Boolean(ticket && Date.now()-ticketCheckedAt < 15000
    && ["admitted","transferred"].includes(ticketStatus?.status));
}

function connected() {
  return Boolean(cartAccess && cartAccess.expiresAt > Date.now());
}

function productPhoto(path) {
  if (typeof path !== "string" || !/^\/(store\/marathon\/|media\/products\/)[\w./-]+$/.test(path)) return "";
  return shop + path;
}

function setProduct(product) {
  activeProduct = product;
  $("product").hidden = !product;
  $("reticle").classList.toggle("target", Boolean(product));
  if (!product) return;
  $("product-name").textContent = product.name;
  $("product-subtitle").textContent = product.subtitle ?? "";
  $("product-description").textContent = product.description ?? "";
  $("product-price").textContent = won.format(product.price) + "원";
  $("product-stock").textContent = product.stock ? "재고 " + product.stock + "개" : "품절";
  $("product-image").hidden = !product.image;
  if (product.image) {
    $("product-image").src = product.image;
    $("product-image").alt = product.name;
  }
  const specs = $("product-specs");
  specs.replaceChildren();
  for (const [name, value] of product.specs ?? []) {
    const row = document.createElement("div");
    const key = document.createElement("dt");
    const detail = document.createElement("dd");
    key.textContent = name;
    detail.textContent = value;
    row.append(key,detail);
    specs.append(row);
  }
  updateAdd();
}

function updateAdd() {
  $("add").disabled = busy || !activeProduct?.stock || !connected() || !gate;
}

function clearConnection() {
  cartAccess = null;
  popup = null;
  $("connect").textContent = "쇼핑몰 계정 연결";
  $("cart-count").hidden = true;
  scene?.setProducts([]);
  setProduct(null);
  lastLocation = "";
}

function renderTicket() {
  $("ticket-number").hidden = !ticketStatus?.number;
  $("ticket-number").textContent = ticketStatus?.number ? ticketStatus.number + "번" : "";
  $("ticket-status").textContent = ticket
    ? statusLabels[ticketStatus?.status] ?? "대기표 확인 중" : "받은 대기표를 연결하세요";
  $("ticket-stats").hidden = ticketStatus?.status !== "waiting";
  $("rank").textContent = ticketStatus?.status === "waiting" ? (ticketStatus.ahead+1) + "번째" : "";
  $("wait").textContent = ticketStatus?.status === "waiting" ? ticketStatus.estimatedWait : "";
  $("reset-ticket").hidden = !ticket;
  $("real-ticket").hidden = !ticket;
  if (ticket) $("real-ticket").href = shop + "/popup/ticket/" + ticket;
  else $("real-ticket").removeAttribute("href");
}

function step(x,z) {
  const approved = ready();
  if (gate !== approved) {
    gate = approved;
    scene?.setGate(gate);
    if (!gate) clearConnection();
    lastLocation = "";
  }
  if (cartAccess && !connected()) {
    clearConnection();
    notice("장바구니 연결이 만료되었습니다. 쇼핑몰 계정을 다시 연결해 주세요.");
  }
  $("connect").disabled = !gate || connected();
  const station = Object.values(places).find((place) => Math.hypot(x-place.x,z-place.z) < 1.7);
  nearby = station ?? null;
  const inShop = x > .3;
  const key = (nearby?.label ?? (inShop ? "매장" : "입구")) + gate + connected();
  if (lastLocation === key) return;
  lastLocation = key;
  $("zone").textContent = nearby?.label ?? (inShop ? "팝업 매장" : "현장 입구");
  let prompt;
  if (nearby === places.gate) {
    prompt = gate ? "입장 승인 완료 · 열린 게이트를 지나세요." : "운영자가 입장을 승인하면 게이트가 열립니다.";
  } else if (nearby === places.counter && connected()) {
    prompt = "E · 실제 쇼핑몰 장바구니 열기";
  } else if (nearby?.action) {
    prompt = "E · " + nearby.action;
  } else if (inShop) {
    prompt = connected() ? "매대 상품 쪽으로 다가가 화면 중앙으로 바라보세요." : "쇼핑몰 계정을 연결하면 매대에 상품이 표시됩니다.";
  } else {
    prompt = "등록 테이블에서 접수하고 휴대폰에 개인 대기표를 연결하세요.";
  }
  $("prompt").textContent = prompt;
  $("interact").hidden = !nearby?.action;
  $("interact").textContent = nearby === places.counter && connected() ? "장바구니 열기" : nearby?.action ?? "";
}

async function refreshTicket() {
  const requested = ticket;
  if (!requested || loadingTicket === requested) return;
  loadingTicket = requested;
  try {
    const response = await fetch(shop + "/popup/venue-status", {
      method:"POST", credentials:"omit", redirect:"error",
      headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ ticket:requested }),
      signal:AbortSignal.timeout(6000),
    });
    if (!response.ok && response.status !== 404) throw new Error("ticket");
    const status = response.status === 404 ? { status:"unavailable" } : await response.json();
    if (requested !== ticket) return;
    ticketCheckedAt = Date.now();
    ticketStatus = status;
  } catch {
    if (requested === ticket) ticketStatus = { status:"offline" };
  } finally {
    if (loadingTicket === requested) loadingTicket = null;
    renderTicket();
  }
}

$("ticket-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const url = URL.parse($("ticket-link").value.trim());
  const found = url?.pathname.match(ticketPath);
  if (url?.origin !== shop || !found || url.username || url.password) {
    notice("쇼핑몰에서 보낸 개인 대기표 링크를 입력하세요.");
    return;
  }
  if (ticket !== found[1]) {
    clearConnection();
    ticket = found[1];
    ticketStatus = null;
    ticketCheckedAt = 0;
  }
  $("ticket-link").value = "";
  notice("");
  renderTicket();
  void refreshTicket();
  $("canvas").focus({ preventScroll:true });
});
$("reset-ticket").addEventListener("click", () => {
  ticket = null;
  ticketStatus = null;
  ticketCheckedAt = 0;
  clearConnection();
  renderTicket();
});

function connectShop() {
  if (!ready() || connected()) return;
  const challenge = crypto.randomUUID();
  const query = new URLSearchParams({ cart:"1", venue:location.origin, ticket, challenge });
  const source = window.open(shop + "/popup/venue-access?" + query, connectionWindow, "popup,width=620,height=720");
  if (!source) {
    notice("팝업 차단을 해제하고 쇼핑몰 계정 연결을 다시 눌러 주세요.");
    return;
  }
  if (document.pointerLockElement) document.exitPointerLock();
  popup = { source, challenge, ticket };
  notice("새 창에서 입장권이 연결된 일반 계정의 장바구니를 연결하세요.");
}

async function cartRequest(action, productId, access = cartAccess) {
  const response = await fetch(shop + "/popup/venue-cart", {
    method:"POST", credentials:"omit", redirect:"error",
    headers:{ Authorization:"Bearer " + access.token, "Content-Type":"application/json" },
    body:JSON.stringify({ action, productId }), signal:AbortSignal.timeout(9000),
  });
  const data = await response.json();
  if (!response.ok) {
    if ((response.status === 401 || response.status === 403) && access === cartAccess) clearConnection();
    throw new Error(data.error ?? "쇼핑몰에 연결할 수 없습니다.");
  }
  return data;
}

function updateCount(count) {
  $("cart-count").textContent = String(count);
  $("cart-count").hidden = false;
}

window.addEventListener("message", async (event) => {
  const connection = popup;
  if (!connection || event.origin !== shop || event.source !== connection.source
    || event.data?.type !== "sunheart:cart-access" || event.data.challenge !== connection.challenge
    || connection.ticket !== ticket || !ready() || typeof event.data.token !== "string"
    || !Number.isFinite(event.data.expiresAt) || event.data.expiresAt <= Date.now()) return;
  const access = { token:event.data.token, expiresAt:event.data.expiresAt };
  try {
    const data = await cartRequest("read", undefined, access);
    if (popup !== connection || connection.ticket !== ticket || !ready()) return;
    cartAccess = access;
    $("connect").textContent = "쇼핑몰 계정 연결됨";
    scene?.setProducts(data.products.map((product) => ({ ...product, image:productPhoto(product.image) })));
    updateCount(data.cartCount);
    connection.source.postMessage({ type:"sunheart:cart-connected", challenge:connection.challenge }, shop);
    popup = null;
    notice("연결했습니다. 상품을 담으면 실제 쇼핑몰 장바구니에도 표시됩니다.");
  } catch (error) {
    notice(error.message);
    popup = null;
  }
});
$("connect").addEventListener("click", connectShop);

async function addProduct() {
  if (busy || !connected() || !ready() || !activeProduct?.stock) return;
  const product = activeProduct;
  const access = cartAccess;
  busy = true;
  updateAdd();
  try {
    const data = await cartRequest("add",product.id,access);
    if (access !== cartAccess) return;
    updateCount(data.cartCount);
    notice(product.name + "을 실제 쇼핑몰 장바구니에 담았습니다.");
  } catch (error) {
    notice(error.name === "TimeoutError"
      ? "응답이 늦습니다. 다시 담기 전에 쇼핑몰 장바구니를 확인해 주세요."
      : error.message);
  } finally {
    busy = false;
    updateAdd();
  }
}
$("add").addEventListener("click", addProduct);

function interact() {
  if (nearby === places.tablet) window.open(shop + "/popup/kiosk","_blank","noopener,noreferrer");
  if (nearby === places.wait) {
    if (document.pointerLockElement) document.exitPointerLock();
    $("ticket-link").focus();
    void refreshTicket();
  }
  if (nearby === places.counter) {
    if (connected()) window.open(shop + "/cart","_blank","noopener,noreferrer");
    else connectShop();
  }
}
$("interact").addEventListener("click", interact);
$("look").addEventListener("click", async () => {
  $("canvas").focus({ preventScroll:true });
  if (typeof $("canvas").requestPointerLock !== "function") {
    notice("화면을 드래그하거나 방향키로 시점을 이동하세요.");
    return;
  }
  try {
    await $("canvas").requestPointerLock();
  } catch {
    notice("화면을 드래그하거나 방향키로 시점을 이동하세요.");
  }
});
if (document.fullscreenEnabled) {
  $("fullscreen").hidden = false;
  $("fullscreen").addEventListener("click", async () => {
    try {
      if (document.fullscreenElement === $("stage")) await document.exitFullscreen();
      else await $("stage").requestFullscreen();
    } catch {
      notice("이 브라우저에서는 전체 화면을 열 수 없습니다.");
    }
  });
  document.addEventListener("fullscreenchange", () => {
    $("fullscreen").textContent = document.fullscreenElement === $("stage") ? "전체 화면 닫기" : "전체 화면";
  });
}
document.addEventListener("pointerlockchange", () => {
  $("look").hidden = Boolean(document.pointerLockElement);
  keys.clear();
});
document.addEventListener("pointerlockerror", () => {
  notice("화면을 드래그하거나 방향키로 시점을 이동하세요.");
});

const directionKeys = new Set(["w","a","s","d","ArrowUp","ArrowLeft","ArrowDown","ArrowRight"]);
const controlKey = (event) => event.code.startsWith("Key") ? event.code.slice(3).toLowerCase() : event.key;
window.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.target instanceof HTMLInputElement) return;
  const key = controlKey(event);
  if (directionKeys.has(key)) {
    event.preventDefault();
    keys.add(key);
  } else if (!event.repeat && key === "e") interact();
  else if (!event.repeat && key === "f") void addProduct();
});
window.addEventListener("keyup", (event) => keys.delete(controlKey(event)));
window.addEventListener("blur", () => keys.clear());
for (const button of document.querySelectorAll(".dpad button")) {
  button.addEventListener("pointerdown", (event) => {
    button.setPointerCapture(event.pointerId);
    keys.add(button.dataset.key);
  });
  button.addEventListener("lostpointercapture", () => keys.delete(button.dataset.key));
}
window.setInterval(() => { if (!document.hidden) void refreshTicket(); },4000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) void refreshTicket(); });

try {
  scene = createVenue($("canvas"), { keys, onGaze:setProduct, onStep:step });
} catch {
  $("webgl-error").hidden = false;
  $("look").disabled = true;
}
