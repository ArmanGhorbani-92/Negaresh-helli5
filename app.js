(() => {
  "use strict";

  const cfg = window.SUPABASE_CONFIG || {};
  const school = window.SCHOOL_CONFIG || {};
  const configured = cfg.url && !cfg.url.includes("YOUR_PROJECT") && cfg.anonKey && !cfg.anonKey.includes("YOUR_SUPABASE");
  const supabase = configured ? window.supabase.createClient(cfg.url, cfg.anonKey) : null;
  const classes = ["801", "802", "803", "804", "805"];
  let students = [];
  let history = [];
  let activeRank = "school";
  let session = null;
  const $ = (id) => document.getElementById(id);
  const fa = (n) => Number(n || 0).toLocaleString("fa-IR");
  const classFa = (n) => String(n).replace(/[0-9]/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);

  function toast(message, kind = "info") {
    const el = $("toast");
    el.textContent = message;
    el.className = `toast show ${kind}`;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => el.className = "toast", 3500);
  }
  function setMessage(el, message, kind = "") {
    el.textContent = message;
    el.className = `form-message ${kind}`;
  }
  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
      "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
    }[c]));
  }
  function setSchoolIdentity() {
    ["schoolName", "footerSchool"].forEach(id => $(id).textContent = school.name || "علامه حلی ۵");
    ["schoolYear", "footerYear"].forEach(id => $(id).textContent = school.year || "۱۴۰۵–۱۴۰۶");
    if (school.logoPath) {
      ["schoolLogo", "footerLogo", "loginLogo"].forEach(id => {
        const el = $(id);
        el.innerHTML = `<img src="${escapeHTML(school.logoPath)}" alt="لوگوی مدرسه">`;
      });
    }
  }
  function showSetupMessage() {
    $("studentRows").innerHTML = `<tr><td colspan="5" class="empty-state setup-state"><b>اتصال Supabase هنوز تنظیم نشده است</b><span>آدرس پروژه و کلید عمومی را در فایل config.js قرار بده، سپس فایل supabase.sql را در SQL Editor اجرا کن.</span></td></tr>`;
    $("rankingList").innerHTML = `<div class="empty-state">بعد از اتصال دیتابیس، رتبه‌بندی به‌صورت خودکار نمایش داده می‌شود.</div>`;
    $("classCards").querySelectorAll(".class-card").forEach(card => {
      card.classList.remove("skeleton");
      card.innerHTML = `<span>${classFa(card.dataset.class)}</span><small>برای مشاهده کلاس کلیک کن</small><i>↗</i>`;
    });
  }
  async function loadData() {
    if (!supabase) { showSetupMessage(); return; }
    $("studentRows").innerHTML = `<tr><td colspan="5" class="empty-state">در حال دریافت اطلاعات...</td></tr>`;
    const { data, error } = await supabase.from("students").select("id,full_name,class_code,points,created_at").order("full_name");
    if (error) {
      console.error(error);
      $("studentRows").innerHTML = `<tr><td colspan="5" class="empty-state">دریافت اطلاعات ناموفق بود. تنظیمات SQL و دسترسی عمومی را بررسی کن.</td></tr>`;
      toast("خطا در دریافت اطلاعات دانش‌آموزان", "error");
      return;
    }
    students = data || [];
    renderStats();
    renderClasses();
    renderStudents();
    renderRanking();
    if (session) renderTeacher();
  }
  function renderStats() {
    const total = students.reduce((sum, s) => sum + Number(s.points || 0), 0);
    const top = [...students].sort((a,b) => Number(b.points)-Number(a.points))[0];
    $("studentCount").textContent = fa(students.length);
    $("totalPoints").textContent = fa(total);
    $("heroTotal").textContent = fa(total);
    $("topStudent").textContent = top ? top.full_name : "—";
    $("topStudentClass").textContent = top ? `کلاس ${classFa(top.class_code)}` : "هنوز دانش‌آموزی ثبت نشده";
  }
  function renderClasses() {
    $("classCards").innerHTML = classes.map(code => {
      const list = students.filter(s => s.class_code === code);
      const sum = list.reduce((n,s) => n + Number(s.points || 0), 0);
      return `<button class="class-card" data-class="${code}">
        <div class="class-card-top"><span class="class-number">${classFa(code)}</span><span class="class-arrow">↗</span></div>
        <small>${fa(list.length)} دانش‌آموز</small><div class="class-card-bottom"><b>${fa(sum)}</b><span>مجموع امتیاز</span></div>
        <div class="class-progress"><i style="width:${Math.min(100, list.length ? sum / Math.max(1,totalPointsForClass(code))*100 : 0)}%"></i></div>
      </button>`;
    }).join("");
    $("classCards").querySelectorAll(".class-card").forEach(card => card.addEventListener("click", () => {
      $("classFilter").value = card.dataset.class;
      $("studentSearch").value = "";
      renderStudents();
      $("studentPanel").scrollIntoView({behavior:"smooth"});
    }));
  }
  function totalPointsForClass(code) {
    return students.filter(s => s.class_code === code).reduce((sum,s) => sum + Number(s.points || 0), 0) || 1;
  }
  function renderStudents() {
    const query = $("studentSearch").value.trim().toLocaleLowerCase("fa");
    const filter = $("classFilter").value;
    const allRank = [...students].sort((a,b) => Number(b.points)-Number(a.points));
    const list = students.filter(s => (filter === "all" || s.class_code === filter) && s.full_name.toLocaleLowerCase("fa").includes(query));
    list.sort((a,b) => Number(b.points)-Number(a.points));
    $("studentRows").innerHTML = list.length ? list.map(s => {
      const rank = allRank.findIndex(x => x.id === s.id) + 1;
      const classRank = students.filter(x => x.class_code === s.class_code).sort((a,b) => Number(b.points)-Number(a.points)).findIndex(x => x.id === s.id) + 1;
      return `<tr><td><span class="rank-badge ${rank <= 3 ? "top-rank" : ""}">${fa(filter === "all" ? rank : classRank)}</span></td><td><b class="student-name">${escapeHTML(s.full_name)}</b></td><td><span class="class-pill">${classFa(s.class_code)}</span></td><td><strong class="points-value">${fa(s.points)}</strong></td><td><span class="trend-neutral">● ثبت‌شده</span></td></tr>`;
    }).join("") : `<tr><td colspan="5" class="empty-state">دانش‌آموزی با این مشخصات پیدا نشد.</td></tr>`;
    $("resultCount").textContent = `${fa(list.length)} دانش‌آموز`;
  }
  function renderRanking() {
    const list = activeRank === "school" ? [...students] : students.filter(s => s.class_code === $("rankingClass").value);
    list.sort((a,b) => Number(b.points)-Number(a.points));
    $("rankingTitle").textContent = activeRank === "school" ? "برترین‌های مدرسه" : `برترین‌های کلاس ${classFa($("rankingClass").value)}`;
    $("rankingSubtitle").textContent = activeRank === "school" ? "رتبه کل میان تمام کلاس‌ها" : "رتبه‌بندی مستقل در کلاس انتخاب‌شده";
    $("rankingClass").hidden = activeRank !== "class";
    $("rankingList").innerHTML = list.slice(0, 10).map((s,i) => `<div class="rank-row ${i===0?"rank-first":""}">
      <span class="rank-number">${i===0?"♛":fa(i+1)}</span><div class="rank-avatar">${escapeHTML(s.full_name.trim().slice(0,1))}</div>
      <div class="rank-person"><b>${escapeHTML(s.full_name)}</b><small>کلاس ${classFa(s.class_code)}</small></div><strong>${fa(s.points)} <small>امتیاز</small></strong>
    </div>`).join("") || `<div class="empty-state">هنوز اطلاعاتی برای رتبه‌بندی وجود ندارد.</div>`;
  }
  async function login(email, password) {
    if (!supabase) return setMessage($("loginMessage"), "ابتدا اتصال Supabase را در config.js تنظیم کن.", "error");
    setMessage($("loginMessage"), "در حال بررسی اطلاعات ورود...");
    const { data, error } = await supabase.auth.signInWithPassword({email, password});
    if (error) return setMessage($("loginMessage"), "ورود ناموفق بود. ایمیل و رمز عبور را بررسی کن.", "error");
    session = data.session;
    $("loginModal").hidden = true;
    $("teacherArea").hidden = false;
    $("teacherLoginOpen").textContent = "پنل معلم ✓";
    await loadHistory();
    renderTeacher();
    $("teacherArea").scrollIntoView({behavior:"smooth"});
    toast("با موفقیت وارد پنل معلم شدی", "success");
  }
  async function logout() {
    if (supabase) await supabase.auth.signOut();
    session = null;
    $("teacherArea").hidden = true;
    $("teacherLoginOpen").innerHTML = 'ورود معلم <span>↗</span>';
    toast("از حساب معلم خارج شدی");
  }
  function renderTeacher() {
    if (!session) return;
    const code = $("teacherClass").value;
    const query = $("teacherSearch").value.trim().toLocaleLowerCase("fa");
    const list = students.filter(s => s.class_code === code && s.full_name.toLocaleLowerCase("fa").includes(query));
    $("teacherRows").innerHTML = list.map(s => `<tr data-id="${s.id}">
      <td><b class="student-name">${escapeHTML(s.full_name)}</b><small class="table-sub">کلاس ${classFa(s.class_code)}</small></td>
      <td><strong class="points-value">${fa(s.points)}</strong></td>
      <td><div class="score-input"><select class="change-mode" aria-label="نوع تغییر"><option value="add">افزایش +</option><option value="subtract">کاهش −</option><option value="set">تنظیم =</option></select><input class="change-amount" type="number" min="0" step="1" placeholder="مقدار" aria-label="مقدار امتیاز"></div></td>
      <td><input class="reason-input" type="text" maxlength="250" placeholder="مثلاً مشارکت عالی..." aria-label="دلیل تغییر"></td>
      <td><button class="button button-small button-primary save-score" data-id="${s.id}">ثبت تغییر</button></td>
    </tr>`).join("") || `<tr><td colspan="5" class="empty-state">دانش‌آموزی در این کلاس پیدا نشد.</td></tr>`;
    $("teacherRows").querySelectorAll(".save-score").forEach(btn => btn.addEventListener("click", () => updateScore(btn.dataset.id, btn.closest("tr"))));
  }
  async function updateScore(id, row) {
    const mode = row.querySelector(".change-mode").value;
    const amount = Number(row.querySelector(".change-amount").value);
    const reason = row.querySelector(".reason-input").value.trim();
    const student = students.find(s => s.id === id);
    if (!student || !Number.isFinite(amount) || amount < 0 || !Number.isInteger(amount)) return toast("مقدار باید عدد صحیح و صفر یا بیشتر باشد.", "error");
    let next = mode === "add" ? Number(student.points) + amount : mode === "subtract" ? Number(student.points) - amount : amount;
    if (next < 0) return toast("امتیاز دانش‌آموز نمی‌تواند منفی شود.", "error");
    const delta = next - Number(student.points);
    if (delta === 0) return toast("تغییری در امتیاز ایجاد نشده است.", "info");
    const button = row.querySelector(".save-score");
    button.disabled = true; button.textContent = "در حال ثبت...";
    const { error } = await supabase.rpc("teacher_change_student_points", {
      p_student_id: id, p_new_points: next, p_delta: delta, p_reason: reason || null
    });
    button.disabled = false; button.textContent = "ثبت تغییر";
    if (error) {
      console.error(error);
      toast("ثبت انجام نشد. نقش معلم و تابع SQL را بررسی کن.", "error");
      return;
    }
    toast(`امتیاز ${student.full_name} ثبت شد.`, "success");
    await loadData(); await loadHistory();
  }
  async function loadHistory() {
    if (!supabase || !session) return;
    const { data, error } = await supabase.from("score_history").select("id,student_id,delta,new_points,reason,created_at,students(full_name,class_code)").order("created_at",{ascending:false}).limit(30);
    if (error) {
      $("historyRows").textContent = "دریافت تاریخچه ممکن نشد. دسترسی معلم را بررسی کن.";
      return;
    }
    history = data || [];
    $("historyRows").innerHTML = history.map(h => `<div class="history-item"><span class="history-sign ${h.delta>=0?"positive":"negative"}">${h.delta>=0?"+":""}${fa(h.delta)}</span><div><b>${escapeHTML(h.students?.full_name || "دانش‌آموز")}</b><small>کلاس ${classFa(h.students?.class_code || "")} · ${escapeHTML(h.reason || "بدون توضیح")}</small></div><span class="history-new">${fa(h.new_points)} امتیاز</span><time>${new Date(h.created_at).toLocaleDateString("fa-IR")}</time></div>`).join("") || "هنوز تغییری ثبت نشده است.";
  }
  function downloadCSV(rows, filename) {
    const csv = "\uFEFF" + rows.map(row => row.map(cell => `"${String(cell ?? "").replace(/"/g,'""')}"`).join(",")).join("\r\n");
    const blob = new Blob([csv], {type:"text/csv;charset=utf-8;"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
    toast("فایل گزارش آماده شد.", "success");
  }
  function exportClass() {
    const code = $("teacherClass").value;
    const list = students.filter(s => s.class_code === code).sort((a,b) => Number(b.points)-Number(a.points));
    const rows = [["نام دانش‌آموز","کلاس","امتیاز فعلی","رتبه کلاسی"], ...list.map((s,i) => [s.full_name, s.class_code, s.points, i+1])];
    downloadCSV(rows, `گزارش-کلاس-${code}.csv`);
  }
  function exportHistory() {
    const rows = [["دانش‌آموز","کلاس","تغییر امتیاز","امتیاز جدید","دلیل","زمان"], ...history.map(h => [h.students?.full_name,h.students?.class_code,h.delta,h.new_points,h.reason,h.created_at])];
    downloadCSV(rows, "تاریخچه-امتیازات.csv");
  }
  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("scorehub-theme", theme);
    $("themeToggle").textContent = theme === "dark" ? "☼" : "◐";
  }
  function wireEvents() {
    $("themeToggle").addEventListener("click", () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
    $("studentSearch").addEventListener("input", renderStudents);
    $("classFilter").addEventListener("change", renderStudents);
    $("rankingClass").addEventListener("change", renderRanking);
    document.querySelectorAll(".tab").forEach(tab => tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
      tab.classList.add("active"); activeRank = tab.dataset.rank; renderRanking();
    }));
    $("teacherLoginOpen").addEventListener("click", () => $("loginModal").hidden = false);
    $("loginClose").addEventListener("click", () => $("loginModal").hidden = true);
    $("loginModal").addEventListener("click", e => { if (e.target === $("loginModal")) $("loginModal").hidden = true; });
    $("loginForm").addEventListener("submit", e => { e.preventDefault(); login($("loginEmail").value.trim(), $("loginPassword").value); });
    $("logoutButton").addEventListener("click", logout);
    $("teacherClass").addEventListener("change", renderTeacher);
    $("teacherSearch").addEventListener("input", renderTeacher);
    $("exportClass").addEventListener("click", exportClass);
    $("exportHistory").addEventListener("click", exportHistory);
    $("refreshButton").addEventListener("click", async () => { await loadData(); await loadHistory(); toast("اطلاعات به‌روزرسانی شد.", "success"); });
  }
  async function init() {
    setSchoolIdentity();
    setTheme(localStorage.getItem("scorehub-theme") || "light");
    wireEvents();
    if (supabase) {
      const { data } = await supabase.auth.getSession();
      session = data.session;
      if (session) {
        $("teacherArea").hidden = false;
        $("teacherLoginOpen").textContent = "پنل معلم ✓";
      }
      await loadData();
      if (session) await loadHistory();
    } else showSetupMessage();
  }
  init();
})();
