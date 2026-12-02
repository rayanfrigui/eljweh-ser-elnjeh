"use strict";

const $ = id => document.getElementById(id);
const apiOrigin = document.querySelector('meta[name="api-origin"]')?.content ?? "";
const accountReturn = document.querySelector('meta[name="pages-return"]')?.content ?? "";
const query = new URLSearchParams(location.search);
const accountChallenge = accountReturn ? query.get("challenge") : null;
const sessionKey = "eljweh-ser-elnjeh:" + new URL("./", location.href).pathname;
const pendingKey = sessionKey + ":sign-in";
const rememberedKey = sessionKey + ":remembered";
const validSession = /^[a-f0-9]{64}$/;

function readPagesSession() {
  if (!apiOrigin) return "";
  try {
    const session = sessionStorage.getItem(sessionKey);
    if (validSession.test(session ?? "")) return session;
  } catch { /* This storage may be unavailable. */ }
  try {
    const saved = JSON.parse(localStorage.getItem(rememberedKey));
    if (saved && validSession.test(saved.token ?? "") && saved.expiresAt * 1000 > Date.now()) return saved.token;
    if (saved) localStorage.removeItem(rememberedKey);
  } catch { /* This storage may be unavailable. */ }
  return "";
}

let pagesSession = readPagesSession();

function savePagesSession({session, remember, expiresAt}) {
  pagesSession = session;
  let saved = false;
  try {
    if (remember && Number.isInteger(expiresAt)) {
      localStorage.setItem(rememberedKey, JSON.stringify({token:session,expiresAt}));
      saved = true;
    } else {
      localStorage.removeItem(rememberedKey);
    }
  } catch { /* Use the current tab when persistent storage is unavailable. */ }
  try {
    if (saved) sessionStorage.removeItem(sessionKey);
    else sessionStorage.setItem(sessionKey, session);
  } catch { /* Keep the session in memory if storage is unavailable. */ }
}

function clearPagesSession(token) {
  pagesSession = "";
  try {
    if (sessionStorage.getItem(sessionKey) === token) sessionStorage.removeItem(sessionKey);
  } catch { /* Storage is optional. */ }
  try {
    if (JSON.parse(localStorage.getItem(rememberedKey))?.token === token) localStorage.removeItem(rememberedKey);
  } catch { /* Do not clear a different session from another tab. */ }
}

const view = {question: null, player: null, authMode: "register", boardMode: "correct", boardRequest: 0};
const make = (tag, className, value) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value != null) element.textContent = value;
  return element;
};
const button = (className, label, action) => {
  const element = make("button", className, label);
  element.type = "button";
  element.addEventListener("click", action);
  return element;
};

async function request(path, data) {
  const activeSession = pagesSession;
  const options = {headers: {}};
  if (data != null) {
    options.method = "POST";
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(data);
  }
  if (apiOrigin) {
    options.credentials = "omit";
    if (activeSession) options.headers.Authorization = "Bearer " + activeSession;
  }
  const response = await fetch(apiOrigin + "/api/" + path, options);
  const value = await response.json();
  if (apiOrigin) {
    const ended = response.ok && (path === "logout" || (path === "state" && !value.player));
    if (response.ok && typeof value.session === "string") savePagesSession(value);
    else if (activeSession && pagesSession === activeSession && (ended || response.status === 401)) {
      clearPagesSession(activeSession);
    }
  }
  if (!response.ok) throw Object.assign(new Error(value.error || "Please try again."), {status: response.status});
  return value;
}

function message(element, text, ok = false) {
  element.textContent = text;
  element.classList.toggle("ok", ok);
  element.hidden = !text;
}

function drawDiagram(hexagon) {
  const canvas = $("diagram");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width, h = canvas.height, cx = 400, cy = 238;
  ctx.clearRect(0, 0, w, h);
  const fade = ctx.createLinearGradient(0, 0, w, 0);
  fade.addColorStop(0, "rgba(181,142,255,0)");
  fade.addColorStop(.33, "rgba(181,142,255,.08)");
  fade.addColorStop(1, "rgba(181,142,255,.14)");
  ctx.strokeStyle = fade;
  ctx.lineWidth = 1;
  for (let x=16; x<w; x+=29) {
    ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,h); ctx.stroke();
  }
  for (let y=14; y<h; y+=29) {
    ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(w,y); ctx.stroke();
  }
  const aura = ctx.createRadialGradient(cx,cy,20,cx,cy,222);
  aura.addColorStop(0,"#ab72ff29");
  aura.addColorStop(1,"#a16def00");
  ctx.fillStyle = aura;
  ctx.fillRect(0,0,w,h);
  ctx.setLineDash([2,9]);
  for (const radius of [164, 198, 234]) {
    ctx.strokeStyle = "#a789d942";
    ctx.beginPath(); ctx.arc(cx,cy,radius,0,Math.PI*2); ctx.stroke();
  }
  ctx.setLineDash([]);
  const distance = 133;
  const coordinates = Array.from({length: hexagon ? 6 : 8}, (_, index) => {
    const angle = -Math.PI/2 + index*Math.PI*2/(hexagon ? 6 : 8);
    return [cx + distance*Math.cos(angle), cy + distance*Math.sin(angle)];
  });
  if (hexagon) {
    ctx.beginPath();
    coordinates.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
    const tint = ctx.createLinearGradient(cx,cy-distance,cx,cy+distance);
    tint.addColorStop(0,"#9664ed48");
    tint.addColorStop(1,"#5e40a011");
    ctx.fillStyle = tint;
    ctx.fill();
    ctx.strokeStyle = "#bb94ff";
    ctx.lineWidth = 2;
    ctx.shadowBlur = 13;
    ctx.shadowColor = "#a36cf0";
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#a988e35a";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 7]);
    for (const [x,y] of coordinates) {
      ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(x,y); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = "#ac86db88";
    ctx.fillRect(cx-3,cy-3,6,6);
  } else {
    ctx.strokeStyle = "#bd97ffad";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx,cy,distance,0,Math.PI*2);
    ctx.stroke();
  }
  coordinates.forEach(([x,y],i) => {
    ctx.shadowBlur = i === 0 ? 22 : 10;
    ctx.shadowColor = "#b481ff";
    ctx.fillStyle = i === 0 ? "#f7dfff" : "#c49bff";
    ctx.beginPath(); ctx.arc(x,y,i === 0 ? 7.5 : 5,0,Math.PI*2); ctx.fill();
    ctx.shadowBlur = 0;
    if (i === 0) {
      ctx.strokeStyle = "#c49bff9e";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(x,y,16,0,Math.PI*2); ctx.stroke();
      if (hexagon) {
        ctx.fillStyle = "#e2c9ff";
        ctx.font = "bold 16px sans-serif";
        ctx.fillText("A", x+18, y-10);
      }
    }
  });
}

function renderQuestion(question) {
  const date = new Date(question.id + "T12:00:00Z");
  $("hero-date").textContent = date.toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", timeZone:"UTC"
  }).toUpperCase();
  $("pills").hidden = Boolean(question.generating);
  $("pills").replaceChildren(make("span", "pill", question.topic), make("span", "pill level", question.level));
  $("question-title").textContent = question.title;
  const prompt = question.generating ? ["Your new problem will appear here when it’s ready."] : question.prompt;
  $("prompt").replaceChildren(...prompt.map(text => make("p", "", text)));
  $("answer-fields").replaceChildren(...question.fields.map((label, i) => {
    const group = make("div");
    const input = make("input");
    input.id = "answer-" + i;
    input.type = "text";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.required = true;
    input.maxLength = 70;
    input.placeholder = "Enter a number or fraction";
    const labelNode = make("label", "", label);
    labelNode.htmlFor = input.id;
    group.append(labelNode, input);
    return group;
  }));
  $("explanation").value = view.player?.explanation ?? "";
  $("diagram-caption").hidden = question.diagram !== "hexagon";
  drawDiagram(question.diagram === "hexagon");
}

function renderAccount(player) {
  const account = $("account");
  if (!player) {
    account.replaceChildren(
      button("link-button", "Sign in", () => openAuth("login")),
      button("button primary", "Create account", () => openAuth("register"))
    );
    return;
  }
  const member = make("div", "member");
  const streak = make("span", "streak-chip", "♨ " + player.streak);
  streak.setAttribute("aria-label", player.streak + " day streak");
  streak.title = player.streak + " day streak";
  member.append(make("span", "member-name", player.name), streak);
  account.replaceChildren(member, button("link-button", "Sign out", async () => {
    try {
      await request("logout", {});
      $("answer-form").reset();
      await refresh();
    } catch (error) {
      showLoadError(error.message);
    }
  }));
}

function renderResult(player) {
  const result = $("result");
  result.replaceChildren();
  if (!player?.solution) return;
  const solved = player.status === "solved";
  result.append(
    make("div", "result-heading" + (solved ? " success" : ""), solved ? "✓ Solved · +1 point" : "Challenge complete · 0 points"),
    make("h3", "", "Solution"),
    make("p", "correct-answer", player.solution.answer),
    make("p", "solution-text", player.solution.text)
  );
  if (player.gradingPending) {
    result.append(make("h3", "", "AI explanation review"), make("p", "", "Your score and feedback will appear here when the review is ready."));
  } else if (player.aiReview) {
    result.append(make("h3", "", "AI explanation score · " + player.score + "%"),
      make("p", "solution-text", player.aiReview.feedback));
    if (player.aiReview.correction) {
      result.append(make("h3", "", "Corrected explanation"), make("p", "solution-text", player.aiReview.correction));
    }
  } else if (player.score != null) {
    result.append(make("h3", "", "Explanation score · " + player.score + "%"));
    const list = make("ul", "rubric");
    for (const item of player.feedback) {
      const li = make("li", item.met ? "met" : "");
      const mark = make("b", "", item.met ? "✓" : "○");
      mark.setAttribute("aria-label", item.met ? "Criterion met" : "Criterion missing");
      li.append(mark, make("span", "", item.label));
      list.append(li);
    }
    result.append(list);
  } else {
    result.append(make("h3", "", "Explanation score"), make("p", "", "No explanation was submitted for this challenge."));
  }
}

function renderProgress() {
  const player = view.player;
  const tries = player?.attempts ?? 0;
  const remaining = 5 - tries;
  const done = player?.status === "solved" || player?.status === "exhausted";
  $("answer-form").hidden = !view.question || Boolean(view.question.generating) || done;
  $("challenge-divider").hidden = Boolean(view.question?.generating);
  $("answer-form").noValidate = !player;
  $("result").hidden = !done;
  $("attempt-count").textContent = tries + " / 5";
  $("attempt-text").textContent = remaining + (remaining === 1 ? " attempt left" : " attempts left");
  $("submit").firstElementChild.textContent = player ? "Submit answer" : "Create account to submit";
  [...$("meter").children].forEach((bar,i) => {
    bar.className = i < tries ? player.status === "solved" ? "solved" : "used" : "";
  });
  $("progress-help").textContent = done ? player.status === "solved" ?
    "Solved. You earned 1 point today." : "You used all 5 attempts. Your streak counts today." : "A correct answer earns 1 point.";
  $("stat-streak").textContent = player?.streak ?? "—";
  $("stat-points").textContent = player?.points ?? "—";
  $("repair-count").textContent = player ? (player.repairAvailable ? "1 / 1" : "0 / 1") : "—";
  $("repair-copy").textContent = player?.repairAvailable === false ? "Used this month" : "One repair each month";
  $("repair-button").hidden = !player?.repairEligible;
  const reviewButton = $("review-passwords");
  if (reviewButton) reviewButton.hidden = !player?.canReviewPasswords;
  const manageButton = $("manage-accounts");
  if (manageButton) manageButton.hidden = !player?.canManageAccounts;
  renderAccount(player);
  renderResult(player);
  scheduleAIRefresh();
}

let aiRefreshTimer;
function scheduleAIRefresh() {
  clearTimeout(aiRefreshTimer);
  if (!document.hidden && (view.question?.generating || view.player?.gradingPending)) {
    aiRefreshTimer = setTimeout(refresh, 12000);
  }
}

function showLoadError(text) {
  $("load-error").replaceChildren(make("span", "", text), button("link-button", "Try again", refresh));
  $("load-error").hidden = false;
}

async function refresh() {
  try {
    const state = await request("state");
    const changed = state.question.id !== view.question?.id ||
      state.question.version !== view.question?.version || state.question.generating !== view.question?.generating;
    const newPlayer = state.player?.name !== view.player?.name;
    view.player = state.player;
    view.question = state.question;
    if (changed) {
      message($("answer-error"), "");
      renderQuestion(state.question);
    } else if (newPlayer && state.player?.explanation) {
      $("explanation").value = state.player.explanation;
    }
    renderProgress();
    $("load-error").hidden = true;
    if (location.hash === "#leaderboard") await renderBoard();
  } catch (error) {
    showLoadError(error.message);
  } finally {
    $("main").setAttribute("aria-busy", "false");
    scheduleAIRefresh();
  }
}

async function goToAccount(mode) {
  try {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const toHex = value => Array.from(value, byte => byte.toString(16).padStart(2, "0")).join("");
    const verifier = toHex(bytes);
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    const draft = {
      verifier,
      board: location.hash === "#leaderboard",
      day: view.question?.id,
      version: view.question?.version,
      answers: [...$("answer-fields").querySelectorAll("input")].map(input => input.value),
      explanation: $("explanation").value
    };
    sessionStorage.setItem(pendingKey, JSON.stringify(draft));
    const target = new URL("/account", apiOrigin);
    target.searchParams.set("mode", mode);
    target.searchParams.set("challenge", toHex(new Uint8Array(hash)));
    location.assign(target);
  } catch {
    showLoadError("Sign-in needs a browser tab that allows temporary storage.");
  }
}

function openAuth(mode) {
  if (apiOrigin) return goToAccount(mode);
  showAuthPanel("signin");
  view.authMode = mode;
  const register = mode === "register";
  $("auth-title").textContent = register ? "Create your account" : "Welcome back";
  $("auth-subtitle").textContent = register ? "Save your attempts, streak, and leaderboard score." : "Sign in to pick up where you left off.";
  $("auth-submit").textContent = register ? "Create account" : "Sign in";
  $("auth-switch-label").textContent = register ? "Already have an account?" : "New to eljweh ser elnjeh?";
  $("auth-switch").textContent = register ? "Sign in" : "Create an account";
  $("forgot-password").hidden = register;
  $("remember-device-option").hidden = register;
  $("remember-device").checked = false;
  $("password").autocomplete = register ? "new-password" : "current-password";
  $("password").minLength = register ? 10 : 1;
  $("password").placeholder = register ? "At least 10 characters" : "Your password";
  $("password").value = "";
  message($("auth-error"), "");
  $("username").focus();
}

$("auth-switch")?.addEventListener("click", () => openAuth(view.authMode === "login" ? "register" : "login"));
$("auth-dialog")?.querySelector(".dialog-close").addEventListener("click", () => $("auth-dialog").close());
$("auth-dialog")?.addEventListener("close", () => {
  if (accountReturn) location.replace(accountReturn);
});
$("auth-form")?.addEventListener("submit", async event => {
  event.preventDefault();
  $("auth-submit").disabled = true;
  $("auth-switch").disabled = true;
  message($("auth-error"), "");
  try {
    const data = await request(view.authMode, {
      name: $("username").value,
      password: $("password").value,
      remember: view.authMode === "login" && $("remember-device").checked,
      ...(accountReturn ? {challenge: accountChallenge ?? ""} : {})
    });
    $("auth-form").reset();
    if (accountReturn) {
      const target = new URL(accountReturn);
      target.hash = "signin=" + data.code;
      location.replace(target);
      return;
    }
    $("auth-dialog").close();
    await refresh();
    if (!$("daily-view").hidden) $("answer-0")?.focus();
  } catch (error) {
    message($("auth-error"), error.message);
  } finally {
    $("auth-submit").disabled = false;
    $("auth-switch").disabled = false;
  }
});

function showAuthPanel(panel) {
  const signIn = panel === "signin";
  $("auth-form").hidden = !signIn;
  $("auth-links").hidden = !signIn;
  $("recovery-request").hidden = panel !== "request";
  $("recovery-details").hidden = panel !== "details";
  $("recovery-reset").hidden = panel !== "reset";
  $("recovery-links").hidden = signIn;
  $("check-recovery").hidden = panel !== "status";
  $("leave-recovery").textContent = accountReturn && !accountChallenge ? "Back to the site" : "Back to sign in";
  message($("recovery-feedback"), "");
  if (!$("auth-dialog").open) $("auth-dialog").showModal();
}

function openRecoveryRequest() {
  $("recovery-username").value = $("username").value;
  $("password").value = "";
  $("auth-title").textContent = "Forgot your password?";
  $("auth-subtitle").textContent = "Enter your username to request approval from the site owner.";
  showAuthPanel("request");
  $("recovery-username").focus();
}

$("forgot-password")?.addEventListener("click", openRecoveryRequest);
$("leave-recovery")?.addEventListener("click", () => {
  if (accountReturn && !accountChallenge) location.replace(accountReturn);
  else openAuth("login");
});
$("recovery-request")?.addEventListener("submit", async event => {
  event.preventDefault();
  const submit = event.submitter;
  submit.disabled = true;
  message($("recovery-feedback"), "");
  try {
    const data = await request("password-recovery/request", {name:$("recovery-username").value});
    const link = new URL("/account", location.origin);
    link.searchParams.set("mode", "reset");
    link.hash = new URLSearchParams({token:data.token});
    $("recovery-reference").value = data.reference;
    $("recovery-link").value = link.href;
    $("open-recovery-link").href = link.href;
    $("auth-title").textContent = "Save your recovery link";
    $("auth-subtitle").textContent = "Share the request reference with the site owner so they can verify your identity. Keep the recovery link private and reopen it after approval.";
    showAuthPanel("details");
    $("copy-recovery-link").focus();
  } catch (error) {
    message($("recovery-feedback"), error.message);
  } finally {
    submit.disabled = false;
  }
});

$("copy-recovery-link")?.addEventListener("click", async () => {
  const input = $("recovery-link");
  try {
    await navigator.clipboard.writeText(input.value);
    message($("recovery-feedback"), "Private recovery link copied.", true);
  } catch {
    input.focus();
    input.select();
    message($("recovery-feedback"), "Copy the selected recovery link.");
  }
});

const recoveryToken = accountReturn && query.get("mode") === "reset"
  ? new URLSearchParams(location.hash.slice(1)).get("token") : null;

async function checkRecovery() {
  $("auth-title").textContent = "Password recovery";
  $("auth-subtitle").textContent = "Checking your request…";
  showAuthPanel("status");
  const check = $("check-recovery");
  check.disabled = true;
  try {
    const data = await request("password-recovery/status", {token:recoveryToken});
    if (data.status === "approved") {
      $("auth-title").textContent = "Choose a new password";
      $("auth-subtitle").textContent = "Your approved link is valid for 24 hours from approval. Use at least 10 characters.";
      showAuthPanel("reset");
      $("new-password").focus();
    } else if (data.status === "pending") {
      $("auth-subtitle").textContent = "Waiting for the site owner to approve. Reopen this link after they respond. Requests are open for three days.";
    } else {
      const statusText = {
        declined:"The site owner declined this request.",
        used:"This request was already used.",
        closed:"This recovery request is closed.",
        expired:"This request expired."
      };
      $("auth-subtitle").textContent = statusText[data.status] || "This recovery link is unavailable.";
      check.hidden = true;
    }
  } catch (error) {
    $("auth-subtitle").textContent = "Open your recovery link to view its status.";
    message($("recovery-feedback"), error.message);
  } finally {
    check.disabled = false;
  }
}

$("check-recovery")?.addEventListener("click", checkRecovery);
$("recovery-reset")?.addEventListener("submit", async event => {
  event.preventDefault();
  const password = $("new-password").value;
  if (password !== $("confirm-password").value) {
    message($("recovery-feedback"), "The passwords don’t match.");
    return;
  }
  const submit = event.submitter;
  submit.disabled = true;
  message($("recovery-feedback"), "");
  try {
    await request("password-recovery/complete", {token:recoveryToken, password});
    $("recovery-reset").reset();
    history.replaceState(null, "", location.pathname + location.search);
    $("auth-title").textContent = "Password changed";
    $("auth-subtitle").textContent = "You can sign in with your new password.";
    showAuthPanel("finished");
  } catch (error) {
    message($("recovery-feedback"), error.message);
    $("check-recovery").hidden = false;
  } finally {
    submit.disabled = false;
  }
});

const reviewDate = new Intl.DateTimeFormat("en-US", {
  dateStyle:"medium", timeStyle:"short", timeZone:"America/New_York"
});

async function loadPasswordQueue() {
  const queue = $("password-queue");
  const refreshButton = $("refresh-password-queue");
  queue.replaceChildren(make("p", "", "Loading requests…"));
  refreshButton.disabled = true;
  try {
    const {requests} = await request("password-recovery/queue");
    if (!requests.length) {
      queue.replaceChildren(make("p", "", "No pending password requests."));
      return;
    }
    queue.replaceChildren(...requests.map(item => {
      const row = make("section", "password-request");
      const identity = make("div");
      identity.append(make("strong", "", item.name), make("code", "", item.reference));
      const actions = make("div", "recovery-controls");
      const approve = button("button primary", "Approve", () => decide("approved"));
      const decline = button("button secondary", "Decline", () => decide("declined"));
      async function decide(decision) {
        approve.disabled = true;
        decline.disabled = true;
        try {
          await request("password-recovery/review", {reference:item.reference, decision});
          message($("review-password-feedback"), decision === "approved" ? "Password reset approved for 24 hours." : "Password reset declined.", true);
          await loadPasswordQueue();
        } catch (error) {
          message($("review-password-feedback"), error.message);
          approve.disabled = false;
          decline.disabled = false;
        }
      }
      actions.append(approve, decline);
      row.append(identity, make("small", "", reviewDate.format(new Date(item.created * 1000)) + " ET"), actions);
      return row;
    }));
  } catch (error) {
    queue.replaceChildren(make("p", "", error.message));
  } finally {
    refreshButton.disabled = false;
  }
}

$("review-passwords")?.addEventListener("click", () => {
  message($("review-password-feedback"), "");
  $("review-password-dialog").showModal();
  loadPasswordQueue();
});
$("close-password-review")?.addEventListener("click", () => $("review-password-dialog").close());
$("refresh-password-queue")?.addEventListener("click", loadPasswordQueue);

let accountSearchRequest = 0;

async function loadManagedAccounts() {
  const list = $("managed-accounts-list");
  const requestId = ++accountSearchRequest;
  list.replaceChildren(make("p", "", "Loading accounts…"));
  try {
    const search = new URLSearchParams({q:$("account-search-name").value});
    const data = await request("manage-accounts?" + search);
    if (requestId !== accountSearchRequest) return;
    if (!data.accounts.length) {
      list.replaceChildren(make("p", "", "No matching accounts."));
      return;
    }
    list.replaceChildren(...data.accounts.map(account => {
      const row = make("section", "password-request");
      const title = make("div");
      const label = account.owner ? "Site owner" : account.deleted ? "Deleted" : "Active";
      title.append(make("strong", "", account.name),make("small", "", label));
      row.append(title);
      if (account.owner) return row;

      const action = account.deleted ? "restore" : "delete";
      const controls = make("div", "recovery-controls");
      const control = button("button secondary" + (account.deleted ? "" : " account-danger"),
        account.deleted ? "Restore account" : "Delete account", async () => {
          if (!account.deleted && !window.confirm(`Delete ${account.name}’s account? They’ll be signed out and their leaderboard entries will be hidden.`)) return;
          control.disabled = true;
          message($("manage-account-feedback"), "");
          try {
            await request("manage-accounts", {name:account.name,action});
            message($("manage-account-feedback"), account.name + (account.deleted ? " was restored." : " was deleted."), true);
            await loadManagedAccounts();
          } catch (error) {
            message($("manage-account-feedback"), error.message);
          } finally {
            control.disabled = false;
          }
        });
      controls.append(control);
      row.append(controls);
      return row;
    }));
    if (data.more) list.append(make("p", "", "Enter a more specific username to see more results."));
  } catch (error) {
    if (requestId === accountSearchRequest) list.replaceChildren(make("p", "", error.message));
  }
}

$("manage-accounts")?.addEventListener("click", () => {
  $("search-accounts").reset();
  message($("manage-account-feedback"), "");
  $("manage-accounts-dialog").showModal();
  loadManagedAccounts();
});
$("close-manage-accounts")?.addEventListener("click", () => $("manage-accounts-dialog").close());
$("search-accounts")?.addEventListener("submit", event => {
  event.preventDefault();
  loadManagedAccounts();
});

$("answer-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (!view.player) return openAuth("register");
  const submit = $("submit");
  submit.disabled = true;
  message($("answer-error"), "");
  try {
    const data = await request("attempt", {
      day: view.question.id,
      version: view.question.version,
      attempt: view.player.attempts,
      answers: [...$("answer-fields").querySelectorAll("input")].map(input => input.value),
      explanation: $("explanation").value
    });
    view.player = data.player;
    renderProgress();
    if (view.player.status === "active") {
      const remaining = 5 - view.player.attempts;
      message($("answer-error"), "That answer didn’t match. " + remaining + (remaining === 1 ? " attempt remaining." : " attempts remaining."));
    } else {
      $("result").tabIndex = -1;
      $("result").focus({preventScroll: true});
    }
  } catch (error) {
    if (error.status === 409 || error.status === 401) await refresh();
    message($("answer-error"), error.message);
  } finally {
    submit.disabled = false;
  }
});

$("repair-button").addEventListener("click", async () => {
  $("repair-button").disabled = true;
  try {
    const data = await request("repair", {});
    view.player = data.player;
    renderProgress();
    message($("repair-feedback"), "Yesterday’s streak is repaired.", true);
  } catch (error) {
    message($("repair-feedback"), error.message);
  } finally {
    $("repair-button").disabled = false;
  }
});

function boardEmpty(title, description) {
  const empty = make("div", "empty");
  empty.append(make("strong", "", title), make("p", "", description));
  $("board-body").replaceChildren(empty);
}

async function renderBoard() {
  const requestId = ++view.boardRequest;
  const reasoning = view.boardMode === "reasoning";
  $("board-description").textContent = reasoning ?
    "Ranked by average score across graded explanations." : "One point for each daily challenge solved.";
  boardEmpty("Loading rankings…", "");
  try {
    const {entries} = await request("leaderboard?mode=" + view.boardMode);
    if (requestId !== view.boardRequest) return;
    if (!entries.length) {
      boardEmpty("The leaderboard is open", reasoning ?
        "Submit an explanation with your daily answer to get ranked." : "Solve the daily challenge to claim the first spot.");
      return;
    }
    const wrap = make("div", "table-wrap");
    const table = make("table");
    table.setAttribute("aria-label", reasoning ? "Explanation quality rankings" : "Correct answer rankings");
    const heading = table.createTHead().insertRow();
    for (const title of ["Rank","Player","Streak",reasoning ? "Avg. score" : "Points"]) {
      const th = make("th", "", title);
      th.scope = "col";
      heading.append(th);
    }
    const body = table.createTBody();
    for (const entry of entries) {
      const row = body.insertRow();
      row.classList.toggle("you", entry.you);
      row.insertCell().textContent = "#" + entry.rank;
      const name = make("div", "table-player");
      name.append(make("strong", "", entry.name));
      if (entry.you) name.append(make("span", "you-label", "You"));
      row.insertCell().append(name);
      row.insertCell().textContent = entry.streak + (entry.streak === 1 ? " day" : " days");
      row.insertCell().textContent = reasoning ? entry.average + "%" : entry.points;
    }
    wrap.append(table);
    $("board-body").replaceChildren(wrap);
  } catch (error) {
    if (requestId === view.boardRequest) boardEmpty("Couldn’t load the rankings", error.message);
  }
}

function navigate() {
  const board = location.hash === "#leaderboard";
  $("daily-view").hidden = board;
  $("leaderboard-view").hidden = !board;
  $("daily-link").toggleAttribute("aria-current", !board);
  $("board-link").toggleAttribute("aria-current", board);
  (board ? $("board-link") : $("daily-link")).setAttribute("aria-current", "page");
  window.scrollTo(0,0);
  if (board) renderBoard();
}

for (const tab of document.querySelectorAll("[data-mode]")) {
  tab.addEventListener("click", () => {
    view.boardMode = tab.dataset.mode;
    for (const other of document.querySelectorAll("[data-mode]")) other.setAttribute("aria-pressed", String(other === tab));
    renderBoard();
  });
}
window.addEventListener("hashchange", navigate);
const easternDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit"
});
function checkForNewDay() {
  if (!accountReturn && !document.hidden && view.question?.id !== easternDate.format(new Date())) refresh();
  else scheduleAIRefresh();
}
document.addEventListener("visibilitychange", checkForNewDay);
setInterval(checkForNewDay, 30000);
async function start() {
  if (accountReturn) {
    document.title = "Account · eljweh ser elnjeh";
    $("main").hidden = true;
    if (query.get("mode") === "reset") {
      await checkRecovery();
      return;
    }
    openAuth(query.get("mode") === "register" ? "register" : "login");
    if (!/^[a-f0-9]{64}$/.test(accountChallenge ?? "")) {
      $("auth-submit").disabled = true;
      $("auth-switch").disabled = true;
      message($("auth-error"), "This sign-in link is invalid. Close this form and try again from the practice site.");
    }
    return;
  }
  drawDiagram(true);
  const code = apiOrigin ? new URLSearchParams(location.hash.slice(1)).get("signin") : null;
  if (!code) {
    if (location.hash) navigate();
    await refresh();
    return;
  }
  let pending, error;
  try {
    pending = JSON.parse(sessionStorage.getItem(pendingKey));
    sessionStorage.removeItem(pendingKey);
    if (!pending?.verifier) throw new Error("Open sign-in from this tab and try again.");
    await request("exchange", {code, verifier: pending.verifier});
  } catch (cause) {
    error = cause.message;
  }
  history.replaceState(null, "", location.pathname + location.search + (pending?.board ? "#leaderboard" : ""));
  if (pending?.board) navigate();
  await refresh();
  if (pending && pending.day === view.question?.id &&
      (pending.version ?? "legacy") === (view.question?.version ?? "legacy")) {
    $("answer-fields").querySelectorAll("input").forEach((input, i) => input.value = pending.answers?.[i] ?? "");
    $("explanation").value = pending.explanation ?? "";
  }
  if (error) showLoadError(error);
}
start();
