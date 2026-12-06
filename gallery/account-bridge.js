const shop = "https://implementation-lilac.vercel.app";
const $ = (s) => document.querySelector(s);
const usable = new Set(["waiting", "called", "admitted", "transferred"]);
const messages = {
  missed: "호출 시간이 지났습니다.",
  skipped: "대기가 종료되었습니다.",
  purchased: "구매가 완료되었습니다.",
  revoked: "입장 권한이 회수되었습니다.",
  dayEnded: "오늘의 운영이 종료되었습니다.",
};
let ticket,
  link,
  cart,
  popup,
  revision = 0,
  checked = 0,
  state = "",
  phase = "idle",
  polling = false,
  sending = false;
const admitted = () => state === "admitted" || state === "transferred";
const fresh = () => Date.now() - checked < 15000;
const canShop = () =>
  phase === "inside" && fresh() && admitted() && cart?.expiresAt > Date.now();
const note = (text) => ($("#notice").textContent = text);
function controls() {
  $("#sales").hidden = phase === "idle";
  $("#shopping").hidden = !canShop();
  $("#connect").disabled = !ticket || !!link;
  $("#reset").hidden = !ticket;
  if (!canShop()) $("aside").hidden = true;
}
function stop() {
  revision++;
  cart = null;
  phase = "idle";
  window.stopVenueMotion?.();
  controls();
}
function reset() {
  ticket = null;
  link = null;
  popup = null;
  state = "";
  checked = 0;
  stop();
  note("대기표를 연결하세요.");
}
async function post(path, body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const r = await fetch(shop + path, {
    method: "POST",
    credentials: "omit",
    redirect: "error",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(9000),
  });
  if (!r.ok) {
    const e = new Error("쇼핑몰 요청 실패");
    e.status = r.status;
    throw e;
  }
  return r.json();
}
async function enter() {
  const version = revision;
  phase = "entering";
  controls();
  note("지금 입장하세요 · 게이트를 지나 매장으로 이동합니다.");
  try {
    if (!(await window.enterVenue()) || version !== revision) return;
    phase = "passed";
    note("게이트 통과 완료 · 직원 입장 확인 중입니다.");
    if (admitted() && fresh()) await activateCart();
  } catch {
    if (version === revision) {
      stop();
      note("입장 장면을 다시 불러옵니다.");
    }
  }
}
async function activateCart() {
  const version = revision;
  phase = "activating";
  try {
    // The server exchanges the waiting credential only after verifying admission and account ownership.
    const grant = await post(
      "/popup/venue-cart",
      { action: "activate" },
      link.token,
    );
    const data = await post(
      "/popup/venue-cart",
      { action: "read" },
      grant.token,
    );
    if (version !== revision) return;
    window.setLiveProducts(data.products);
    cart = grant;
    $("#summary").textContent = "계정 장바구니 " + data.cartCount + "개";
    if (!admitted() || !fresh()) {
      stop();
      return;
    }
    phase = "inside";
    controls();
    window.showStation();
    note("입장 완료 · 매대에서 상품을 담으세요.");
  } catch (e) {
    if (version !== revision) return;
    stop();
    if ([401, 403].includes(e.status)) {
      link = null;
      controls();
    }
    note("입장을 확인할 수 없습니다. 대기표와 계정 연결을 확인하세요.");
  }
}
async function poll() {
  if (!ticket || polling) return;
  const id = ticket;
  polling = true;
  try {
    const data = await post("/popup/venue-status", { ticket: id });
    if (ticket !== id) return;
    state = data.status;
    checked = Date.now();
    if (!usable.has(state)) {
      reset();
      note(messages[data.status] ?? "대기표를 사용할 수 없습니다.");
      return;
    }
    if (
      (!admitted() && ["inside", "activating"].includes(phase)) ||
      (state === "waiting" && ["entering", "passed"].includes(phase))
    )
      stop();
    if (phase === "passed" && admitted() && link) {
      void activateCart();
      return;
    }
    if (phase === "idle") {
      phase = "loading";
      note("대기 장소를 여는 중입니다.");
      controls();
      const v = revision;
      await window.lobbyView();
      if (revision !== v) return;
      phase = "waiting";
    }
    if (
      phase === "inside" &&
      link &&
      cart &&
      cart.expiresAt - Date.now() < 60000
    ) {
      const v = revision;
      const renewed = await post(
        "/popup/venue-cart",
        { action: "activate" },
        link.token,
      );
      if (v === revision) cart = renewed;
    }
    if (phase === "waiting") {
      if (link && fresh() && (admitted() || state === "called")) {
        void enter();
        return;
      }
      const line =
        state === "waiting"
          ? "입장 대기 중 · 앞 " + data.ahead + "팀 · " + data.estimatedWait
          : state === "called"
            ? "호출됨 · 직원 입장 확인 대기"
            : "입장 승인";
      note(
        data.number +
          "번 · " +
          line +
          (link ? " · 계정 연결됨" : " · 쇼핑몰 계정을 연결하세요."),
      );
    }
  } catch (e) {
    if (ticket === id) {
      state = "";
      checked = 0;
      stop();
      if (e.status === 404) reset();
      note("대기표를 확인할 수 없습니다.");
    }
  } finally {
    polling = false;
    controls();
  }
}
function connect() {
  if (!ticket || link) return;
  const challenge = crypto.randomUUID(),
    query = new URLSearchParams({ ticket, venue: location.origin, challenge });
  const source = window.open(
    shop + "/popup/venue-link?" + query,
    "finish-line-" + challenge,
    "popup,width=620,height=720",
  );
  if (source) {
    popup = { source, challenge, ticket };
    note("새 창에서 일반 계정에 대기표를 연결하세요.");
  } else note("쇼핑몰 계정 연결 버튼을 눌러 연결 창을 여세요.");
}
$("#form").onsubmit = (e) => {
  e.preventDefault();
  const u = URL.parse($("#link").value.trim()),
    m = u?.pathname.match(/^\/popup\/ticket\/([a-f0-9]{24}\.[\w-]{43})$/);
  if (u?.origin !== shop || !m || u.username || u.password) {
    note("문자로 받은 개인 대기표 주소를 입력하세요.");
    return;
  }
  reset();
  ticket = m[1];
  $("#link").value = "";
  controls();
  connect();
  void poll();
};
$("#connect").onclick = connect;
$("#reset").onclick = reset;
window.addEventListener("message", (e) => {
  const p = popup,
    d = e.data;
  if (
    !p ||
    p.ticket !== ticket ||
    e.origin !== shop ||
    e.source !== p.source ||
    d?.type !== "venue:account" ||
    d.challenge !== p.challenge ||
    typeof d.token !== "string" ||
    !Number.isFinite(d.expiresAt) ||
    d.expiresAt <= Date.now()
  )
    return;
  link = { token: d.token, expiresAt: d.expiresAt };
  p.source.postMessage({ type: "venue:linked", challenge: p.challenge }, shop);
  popup = null;
  controls();
  void poll();
});
window.accountAdd = async (product) => {
  if (!canShop() || sending || !product?.stock) return;
  const grant = cart;
  sending = true;
  try {
    const result = await post(
      "/popup/venue-cart",
      { action: "add", productId: product.id },
      grant.token,
    );
    if (grant !== cart || !canShop()) return;
    $("#summary").textContent = "계정 장바구니 " + result.cartCount + "개";
    note(product.name + " 담기 완료");
  } catch (e) {
    if (grant === cart) {
      if ([401, 403].includes(e.status)) stop();
      note("담기 결과를 확인할 수 없습니다. 장바구니를 확인하세요.");
    }
  } finally {
    sending = false;
  }
};
$("#liveCart").onclick = () => {
  if (canShop()) window.open(shop + "/cart", "_blank", "noopener,noreferrer");
};
setInterval(() => {
  if (link && link.expiresAt <= Date.now()) {
    link = null;
    stop();
  } else if (
    (phase === "inside" || phase === "entering") &&
    (!fresh() || (cart && cart.expiresAt <= Date.now()))
  )
    stop();
  controls();
}, 1000);
setInterval(poll, 4000);
controls();
