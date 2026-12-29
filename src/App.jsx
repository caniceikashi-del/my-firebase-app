import { useState, useEffect } from "react";
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  increment,
} from "firebase/firestore";
import { signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import { db, auth, googleProvider } from "./firebase";

const CATEGORIES = [
  "Missing Person",
  "Pets",
  "Documents & IDs",
  "Electronics",
  "Wallets & Bags",
  "Jewelry & Keys",
  "Other",
];

const REWARD_MILESTONE = 5;
const ADMIN_WHATSAPP = "2348081930305";
const PAGE_SIZE = 12;

const CURRENCY_SYMBOLS = {
  NGN: "₦",
  USD: "$",
  GBP: "£",
  EUR: "€",
  GHS: "₵",
  KES: "KSh ",
  ZAR: "R",
  CAD: "CA$",
  INR: "₹",
};

// Universal global phone key: strips formatting and matches last 9 subscriber digits across any country
const normalizePhone = (phone) => {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 9 ? digits.slice(-9) : digits;
};

const maskPhone = (phone) => {
  const clean = phone.trim();
  if (clean.length < 7) return "***";
  return `${clean.slice(0, 5)}***${clean.slice(-3)}`;
};

const generatePin = () => Math.floor(1000 + Math.random() * 9000).toString();

const compressImage = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxWidth = 600;
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.65));
      };
      img.onerror = reject;
    };
    reader.onerror = reject;
  });
const PAYSTACK_LINK = "https://selar.com/showlove/lost-n-found1";
const GLOBAL_COFFEE_LINK = "https://selar.com/showlove/lost-n-found1";

export default function App() {
  const [user, setUser] = useState(null);
  const [items, setItems] = useState([]);
  const [heroes, setHeroes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [currencySymbol, setCurrencySymbol] = useState("₦");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [showModal, setShowModal] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [showSupport, setShowSupport] = useState(false);
  const [revealedIds, setRevealedIds] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [photoPreview, setPhotoPreview] = useState("");

  const [form, setForm] = useState({
    type: "Lost",
    category: "Documents & IDs",
    title: "",
    description: "",
    location: "",
    reward: "",
    isUrgent: false,
    posterName: "",
    contact: "",
  });

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => setUser(currentUser));
    return () => unsub();
  }, []);

  useEffect(() => {
    fetch("https://ipapi.co")
      .then((res) => res.json())
      .then((data) => {
        if (data?.city && data?.country_name) {
          const detected = `${data.city}, ${data.country_name}`;
          setLocationFilter(detected);
          setForm((prev) => ({ ...prev, location: detected }));
        }
        if (data?.currency) {
          setCurrencySymbol(CURRENCY_SYMBOLS[data.currency] || `${data.currency} `);
        }
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    const q = query(collection(db, "alerts"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setItems(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const q = query(collection(db, "returnees"), orderBy("returnsCount", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setHeroes(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      alert("Sign-in popup closed or blocked. You can still post without signing in!");
    }
  };

  const handleLogout = () => signOut(auth);

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file);
      setPhotoPreview(compressed);
    } catch {
      alert("Could not process that image. Please try another photo.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    const managePin = generatePin();
    try {
      await addDoc(collection(db, "alerts"), {
        ...form,
        reward: form.type === "Lost" ? form.reward.trim() : "",
        isUrgent: form.type === "Lost" ? !!form.isUrgent : false,
        photoUrl: photoPreview || "",
        status: "open",
        managePin,
        flags: 0,
        authorId: user ? user.uid : "guest",
        createdAt: serverTimestamp(),
      });
      setShowModal(false);
      setPhotoPreview("");
      setForm({
        ...form,
        title: "",
        description: "",
        reward: "",
        isUrgent: false,
        posterName: "",
        contact: "",
      });
      alert(
        `Alert Published!\n\nYour 4-Digit Management PIN is: ${managePin}\n\nPlease note or screenshot this PIN—you will need it to mark your item as Returned later.`
      );
    } catch (err) {
      alert("Could not publish alert. If you attached a photo, try a smaller image.");
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };
  const handleMarkReturned = async (item) => {
    if (item.managePin) {
      const enteredPin = window.prompt("Enter your 4-Digit Management PIN to mark this alert as Returned:");
      if (enteredPin === null) return;
      if (enteredPin.trim() !== item.managePin) {
        alert("Incorrect PIN. Only the person who posted this alert can mark it as Returned.");
        return;
      }
    }

    const returneePhone = window.prompt(
      `Wonderful news! Enter the Returnee's Phone / WhatsApp number to credit +1 Verified Return toward their ${REWARD_MILESTONE}-Return Community Hero milestone (or leave blank):`
    );
    if (returneePhone === null) return;

    try {
      await updateDoc(doc(db, "alerts", item.id), {
        status: "returned",
        returnedAt: serverTimestamp(),
      });

      const phoneKey = normalizePhone(returneePhone);
      const posterKey = normalizePhone(item.contact || "");

      if (phoneKey.length >= 6 && phoneKey === posterKey) {
        alert("Alert marked as Returned! (Self-returns do not count toward the Community Heroes board.)");
        return;
      }

      if (phoneKey.length >= 6) {
        const returneeName =
          window.prompt("What is the Returnee's Name (to celebrate them on our Community Heroes board)?") ||
          "Community Hero";
        const heroRef = doc(db, "returnees", phoneKey);
        const snap = await getDoc(heroRef);

        if (snap.exists()) {
          await updateDoc(heroRef, {
            name: returneeName.trim() || snap.data().name,
            location: item.location,
            returnsCount: increment(1),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(heroRef, {
            name: returneeName.trim(),
            phoneDisplay: maskPhone(returneePhone.trim()),
            location: item.location,
            returnsCount: 1,
            updatedAt: serverTimestamp(),
          });
        }
        alert(
          `Celebrated! ${returneeName.trim()} now has +1 Verified Return in ${item.location}.\n\nReaching ${REWARD_MILESTONE} verified returns unlocks a LostnFound Community Hero Appreciation Gift!`
        );
      } else {
        alert("Alert marked as Returned! Thank you for updating the community.");
      }
    } catch (err) {
      console.error(err);
      alert("Could not update status. Please try again.");
    }
  };

  const handleFlag = async (item) => {
    const ok = window.confirm("Report this post as spam, scam, or unsafe?");
    if (!ok) return;
    try {
      await updateDoc(doc(db, "alerts", item.id), { flags: increment(1) });
      alert("Thank you. This post has been flagged for review.");
    } catch (err) {
      console.error(err);
    }
  };

  const handleContact = (item) => {
    const ok = window.confirm(
      `Safety Reminder: Meet in a public, well-lit place and never pay upfront fees.\n\nClick OK to reveal ${item.posterName || "the poster"}'s contact details.`
    );
    if (!ok) return;
    setRevealedIds((prev) => ({ ...prev, [item.id]: true }));
  };
  const handleShare = (item) => {
    const shareText = `${item.type.toUpperCase()} (${item.category}): ${item.title} in ${item.location}. ${item.description} — View on LostnFound: ${window.location.href}`;
    if (navigator.share) {
      navigator.share({ title: item.title, text: shareText, url: window.location.href }).catch(() => {});
    } else {
      window.open(`https://wa.me{encodeURIComponent(shareText)}`, "_blank");
    }
  };

  const handleClaimGift = (hero) => {
    const msg = `Hello LostnFound Global! My name is ${hero.name} (${hero.phoneDisplay}) in ${hero.location}. I have reached ${hero.returnsCount} verified returns on LostnFound and would love to claim my Community Hero Appreciation Gift for verification.`;
    window.open(`https://wa.me{ADMIN_WHATSAPP}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const filteredItems = items.filter((item) => {
    if ((item.flags || 0) >= 3) return false;
    const matchesStatus = statusFilter === "All" || item.type === statusFilter;
    const matchesCat = categoryFilter === "All" || item.category === categoryFilter;
    const matchesLoc =
      !locationFilter.trim() ||
      item.location?.toLowerCase().includes(locationFilter.toLowerCase());
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      item.title?.toLowerCase().includes(q) ||
      item.description?.toLowerCase().includes(q) ||
      item.category?.toLowerCase().includes(q);
    return matchesStatus && matchesCat && matchesLoc && matchesSearch;
  });

  const sortedItems = [...filteredItems].sort((a, b) => {
    const aUrgent = a.isUrgent && a.status !== "returned" ? 1 : 0;
    const bUrgent = b.isUrgent && b.status !== "returned" ? 1 : 0;
    return bUrgent - aUrgent;
  });

  const displayedItems = sortedItems.slice(0, visibleCount);

  const localHeroes = heroes
    .filter(
      (h) =>
        !locationFilter.trim() ||
        h.location?.toLowerCase().includes(locationFilter.toLowerCase())
    )
    .slice(0, 3);

  return (
    <>
      <nav className="navbar">
        <div className="nav-inner">
          <div className="brand">
            <img
              src="/logo.png"
              alt="LostnFound Logo"
              style={{ width: "32px", height: "32px", borderRadius: "50%", objectFit: "cover" }}
            />
            LostnFound <span>Global Community</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", flexWrap: "wrap" }}>
            <div id="google_translate_element" />
            <button
              type="button"
              onClick={() => setShowSupport(true)}
              style={{
                background: "#fffbeb",
                color: "#92400e",
                border: "1px solid #fcd34d",
                padding: "0.55rem 0.9rem",
                borderRadius: "10px",
                fontWeight: 700,
                cursor: "pointer",
                fontSize: "0.88rem",
              }}
            >
              ☕ Buy Community a Drink
            </button>
            {user ? (
              <button className="btn-ghost" onClick={handleLogout}>
                Sign Out ({user.displayName?.split(" ")[0]})
              </button>
            ) : (
              <button className="btn-ghost" onClick={handleLogin}>
                Optional Sign-In
              </button>
            )}
            <button className="btn-primary" onClick={() => setShowModal(true)}>
              + Report Lost / Found
            </button>
          </div>
        </div>
      </nav>
      <main className="container">
        <section className="hero">
          <h1>Reuniting people, pets, and valuables—wherever you are.</h1>
          <p>
            No email or signup needed. Showing recent alerts near your location—clear the location box to browse worldwide.
          </p>
          <div className="controls">
            <input
              type="text"
              placeholder="Search items, pets, names, or descriptions..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setVisibleCount(PAGE_SIZE); }}
            />
            <input
              type="text"
              placeholder="City or Country (e.g. Abuja, Nigeria)"
              value={locationFilter}
              onChange={(e) => { setLocationFilter(e.target.value); setVisibleCount(PAGE_SIZE); }}
            />
            <select
              value={categoryFilter}
              onChange={(e) => { setCategoryFilter(e.target.value); setVisibleCount(PAGE_SIZE); }}
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </section>

        {localHeroes.length > 0 && (
          <section style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: "14px", padding: "1rem 1.25rem", marginBottom: "1.25rem" }}>
            <div style={{ fontWeight: 700, color: "#92400e", marginBottom: "0.6rem", fontSize: "0.95rem" }}>
              🏆 Top Celebrated Finders {locationFilter.trim() ? `in ${locationFilter}` : "Worldwide"} ·{" "}
              <span style={{ fontWeight: 500, fontSize: "0.82rem" }}>
                ({REWARD_MILESTONE}+ Verified Returns = Community Hero Appreciation Gift)
              </span>
            </div>
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
              {localHeroes.map((hero) => (
                <div key={hero.id} style={{ background: "#fff", border: "1px solid #fcd34d", borderRadius: "10px", padding: "0.55rem 0.85rem", fontSize: "0.85rem" }}>
                  <strong>{hero.name}</strong> ({hero.phoneDisplay}) ·{" "}
                  <span style={{ color: "#059669", fontWeight: 700 }}>
                    {hero.returnsCount}/{REWARD_MILESTONE} {hero.returnsCount === 1 ? "Return" : "Returns"}
                  </span>
                  {hero.returnsCount >= REWARD_MILESTONE && (
                    <button
                      type="button"
                      onClick={() => handleClaimGift(hero)}
                      style={{
                        marginLeft: "0.5rem",
                        background: "#fef3c7",
                        color: "#92400e",
                        border: "1px solid #f59e0b",
                        padding: "0.15rem 0.55rem",
                        borderRadius: "999px",
                        fontSize: "0.75rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      🎁 Claim Gift ↗
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="tabs">
          {["All", "Lost", "Found"].map((tab) => (
            <button key={tab} className={`tab ${statusFilter === tab ? "active" : ""}`} onClick={() => { setStatusFilter(tab); setVisibleCount(PAGE_SIZE); }}>
              {tab === "All" ? "All Alerts" : `${tab} Only`}
            </button>
          ))}
        </div>

        {loading ? (
          <p style={{ textAlign: "center", color: "var(--muted)", marginTop: "2rem" }}>Loading live alerts...</p>
        ) : (
          <>
            <section className="grid">
              {displayedItems.map((item) => {
                const isPriority = item.isUrgent || item.category === "Missing Person" || item.category === "Pets";
                const isReturned = item.status === "returned";
                const isRevealed = !!revealedIds[item.id];
                return (
                  <article key={item.id} className={`card ${isPriority ? "urgent" : ""}`} style={{ opacity: isReturned ? 0.72 : 1 }}>
                    <div>
                      {item.photoUrl && (
                        <img
                          src={item.photoUrl}
                          alt={item.title}
                          style={{ width: "100%", height: "170px", objectFit: "cover", borderRadius: "10px", marginBottom: "0.75rem" }}
                        />
                      )}
                      <div className="badges">
                        <span className={`badge ${item.type.toLowerCase()}`}>{item.type}</span>
                        <span className="badge cat">{item.category}</span>
                        {!isReturned && item.isUrgent && (
                          <span className="badge" style={{ background: "#fef3c7", color: "#92400e" }}>⚡ Urgent Spotlight</span>
                        )}
                        {isReturned && <span className="badge" style={{ background: "#dbeafe", color: "#1e40af" }}>✓ Returned</span>}
                        {!isReturned && item.reward && <span className="badge reward">Token: {item.reward}</span>}
                      </div>
                      <h3>{item.title}</h3>
                      <p style={{ marginTop: "0.4rem" }}>{item.description}</p>
                    </div>
                    <div className="meta">
                      <span>📍 {item.location}</span>
                      {!isReturned && (
                        <span>
                          {item.posterName ? `${item.posterName} · ` : ""}
                          {isRevealed ? (
                            <strong>{item.contact}</strong>
                          ) : (
                            <>
                              {maskPhone(item.contact || "")}{" "}
                              <button
                                type="button"
                                onClick={() => handleContact(item)}
                                style={{ background: "none", border: "none", color: "var(--primary)", fontWeight: 700, cursor: "pointer", padding: 0, textDecoration: "underline" }}
                              >
                                Reveal Contact
                              </button>
                            </>
                          )}
                        </span>
                      )}
                      <div style={{ display: "flex", gap: "0.75rem" }}>
                        {!isReturned && (
                          <button type="button" onClick={() => handleMarkReturned(item)} style={{ background: "none", border: "none", color: "#059669", fontWeight: 700, cursor: "pointer", padding: 0 }}>
                            ✓ Mark Returned
                          </button>
                        )}
                        {isReturned && (
                          <button type="button" onClick={() => setShowSupport(true)} style={{ background: "none", border: "none", color: "#b45309", fontWeight: 700, cursor: "pointer", padding: 0 }}>
                            ☕ Say Thanks
                          </button>
                        )}
                        <button type="button" onClick={() => handleShare(item)} style={{ background: "none", border: "none", color: "var(--primary)", fontWeight: 700, cursor: "pointer", padding: 0 }}>
                          Share ↗
                        </button>
                        <button type="button" onClick={() => handleFlag(item)} style={{ background: "none", border: "none", color: "#94a3b8", fontSize: "0.78rem", cursor: "pointer", padding: 0 }}>
                          Flag
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
            {sortedItems.length > visibleCount && (
              <div style={{ textAlign: "center", marginTop: "1.5rem" }}>
                <button className="btn-ghost" onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}>
                  Load More Alerts ({sortedItems.length - visibleCount} more)
                </button>
              </div>
            )}
          </>
        )}

        {!loading && sortedItems.length === 0 && (
          <p style={{ textAlign: "center", color: "var(--muted)", marginTop: "2rem" }}>
            No matching alerts here yet. Be the first to post one or clear the location filter to view global alerts!
          </p>
        )}

        <footer style={{ marginTop: "3rem", paddingTop: "1.25rem", borderTop: "1px solid var(--border)", fontSize: "0.82rem", color: "var(--muted)", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem" }}>
          <span>🛡️ Safety Tip: Always meet in a public, well-lit place. Never pay upfront fees to claim an item.</span>
          <div style={{ display: "flex", gap: "1rem" }}>
            <button type="button" onClick={() => setShowSupport(true)} style={{ background: "none", border: "none", color: "#b45309", fontWeight: 600, cursor: "pointer", padding: 0 }}>
              Support & Urgent Spotlight
            </button>
            <button type="button" onClick={() => setShowTerms(true)} style={{ background: "none", border: "none", color: "var(--primary)", fontWeight: 600, cursor: "pointer", padding: 0 }}>
              Terms, Privacy & Disclaimer
            </button>
          </div>
        </footer>
      </main>

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: "1rem" }}>Report a Lost or Found Alert</h2>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Alert Type</label>
                <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                  <option value="Lost">I Lost Something / Someone</option>
                  <option value="Found">I Found Something / Someone</option>
                </select>
              </div>
              <div className="form-group">
                <label>Category</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Title</label>
                <input required placeholder="e.g., Golden Retriever or Black Leather Wallet" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Description & Key Details (Do not post private ID/card numbers)</label>
                <textarea required rows="3" placeholder="Where and when was it last seen or found?" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Optional Photo (Auto-compressed for fast upload)</label>
                <input type="file" accept="image/*" onChange={handlePhotoChange} />
                {photoPreview && (
                  <img src={photoPreview} alt="Preview" style={{ width: "100%", maxHeight: "140px", objectFit: "cover", borderRadius: "8px", marginTop: "0.5rem" }} />
                )}
              </div>
              <div className="form-group">
                <label>City & Country</label>
                <input required placeholder="e.g., Abuja, Nigeria" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              </div>
              {form.type === "Lost" && (
                <>
                  <div className="form-group">
                    <label>Optional Token of Appreciation ({currencySymbol} local currency)</label>
                    <input placeholder={`e.g., Bottle of Coke / ${currencySymbol}2,000`} value={form.reward} onChange={(e) => setForm({ ...form, reward: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <input
                      type="checkbox"
                      id="urgentCheck"
                      style={{ width: "auto" }}
                      checked={!!form.isUrgent}
                      onChange={(e) => setForm({ ...form, isUrgent: e.target.checked })}
                    />
                    <label htmlFor="urgentCheck" style={{ margin: 0 }}>
                      ⚡ Pin as Urgent Spotlight (pins alert to the top of your city feed)
                    </label>
                  </div>
                </>
              )}
              <div className="form-group">
                <label>Your Name</label>
                <input required placeholder="e.g., Canice" value={form.posterName} onChange={(e) => setForm({ ...form, posterName: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Phone / WhatsApp Number (Masked publicly until a user clicks Reveal)</label>
                <input required placeholder="e.g., +234 800 000 0000" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={submitting}>{submitting ? "Publishing..." : "Publish Alert"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSupport && (
        <div className="modal-backdrop" onClick={() => setShowSupport(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: "0.65rem" }}>☕ Buy the Community a Drink</h2>
            <p style={{ fontSize: "0.9rem", color: "var(--muted)", marginBottom: "0.9rem" }}>
              Posting and searching on LostnFound is <strong>100% free</strong>. If this community helped you recover something—or you want to sponsor appreciation gifts for verified <strong>Community Heroes</strong> (5+ returns)—chip in the equivalent of a bottle of Coke or cup of coffee!
            </p>
            <div style={{ display: "grid", gap: "0.65rem", marginBottom: "1rem" }}>
              <a href={PAYSTACK_LINK} target="_blank" rel="noreferrer" className="btn-primary" style={{ textAlign: "center", textDecoration: "none", display: "block" }}>
                🇳🇬 Support in Naira / Africa (Selar)
              </a>
              <a href={GLOBAL_COFFEE_LINK} target="_blank" rel="noreferrer" style={{ textAlign: "center", textDecoration: "none", display: "block", background: "#fffbeb", color: "#92400e", border: "1px solid #fcd34d", padding: "0.65rem 1rem", borderRadius: "10px", fontWeight: 700 }}>
                🌍 Support Globally in USD / GBP / EUR
              </a>
            </div>
            <button className="btn-ghost" onClick={() => setShowSupport(false)}>Close</button>
          </div>
        </div>
      )}

      {showTerms && (
        <div className="modal-backdrop" onClick={() => setShowTerms(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: "0.75rem" }}>Terms of Use & Safety Disclaimer</h2>
            <p style={{ fontSize: "0.9rem", color: "var(--muted)", marginBottom: "0.75rem" }}>
              LostnFound is an open community bulletin board connecting finders and owners. We do not take custody of items, verify ownership, or guarantee the accuracy of user posts.
            </p>
            <p style={{ fontSize: "0.9rem", color: "var(--muted)", marginBottom: "0.75rem" }}>
              Any token of appreciation (such as a drink, coffee, or cash) offered by a poster is strictly a private arrangement between parties. Community Hero recognition and 5-return appreciation gifts are awarded solely at LostnFound's discretion, subject to verification and available community support.
            </p>
            <p style={{ fontSize: "0.9rem", color: "var(--muted)", marginBottom: "1rem" }}>
              Always conduct handoffs in safe, public locations. For Missing Person alerts, always notify local law enforcement immediately.
            </p>
            <button className="btn-primary" onClick={() => setShowTerms(false)}>I Understand</button>
          </div>
        </div>
      )}
    </>
  );
}
