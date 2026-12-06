const shop = "https://implementation-lilac.vercel.app";

const $ = (s) => document.querySelector(s);
const permitted = [
  "https://finish-line-popup.vercel.app",
  "https://sunheart-popup-venue.vercel.app",
  "https://iljae627.github.io",
].includes(location.origin);

let ticket = null,
  pending = null,
  access = null,
  checked = 0,
  admitted = false,
  polling = false,
  sending = false,
  epoch = 0;
const fresh = () => admitted && Date.now() - checked < 15000;
const connected = () => fresh() && access && access.expiresAt > Date.now();
const note = (t) => ($("#notice").textContent = t);
function controls() {
  const ok = !!connected();
  $("#connect").disabled = !fresh() || ok;
  $("#liveCart").hidden = !ok;
  $("#sales").hidden = !ok;
  $("#summary").hidden = !ok;
  $("#reset").hidden = !ticket;
  if (!ok) document.querySelector("aside").hidden = true;
}
function disconnect() {
  epoch++;
  access = null;
  pending = null;
  controls();
}
async function post(path, body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch(shop + path, {
    method: "POST",
    credentials: "omit",
    redirect: "error",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) {
    const error = new Error("쇼핑몰 요청을 완료하지 못했습니다.");
    error.status = response.status;
    throw error;
  }
  return response.json();
}
async function poll() {
  if (!ticket || polling) return;
  const id = ticket;
  polling = true;
  try {
    const data = await post("/popup/venue-status", { ticket: id });
    if (ticket !== id) return;
    admitted = ["admitted", "transferred"].includes(data.status);
    checked = Date.now();
    if (!admitted) {
      disconnect();
      note(
        data.status === "waiting" ? "입장 대기 중" : "입장 권한이 필요합니다.",
      );
    } else if (!access && !pending)
      note("입장이 확인되었습니다. 쇼핑몰 계정을 연결하세요.");
  } catch {
    if (ticket === id) {
      admitted = false;
      disconnect();
      note("대기표를 확인할 수 없습니다.");
    }
  } finally {
    polling = false;
    controls();
  }
}
function clear() {
  ticket = null;
  admitted = false;
  checked = 0;
  disconnect();
  note("대기표를 연결하세요.");
}
function request(action, productId, a) {
  return post("/popup/venue-cart", { action, productId }, a.token);
}
function count(n) {
  $("#summary").textContent = "계정 장바구니 " + n + "개";
}
async function attach(a, connection) {
  const revision = epoch;
  const data = await request("read", undefined, a);
  if (epoch !== revision || pending !== connection || !fresh()) return;
  window.setLiveProducts(data.products);
  access = a;
  count(data.cartCount);
  controls();
  window
    .showStation()
    .catch(() =>
      note("매장 모델을 불러오지 못했습니다. 페이지를 새로고침하세요."),
    );
  note("쇼핑몰 계정에 연결되었습니다.");
  if (connection?.source)
    connection.source.postMessage(
      { type: "sunheart:cart-connected", challenge: connection.challenge },
      shop,
    );
  pending = null;
}
window.addEventListener("message", async (e) => {
  const c = pending,
    d = e.data;
  if (
    !c ||
    e.origin !== shop ||
    e.source !== c.source ||
    d?.type !== "sunheart:cart-access" ||
    d.challenge !== c.challenge ||
    typeof d.token !== "string" ||
    !Number.isFinite(d.expiresAt) ||
    d.expiresAt <= Date.now() ||
    !fresh()
  )
    return;
  try {
    await attach({ token: d.token, expiresAt: d.expiresAt }, c);
  } catch {
    if (c === pending) {
      pending = null;
      note("계정 연결에 실패했습니다. 다시 연결하세요.");
    }
  }
});
$("#form").onsubmit = (e) => {
  e.preventDefault();
  const u = URL.parse($("#link").value.trim()),
    match = u?.pathname.match(/^\/popup\/ticket\/([a-f0-9]{24}\.[\w-]{43})$/);
  if (!permitted || u?.origin !== shop || u.username || u.password || !match) {
    note("쇼핑몰 개인 대기표 주소를 확인하세요.");
    return;
  }
  clear();
  ticket = match[1];
  $("#link").value = "";
  void poll();
};
$("#reset").onclick = clear;
$("#connect").onclick = async () => {
  if (!fresh() || connected()) return;
  const challenge = crypto.randomUUID(),
    q = new URLSearchParams({
      cart: "1",
      venue: location.origin,
      ticket,
      challenge,
    });
  const source = window.open(
    shop + "/popup/venue-access?" + q,
    "finish-line-" + challenge,
    "popup,width=620,height=720",
  );
  if (!source) {
    note("팝업을 허용한 뒤 다시 연결하세요.");
    return;
  }
  pending = { source, challenge };
  note("새 창에서 쇼핑몰 계정 연결을 확인하세요.");
};
window.accountAdd = async (p) => {
  if (!connected() || sending || !p?.stock) return;
  const a = access;
  sending = true;
  try {
    const data = await request("add", p.id, a);
    if (a !== access || !connected()) return;
    count(data.cartCount);
    note(p.name + " 담기 완료");
  } catch (e) {
    if (a === access) {
      if ([401, 403].includes(e.status)) {
        admitted = false;
        disconnect();
      }
      note("담기 결과를 확인할 수 없습니다. 장바구니를 확인하세요.");
    }
  } finally {
    sending = false;
  }
};
$("#liveCart").onclick = () => {
  if (connected()) window.open(shop + "/cart", "_blank", "noopener,noreferrer");
};
setInterval(() => {
  if (access && !connected()) disconnect();
  controls();
}, 1000);
setInterval(poll, 4000);
controls();
