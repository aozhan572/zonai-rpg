import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { supabase, isSupabaseConfigured } from "./supabase";
import {
  Shield, Users, Trophy, LogOut, UserRound, Mail, Lock,
  ClipboardList
} from "lucide-react";
import "./style.css";

function getPeriodKey(category) {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const date = new Date(Date.UTC(
    Number(values.year), Number(values.month) - 1, Number(values.day)
  ));

  if (category === "daily") {
    return `${values.year}-${values.month}-${values.day}`;
  }

  if (category === "weekly") {
    const day = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - day);
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    const week = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
    return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
  }

  return "once";
}

// Kurucu unvanı yalnızca kurucunun oyun içi takma adına gösterilir.
const FOUNDER_NICKNAME = "Radyo İblisi";
function isFounderNickname(nickname) {
  return String(nickname || "").trim().toLocaleLowerCase("tr-TR") === FOUNDER_NICKNAME.toLocaleLowerCase("tr-TR");
}

const RANKS = [
  { name: "Kıvılcım", xp: 0 },
  { name: "Zonai Çırağı", xp: 500 },
  { name: "Rün Avcısı", xp: 1500 },
  { name: "Enerji Muhafızı", xp: 3000 },
  { name: "Kadim Savaşçı", xp: 5000 },
  { name: "Hyrule Koruyucusu", xp: 8000 },
  { name: "Sages (Bilgeler)", xp: 12000 },
  { name: "Zonai Varisi", xp: 17000 },
  { name: "Hyrule Efsanesi", xp: 23000 },
  { name: "Zamanın Kahramanı", xp: 30000 }
];

function getRankInfo(totalXp = 0) {
  const xp = Math.max(0, Number(totalXp) || 0);
  let index = 0;
  for (let i = 0; i < RANKS.length; i += 1) {
    if (xp >= RANKS[i].xp) index = i;
  }
  return { ...RANKS[index], index, next: RANKS[index + 1] || null };
}

// Seviye, toplam XP üzerinden hesaplanır. Her 500 XP yeni seviye kazandırır.
function getLevelInfo(totalXp = 0) {
  const xp = Math.max(0, Number(totalXp) || 0);
  const level = Math.floor(xp / 500) + 1;
  const currentLevelXp = xp % 500;
  const nextLevelXp = 500;
  return {
    level,
    currentLevelXp,
    nextLevelXp,
    remainingXp: nextLevelXp - currentLevelXp,
    progress: (currentLevelXp / nextLevelXp) * 100
  };
}

function App() {
  const [session, setSession] = useState(null);
  const [mode, setMode] = useState("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("home");
  const [profile, setProfile] = useState(null);
  const [friendName, setFriendName] = useState("");
  const [friends, setFriends] = useState([]);
  const [requests, setRequests] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [shopProducts, setShopProducts] = useState([]);
const [shopCategory, setShopCategory] = useState("all");
  const [inventory, setInventory] = useState([]);
  const [cores, setCores] = useState(0);
  const [shopBusy, setShopBusy] = useState("");
  const [tasks, setTasks] = useState([]);
  const [completions, setCompletions] = useState([]);
  const [taskBusy, setTaskBusy] = useState("");
const [goals, setGoals] = useState([]);
const [goalTitle, setGoalTitle] = useState("");
const [goalDescription, setGoalDescription] = useState("");
const [goalCategory, setGoalCategory] = useState("ders");
const [goalDifficulty, setGoalDifficulty] = useState("normal");
const [goalBusy, setGoalBusy] = useState(false);
const [goalProof, setGoalProof] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminSubmissions, setAdminSubmissions] = useState([]);
  const [reviewBusy, setReviewBusy] = useState("");

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user) loadEverything();
    else {
      setProfile(null);
      setFriends([]);
      setRequests([]);
      setTasks([]);
      setCompletions([]);
      setShopProducts([]);
      setInventory([]);
      setCores(0);
    }
  }, [session?.user?.id]);

  async function loadEverything() {
    if (!supabase || !session?.user) return;
    const uid = session.user.id;

    const [p, f, r, l, t, c, g, wallet, products, owned, adminCheck] = await Promise.all([
      supabase.from("profiles").select("id,nickname,hero_class,level,xp,rp").eq("id", uid).maybeSingle(),
      supabase.from("friend_requests").select("id,sender_id,receiver_id,status,created_at").eq("status", "accepted").or(`sender_id.eq.${uid},receiver_id.eq.${uid}`),
      supabase.from("friend_requests").select("id,sender_id,receiver_id,status,created_at").eq("status", "pending").eq("receiver_id", uid),
      supabase.from("profiles").select("id,nickname,hero_class,level,xp").order("xp", { ascending: false }).limit(20),
      supabase.from("task_templates").select("id,code,title,description,category,xp_reward").eq("is_active", true).order("category"),
      supabase.from("task_completions").select("id,task_id,period_key,completed_at").eq("player_id", uid),
      supabase.from("player_goals").select("id,title,description,category,difficulty,reward_rp,status,created_at").eq("player_id", uid).order("created_at", { ascending: false }),
      supabase.from("player_wallets").select("cores").eq("player_id", uid).maybeSingle(),
      supabase.from("shop_products").select("id,name,description,category,icon,rarity,rp_price,cores_price,stock,active").eq("active", true).order("name"),
      supabase.from("player_inventory").select("product_id,quantity").eq("player_id", uid),
      supabase.from("zonai_admins").select("user_id").eq("user_id", uid).maybeSingle()
    ]);

    if (p.data) setProfile(p.data);
    if (wallet.error) setMessage(`Cüzdan yüklenemedi: ${wallet.error.message}`);
    setCores(Number(wallet.data?.cores || 0));
    if (products.error) setMessage(`Dükkân yüklenemedi: ${products.error.message}`);
setShopProducts(products.data || []);
    if (owned.error) setMessage(`Envanter yüklenemedi: ${owned.error.message}`);
    setInventory(owned.data || []);
    setFriends(f.data || []);
    setRequests(r.data || []);
    setLeaderboard(l.data || []);
    if (t.error) setMessage(`Görevler yüklenemedi: ${t.error.message}`);
    else setTasks(t.data || []);
    if (c.error) setMessage(`Görev kayıtları yüklenemedi: ${c.error.message}`);
    else setCompletions(c.data || []);
    if (g.error) setMessage(`Hedefler yüklenemedi: ${g.error.message}`);
    else setGoals(g.data || []);

    const admin = !adminCheck.error && Boolean(adminCheck.data);
    setIsAdmin(admin);
    if (admin) {
      const { data: submissions, error: submissionsError } = await supabase
        .from("goal_submissions")
        .select("id,goal_id,player_id,proof_note,evidence_url,status,submitted_at")
        .eq("status", "pending")
        .order("submitted_at", { ascending: true });

      if (submissionsError) {
        setMessage(`Onay başvuruları yüklenemedi: ${submissionsError.message}`);
        setAdminSubmissions([]);
      } else if (submissions?.length) {
        const goalIds = [...new Set(submissions.map((item) => item.goal_id))];
        const playerIds = [...new Set(submissions.map((item) => item.player_id))];
        const [goalRows, playerRows] = await Promise.all([
          supabase.from("player_goals").select("id,title,category,difficulty,reward_rp").in("id", goalIds),
          supabase.from("profiles").select("id,nickname").in("id", playerIds)
        ]);
        const goalMap = new Map((goalRows.data || []).map((item) => [item.id, item]));
        const playerMap = new Map((playerRows.data || []).map((item) => [item.id, item]));
        setAdminSubmissions(submissions.map((item) => ({
          ...item,
          goal: goalMap.get(item.goal_id),
          player: playerMap.get(item.player_id)
        })));
      } else {
        setAdminSubmissions([]);
      }
    } else {
      setAdminSubmissions([]);
    }
  }

  async function purchaseProduct(productId) {
    if (!supabase || shopBusy) return;
    setShopBusy(productId);
    setMessage("");
    try {
      const { error } = await supabase.rpc("purchase_shop_product", {
        p_product_id: productId,
        p_quantity: 1
      });
      if (error) throw error;
      setMessage("Satın alma başarılı! Eşya envanterine eklendi. 🎉");
      await loadEverything();
    } catch (err) {
      setMessage(err.message || "Satın alma tamamlanamadı.");
    } finally {
      setShopBusy("");
    }
  }

  async function createGoal(e) {
    e.preventDefault();
    if (!supabase || goalBusy) return;
    if (!goalTitle.trim()) {
      setMessage("Hedef başlığını yazmalısın.");
      return;
    }

    setGoalBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.from("player_goals").insert({
        player_id: session.user.id,
        title: goalTitle.trim(),
        description: goalDescription.trim(),
        category: goalCategory,
        difficulty: goalDifficulty
      });
      if (error) throw error;
      setGoalTitle("");
      setGoalDescription("");
      setMessage("Yeni hedefin oluşturuldu! 🎉");
      await loadEverything();
    } catch (err) {
      setMessage(err.message || "Hedef oluşturulamadı.");
    } finally {
      setGoalBusy(false);
    }
  }

  async function reviewGoal(submissionId, approved) {
    if (!supabase || !isAdmin || reviewBusy) return;
    setReviewBusy(submissionId);
    setMessage("");
    try {
      const { error } = await supabase.rpc("review_goal_submission", {
        p_submission_id: submissionId,
        p_approved: approved
      });
      if (error) throw error;
      setMessage(approved ? "Hedef onaylandı ve RP ödülü verildi! 🎉" : "Başvuru reddedildi.");
      await loadEverything();
    } catch (err) {
      setMessage(err.message || "Başvuru değerlendirilemedi.");
    } finally {
      setReviewBusy("");
    }
  }

  async function submitGoal(goalId, e) {
  e.preventDefault();

  if (!goalProof.trim()) {
    setMessage("Lütfen kanıt notunu yaz.");
    return;
  }

  setGoalBusy(true);
  setMessage("");

  try {
    const { error } = await supabase
      .from("goal_submissions")
      .insert({
        goal_id: goalId,
        player_id: session.user.id,
        proof_note: goalProof.trim()
      });

    if (error) throw error;

    setGoalProof("");
    setMessage("Kanıtın incelemeye gönderildi!");
    await loadEverything();
  } catch (err) {
    setMessage(err.message || "Kanıt gönderilemedi.");
  } finally {
    setGoalBusy(false);
  }
}
  async function authenticate(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { nickname: nickname.trim() } }
        });
        if (error) throw error;
        setMessage(data.session ? "Hesabın oluşturuldu!" : "Kayıt isteği alındı. E-posta doğrulaması gerekiyorsa gelen kutunu kontrol et.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        setMessage("Giriş başarılı!");
      }
    } catch (err) {
      setMessage(err.message || "Bir hata oluştu.");
    } finally {
      setBusy(false);
    }
  }

  async function completeTask(task) {
    if (!supabase || taskBusy) return;
    setTaskBusy(task.id);
    setMessage("");
    try {
      const { data, error } = await supabase.rpc("complete_task", { p_task_id: task.id });
      if (error) throw error;
      setMessage(data?.message || "Görev sonucu alındı.");
      await loadEverything();
    } catch (err) {
      setMessage(err.message || "Görev tamamlanamadı.");
    } finally {
      setTaskBusy("");
    }
  }

  async function sendFriendRequest(e) {
    e.preventDefault();
    setMessage("");
    const target = friendName.trim();
    if (!target || target.toLowerCase() === profile?.nickname?.toLowerCase()) {
      setMessage("Kendi takma adını veya boş bir ad yazamazsın.");
      return;
    }
    const { data: targetProfile, error: findError } = await supabase
      .from("profiles").select("id,nickname").ilike("nickname", target).maybeSingle();
    if (findError || !targetProfile) {
      setMessage("Bu takma adla bir oyuncu bulunamadı.");
      return;
    }
    if (targetProfile.id === session.user.id) {
      setMessage("Kendine istek gönderemezsin.");
      return;
    }
    const { error } = await supabase.from("friend_requests").insert({ sender_id: session.user.id, receiver_id: targetProfile.id });
    if (error) setMessage(error.code === "23505" ? "Bu oyuncuya zaten bekleyen veya kabul edilmiş bir isteğin var." : error.message);
    else {
      setMessage("Arkadaşlık isteği gönderildi!");
      setFriendName("");
      loadEverything();
    }
  }

  async function respondRequest(id, status) {
    const { error } = await supabase.from("friend_requests").update({ status }).eq("id", id);
    setMessage(error ? error.message : (status === "accepted" ? "Arkadaş eklendi!" : "İstek reddedildi."));
    loadEverything();
  }

  async function logout() {
    await supabase.auth.signOut();
  }

  if (!isSupabaseConfigured) return <SetupScreen />;
  if (!session) return <AuthScreen {...{mode,setMode,email,setEmail,password,setPassword,nickname,setNickname,message,busy,authenticate}} />;

  const friendIds = friends.map(x => x.sender_id === session.user.id ? x.receiver_id : x.sender_id);
  const friendProfiles = leaderboard.filter(p => friendIds.includes(p.id));

  function taskIsComplete(task) {
    const period = getPeriodKey(task.category);
    return completions.some((item) => item.task_id === task.id && item.period_key === period);
  }

  const levelInfo = getLevelInfo(profile?.xp ?? 0);
  const rankInfo = getRankInfo(profile?.xp ?? 0);

  const taskGroups = [
    { key: "daily", title: "Günlük Görevler" },
    { key: "weekly", title: "Haftalık Görevler" },
    { key: "special", title: "Özel Görevler" }
  ];

  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><span className="rune">◈</span><div>ZONAI RPG<small>LGS ADVENTURE</small></div></div>
      <nav>
        <button className={tab==="home"?"selected":""} onClick={()=>setTab("home")}>⌂ Ana Kamp</button>
        <button className={tab==="tasks"?"selected":""} onClick={()=>setTab("tasks")}><ClipboardList size={17}/> Görevler</button>
        <button className={tab==="shop"?"selected":""} onClick={()=>setTab("shop")}>🛒 Dükkân</button>
<button className={tab==="goals"?"selected":""} onClick={()=>setTab("goals")}>🎯 Gerçek Hayat Hedefleri</button>
        {isAdmin && <button className={tab==="admin"?"selected":""} onClick={()=>setTab("admin")}>👑 Kurucu Onay Paneli</button>}
        <button className={tab==="friends"?"selected":""} onClick={()=>setTab("friends")}><Users size={17}/> Arkadaşlar</button>
        <button className={tab==="ranking"?"selected":""} onClick={()=>setTab("ranking")}><Trophy size={17}/> Sıralama</button>
        <button className={tab==="profile"?"selected":""} onClick={()=>setTab("profile")}><UserRound size={17}/> Profil</button>
      </nav>
      <div className="sidebar-bottom">KADİM ENERJİ AĞI<br/>Çevrimiçi sürüm · v1.1</div>
    </aside>
    <main className="main">
      <header className="topbar"><div><div className="eyebrow">KADİM ENERJİ AĞI · AKTİF</div><h1>{tab==="home"?"Ana Kamp":tab==="tasks"?"Görev Merkezi":tab==="shop"?"Kadim Dükkân":tab==="goals"?"Hedef Merkezi":tab==="admin"?"Kurucu Onay Paneli":tab==="friends"?"Arkadaşlar":tab==="ranking"?"Kahramanlar Sıralaması":"Oyuncu Profili"}</h1></div>
        <button className="logout" onClick={logout}><LogOut size={16}/> Çıkış</button>
      </header>
      {message && <div className="notice" role="status">{message}</div>}
      {tab==="home" && <div className="cards">
        <section className="card hero-card"><div className="eyebrow">KAHRAMAN DURUMU</div><h2>{profile?.nickname || "Oyuncu"}{isFounderNickname(profile?.nickname) && <span className="rank"> · 👑 Uygulama Kurucusu Overlord</span>}</h2><div className="rank">{rankInfo.name}{rankInfo.index === 6 && <span className="rank"> · ✨ Bilge Rozeti</span>}</div><div className="xp">{profile?.xp ?? 0} XP</div><p>Seviye {levelInfo.level} · {profile?.hero_class || "Kahraman"}</p><div className="progress"><span style={{width:`${levelInfo.progress}%`}}/></div><small>{levelInfo.currentLevelXp}/500 XP · Sonraki seviyeye {levelInfo.remainingXp} XP kaldı. Toplam XP hesabında saklanır.</small></section>
        <section className="card"><h3>💰 Cüzdanın</h3><strong className="metric">{Number(profile?.rp || 0)} RP</strong><p>🔷 {cores} Çekirdek</p><button className="primary" onClick={()=>setTab("shop")}>Dükkâna git</button></section>
        <section className="card"><h3><ClipboardList/> Görevlerin</h3><strong className="metric">{tasks.length}</strong><p>Aktif görev</p><button className="primary" onClick={()=>setTab("tasks")}>Görevlere git</button></section>
        <section className="card"><h3><Users/> Arkadaşların</h3><strong className="metric">{friendIds.length}</strong><p>Kabul edilmiş arkadaş bağlantısı</p><button className="primary" onClick={()=>setTab("friends")}>Arkadaşlara git</button></section>
        <section className="card"><h3><Trophy/> Sıralaman</h3><strong className="metric">#{Math.max(1,leaderboard.findIndex(p=>p.id===session.user.id)+1)}</strong><p>İlk 20 oyuncu arasında</p><button className="primary" onClick={()=>setTab("ranking")}>Sıralamayı aç</button></section>
      </div>}
      {tab==="tasks" && <div className="cards">
        {taskGroups.map(group => <section className="card wide" key={group.key}>
          <h2><ClipboardList/> {group.title}</h2>
          {tasks.filter(task => task.category === group.key).length ? tasks.filter(task => task.category === group.key).map(task => {
            const completed = taskIsComplete(task);
            return <div className="listrow" key={task.id}>
              <div><b>{task.title}</b><p className="muted">{task.description}</p><small className="rank">+{task.xp_reward} XP</small></div>
              <button className={completed ? "quiet smallbtn" : "primary smallbtn"} disabled={completed || taskBusy === task.id} onClick={() => completeTask(task)}>
                {completed ? "Tamamlandı" : taskBusy === task.id ? "İşleniyor…" : "Görevi tamamla"}
              </button>
            </div>;
          }) : <p className="muted">Bu kategoride henüz görev yok.</p>}
        </section>)}
        <section className="card wide"><p className="muted">Not: Görev ödülü sunucu tarafında kontrol edilir. Aynı görev aynı dönem içinde ikinci kez XP vermez.</p></section>
      </div>}
      {tab==="shop" && <div className="cards">
        <section className="card wide">
          <h2>🛒 Kadim Dükkân</h2>
          <p className="muted">Görevlerden ve gerçek hayat hedeflerinden kazandığın para birimleriyle oyun içi eşyalar al.</p>
          <div className="listrow">
            <b>💠 RP: {Number(profile?.rp || 0)}</b>
            <b>🔷 Çekirdek: {cores}</b>
          </div>
        </section>
        <section className="card wide">
          <h2>Satıştaki Eşyalar</h2>
<div className="shop-categories">
  {[
    ["all", "🌌 Tümü"],
    ["weapons", "⚔️ Silahlar"],
    ["armor", "🛡️ Zırhlar"],
    ["cosmetics", "✨ Kozmetikler"],
    ["titles", "👑 Ünvanlar"],
    ["special", "🔮 Özel Eşyalar"]
  ].map(([value, label]) => (
    <button
      key={value}
      className={shopCategory === value ? "primary" : "quiet"}
      onClick={() => setShopCategory(value)}
    >
      {label}
    </button>
  ))}
</div>
          {shopProducts.filter(product =>
  shopCategory === "all" || product.category === shopCategory
).length ? shopProducts.filter(product =>
  shopCategory === "all" || product.category === shopCategory
).map(product => {
            const ownedCount = inventory.find(item => item.product_id === product.id)?.quantity || 0;
            const hasPrice = product.rp_price != null || product.cores_price != null;
            const soldOut = product.stock != null && Number(product.stock) <= 0;
            return <div className="listrow" key={product.id}>
              <div>
                <b>{product.name}</b>
                {product.description && <p className="muted">{product.description}</p>}
                <small className="rank">
                  {product.rp_price != null ? `${product.rp_price} RP` : ""}
                  {product.rp_price != null && product.cores_price != null ? " + " : ""}
                  {product.cores_price != null ? `${product.cores_price} Çekirdek` : ""}
                  {!hasPrice ? "Fiyat belirlenmemiş" : ""}
                </small>
                {product.stock != null && <p className="muted">Stok: {product.stock}</p>}
                {ownedCount > 0 && <small className="rank">Envanterinde: {ownedCount}</small>}
              </div>
              <button className="primary smallbtn"
                disabled={!hasPrice || soldOut || shopBusy === product.id}
                onClick={() => purchaseProduct(product.id)}>
                {shopBusy === product.id ? "Alınıyor..." : soldOut ? "Stokta yok" : "Satın al"}
              </button>
            </div>;
          }) : <p className="muted">
            {shopCategory === "all"
              ? "Dükkânda henüz ürün yok."
              : "Bu kategoride henüz ürün bulunmuyor."}
          </p>}
        </section>
        <section className="card wide">
          <h2>🎒 Envanterim</h2>
          {inventory.length ? inventory.map(item => {
            const product = shopProducts.find(row => row.id === item.product_id);
            return <div className="listrow" key={item.product_id}>
              <b>{product?.name || "Mağaza eşyası"}</b>
              <span className="muted">Adet: {item.quantity}</span>
            </div>;
          }) : <p className="muted">Envanterin şimdilik boş.</p>}
        </section>
      </div>}
      {tab==="goals" && <div className="cards">
  <section className="card wide">
    <h2>🎯 Kendi Hedefini Oluştur</h2>
    <p className="muted">Gerçek hayattaki başarılarını RP ödüllerine dönüştür!</p>

    <form onSubmit={createGoal} className="inline-form">
      <input
        required
        maxLength="80"
        value={goalTitle}
        onChange={e=>setGoalTitle(e.target.value)}
        placeholder="Hedefin adı"
      />

      <textarea
        value={goalDescription}
        onChange={e=>setGoalDescription(e.target.value)}
        placeholder="Hedefini açıkla..."
      />

     <select value={goalCategory} onChange={e=>setGoalCategory(e.target.value)}>
  <option value="ders">Eğitim</option>
  <option value="kitap">Kitap</option>
  <option value="spor">Spor</option>
  <option value="gelisim">Kişisel Gelişim</option>
</select>
      <select value={goalDifficulty} onChange={e=>setGoalDifficulty(e.target.value)}>
        <option value="easy">Kolay</option>
        <option value="normal">Normal</option>
        <option value="hard">Zor</option>
        <option value="very_hard">Çok Zor</option>
        <option value="legendary">Efsanevi</option>
      </select>

      <button className="primary" disabled={goalBusy}>
        {goalBusy ? "Oluşturuluyor..." : "Hedef Oluştur"}
      </button>
    </form>
  </section>

  <section className="card wide">
  <h2>📜 Hedeflerim</h2>

  {goals.length ? goals.map(goal =>
    <div className="listrow" key={goal.id}>
      <div>
        <b>{goal.title}</b>
        <p className="muted">{goal.description}</p>
        <small className="rank">
          {goal.category} · {goal.difficulty} · {goal.reward_rp} RP
        </small>
      </div>

      <span className="muted">
        {goal.status === "active" ? "Aktif" :
         goal.status === "pending_review" ? "Onay Bekliyor" :
         goal.status === "completed" ? "Tamamlandı" : goal.status}
      </span>

      {goal.status === "active" && (
        <form onSubmit={e => submitGoal(goal.id, e)} className="inline-form">
          <textarea
            required
            value={goalProof}
            onChange={e => setGoalProof(e.target.value)}
            placeholder="Hedefini nasıl tamamladığını açıkla..."
          />
          <button className="primary" disabled={goalBusy}>
            {goalBusy ? "Gönderiliyor..." : "Kanıt Gönder"}
          </button>
        </form>
      )}
    </div>
  ) : <p className="muted">Henüz hedef oluşturmadın.</p>}
</section>
</div>} 
{tab==="admin" && isAdmin && <div className="cards">
        <section className="card wide">
          <h2>👑 Hedef Onayları</h2>
          <p className="muted">Oyuncuların tamamladıkları hedefleri incele. Onaylanan hedeflerin RP ödülü otomatik verilir.</p>
          {adminSubmissions.length ? adminSubmissions.map((item) => (
            <div className="listrow" key={item.id}>
              <div>
                <b>{item.goal?.title || "Hedef bilgisi yüklenemedi"}</b>
                <p className="muted">Oyuncu: {item.player?.nickname || "Oyuncu"} · {item.goal?.category || "Kategori"} · {item.goal?.difficulty || "Zorluk"}</p>
                <p>{item.proof_note}</p>
                {item.evidence_url && <p><a href={item.evidence_url} target="_blank" rel="noreferrer">Kanıt bağlantısını aç</a></p>}
                <small className="rank">Ödül: {item.goal?.reward_rp ?? "?"} RP</small>
              </div>
              <div>
                <button className="primary smallbtn" disabled={reviewBusy === item.id} onClick={() => reviewGoal(item.id, true)}>
                  {reviewBusy === item.id ? "İşleniyor..." : "Onayla"}
                </button>{" "}
                <button className="quiet smallbtn" disabled={reviewBusy === item.id} onClick={() => reviewGoal(item.id, false)}>Reddet</button>
              </div>
            </div>
          )) : <p className="muted">Bekleyen hedef başvurusu yok.</p>}
        </section>
      </div>}
      {tab==="friends" && <div className="cards">
        <section className="card"><h2>Arkadaş ekle</h2><p>Arkadaşının oyun içi takma adını yaz. Gerçek isim paylaşmana gerek yok.</p><form onSubmit={sendFriendRequest} className="inline-form"><input value={friendName} onChange={e=>setFriendName(e.target.value)} placeholder="Oyuncu takma adı" maxLength="20"/><button className="primary">İstek gönder</button></form></section>
        <section className="card"><h2>Gelen istekler</h2>{requests.length ? requests.map(r=><div className="listrow" key={r.id}><span>Yeni arkadaşlık isteği</span><div><button className="primary smallbtn" onClick={()=>respondRequest(r.id,"accepted")}>Kabul</button> <button className="quiet smallbtn" onClick={()=>respondRequest(r.id,"rejected")}>Reddet</button></div></div>) : <p className="muted">Bekleyen istek yok.</p>}</section>
        <section className="card wide"><h2>Arkadaş listen</h2>{friendProfiles.length ? friendProfiles.map(f=><div className="listrow" key={f.id}><span>♙ {f.nickname}{isFounderNickname(f.nickname) && <span className="rank"> · 👑 Uygulama Kurucusu Overlord</span>}</span><span className="muted">Seviye {getLevelInfo(f.xp).level} · {getRankInfo(f.xp).name} · {f.xp} XP</span></div>) : <p className="muted">Henüz arkadaş görünmüyor. Arkadaşının kayıt olup takma adını paylaşması gerekiyor.</p>}</section>
      </div>}
      {tab==="ranking" && <section className="card"><h2><Trophy/> İlk 20 Kahraman</h2>{leaderboard.map((p,i)=><div className="listrow" key={p.id}><b>#{i+1}　{p.nickname}{p.id===session.user.id?" (Sen)":""}{isFounderNickname(p.nickname) && <span className="rank"> · 👑 Uygulama Kurucusu Overlord</span>}</b><span>Seviye {getLevelInfo(p.xp).level} · {getRankInfo(p.xp).name} · {p.xp} XP</span></div>)}</section>}
      {tab==="profile" && <section className="card"><h2><UserRound/> Oyuncu Profili</h2><div className="listrow"><span>Oyun içi ad</span><b>{profile?.nickname}{isFounderNickname(profile?.nickname) && <span className="rank"> · 👑 Uygulama Kurucusu Overlord</span>}</b></div><div className="listrow"><span>E-posta</span><b>{session.user.email}</b></div><div className="listrow"><span>Seviye</span><b>{levelInfo.level}</b></div><div className="listrow"><span>Rütbe</span><b>{rankInfo.name}{rankInfo.index === 6 && " · ✨ Bilge Rozeti"}</b></div><div className="listrow"><span>Sınıf</span><b>{profile?.hero_class || "Kahraman"}</b></div><p className="muted">Gerçek adın diğer oyunculara gösterilmez. Herkese açık alanda yalnızca oyun içi takma adın kullanılır.</p></section>}
      <footer>ZONAI RPG · Çevrimiçi sürüm · Görev sistemi</footer>
    </main>
  </div>;
}

function AuthScreen(props) {
  const {mode,setMode,email,setEmail,password,setPassword,nickname,setNickname,message,busy,authenticate}=props;
  return <div className="auth-wrap"><div className="auth-card">
    <div className="brand centered"><span className="rune">◈</span><div>ZONAI RPG<small>LGS ADVENTURE</small></div></div>
    <div className="eyebrow centered-text">KADİM ENERJİ AĞINA KATIL</div><h1>{mode==="signup"?"Hesap oluştur":"Tekrar hoş geldin"}</h1>
    <form onSubmit={authenticate}>
      {mode==="signup" && <label>Oyun içi takma ad<input required minLength="3" maxLength="20" value={nickname} onChange={e=>setNickname(e.target.value)} placeholder="Örn. HyruleHero"/></label>}
      <label><Mail size={16}/> E-posta<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="ornek@eposta.com" autoComplete="email"/></label>
      <label><Lock size={16}/> Şifre<input type="password" required minLength="8" value={password} onChange={e=>setPassword(e.target.value)} placeholder="En az 8 karakter" autoComplete={mode==="signup"?"new-password":"current-password"}/></label>
      <button className="primary fullbtn" disabled={busy}>{busy?"İşleniyor…":mode==="signup"?"Kayıt ol":"Giriş yap"}</button>
    </form>
    {message && <div className="notice">{message}</div>}
    <p className="switch">{mode==="signup"?"Zaten hesabın var mı?":"Hesabın yok mu?"} <button onClick={()=>{setMode(mode==="signup"?"login":"signup");}}> {mode==="signup"?"Giriş yap":"Kayıt ol"}</button></p>
    <p className="fineprint">Yalnızca oyun içi takma adın diğer oyunculara görünür. Şifreni kimseyle paylaşma.</p>
  </div></div>;
}

function SetupScreen() {
  return <div className="auth-wrap"><div className="auth-card"><div className="brand centered"><span className="rune">◈</span><div>ZONAI RPG<small>LGS ADVENTURE</small></div></div><h1>Kurulum gerekiyor</h1><p>Önce bir Supabase projesi oluşturup proje URL'sini ve public anon/publishable anahtarını <code>.env</code> dosyasına eklemelisin.</p><ol><li><a href="https://supabase.com/" target="_blank" rel="noreferrer">Supabase</a> üzerinde bir proje oluştur.</li><li><code>.env.example</code> dosyasını <code>.env</code> olarak kopyala.</li><li>Supabase URL ve public anahtarı ilgili alanlara ekle.</li><li><code>supabase/schema.sql</code> dosyasını Supabase SQL Editor'de çalıştır.</li></ol><div className="notice">Güvenlik: service_role / secret anahtarını asla tarayıcı koduna koyma veya kimseyle paylaşma. Bir ebeveynin/vasinle birlikte servis hesabı ve yayınlama ayarlarını yap.</div></div></div>;
}

createRoot(document.getElementById("root")).render(<App />);
