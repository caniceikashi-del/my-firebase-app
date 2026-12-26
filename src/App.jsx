import { useState, useEffect } from "react";

const CATEGORIES = [
  "Missing Person",
  "Pets",
  "Documents & IDs",
  "Electronics",
  "Wallets & Bags",
  "Jewelry & Keys",
  "Other",
];

const INITIAL_ITEMS = [
  {
    id: 1,
    type: "Lost",
    category: "Documents & IDs",
    title: "International Passport (Blue Cover)",
    description: "Misplaced near Wuse Zone 4 plaza around 2 PM. Contains travel visas.",
    location: "Abuja, Nigeria",
    reward: "₦25,000",
    contact: "WhatsApp: +234 800 000 0001",
    time: "Just now",
  },
  {
    id: 2,
    type: "Found",
    category: "Pets",
    title: "Brown & White Terrier Dog with Red Collar",
    description: "Found wandering safely near Victoria Island park. Very friendly.",
    location: "Lagos, Nigeria",
    reward: "",
    contact: "Call: +234 800 000 0002",
    time: "1 hr ago",
  },
  {
    id: 3,
    type: "Lost",
    category: "Electronics",
    title: "Silver MacBook Pro 14-inch in Black Sleeve",
    description: "Left in a ride-share vehicle heading toward Heathrow Terminal 5.",
    location: "London, UK",
    reward: "$150",
    contact: "Email: finder-help@example.com",
    time: "3 hrs ago",
  },
];

export default function App() {
  const [items, setItems] = useState(INITIAL_ITEMS);
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState({
    type: "Lost",
    category: "Documents & IDs",
    title: "",
    description: "",
    location: "",
    reward: "",
    contact: "",
  });

  // Auto-detect visitor's approximate city/country on load
  useEffect(() => {
    fetch("https://ipapi.co")
      .then((res) => res.json())
      .then((data) => {
        if (data?.city && data?.country_name) {
          const detected = `${data.city}, ${data.country_name}`;
          setLocationFilter(detected);
          setForm((prev) => ({ ...prev, location: detected }));
        }
      })
      .catch(() => {});
  }, []);

  const filteredItems = items.filter((item) => {
    const matchesStatus = statusFilter === "All" || item.type === statusFilter;
    const matchesCat = categoryFilter === "All" || item.category === categoryFilter;
    const matchesLoc =
      !locationFilter.trim() ||
      item.location.toLowerCase().includes(locationFilter.toLowerCase());
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);
    return matchesStatus && matchesCat && matchesLoc && matchesSearch;
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const newItem = {
      ...form,
      id: Date.now(),
      reward: form.type === "Lost" ? form.reward.trim() : "",
      time: "Just now",
    };
    setItems([newItem, ...items]);
    setShowModal(false);
    setForm({ ...form, title: "", description: "", reward: "", contact: "" });
  };

  return (
    <>
      <nav className="navbar">
        <div className="nav-inner">
          <div className="brand">
            LostnFound <span>Global Community</span>
          </div>
          <button className="btn-primary" onClick={() => setShowModal(true)}>
            + Report Lost / Found
          </button>
        </div>
      </nav>

      <main className="container">
        <section className="hero">
          <h1>Reuniting people, pets, and valuables—wherever you are.</h1>
          <p>
            Showing recent alerts near your location. Clear the location box to browse worldwide.
          </p>
          <div className="controls">
            <input
              type="text"
              placeholder="Search items, pets, names, or descriptions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <input
              type="text"
              placeholder="City or Country (e.g. Abuja, Nigeria)"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
            />
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="All">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </section>

        <div className="tabs">
          {["All", "Lost", "Found"].map((tab) => (
            <button
              key={tab}
              className={`tab ${statusFilter === tab ? "active" : ""}`}
              onClick={() => setStatusFilter(tab)}
            >
              {tab === "All" ? "All Alerts" : `${tab} Only`}
            </button>
          ))}
        </div>

        <section className="grid">
          {filteredItems.map((item) => {
            const isPriority = item.category === "Missing Person" || item.category === "Pets";
            return (
              <article key={item.id} className={`card ${isPriority ? "urgent" : ""}`}>
                <div>
                  <div className="badges">
                    <span className={`badge ${item.type.toLowerCase()}`}>{item.type}</span>
                    <span className="badge cat">{item.category}</span>
                    {item.reward && <span className="badge reward">Reward: {item.reward}</span>}
                  </div>
                  <h3>{item.title}</h3>
                  <p style={{ marginTop: "0.4rem" }}>{item.description}</p>
                </div>
                <div className="meta">
                  <span>📍 {item.location}</span>
                  <span>{item.contact}</span>
                </div>
              </article>
            );
          })}
        </section>

        {filteredItems.length === 0 && (
          <p style={{ textAlign: "center", color: "var(--muted)", marginTop: "2rem" }}>
            No matching alerts in this location yet. Try clearing the location filter to view global alerts.
          </p>
        )}
      </main>

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: "1rem" }}>Report a Lost or Found Alert</h2>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Alert Type</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                >
                  <option value="Lost">I Lost Something / Someone</option>
                  <option value="Found">I Found Something / Someone</option>
                </select>
              </div>

              <div className="form-group">
                <label>Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Title</label>
                <input
                  required
                  placeholder="e.g., Golden Retriever or Black Leather Wallet"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Description & Key Details</label>
                <textarea
                  required
                  rows="3"
                  placeholder="Where and when was it last seen or found?"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>City & Country</label>
                <input
                  required
                  placeholder="e.g., Abuja, Nigeria"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                />
              </div>

              {form.type === "Lost" && (
                <div className="form-group">
                  <label>Optional Finder's Reward (Leave blank if none)</label>
                  <input
                    placeholder="e.g., ₦10,000 or $50"
                    value={form.reward}
                    onChange={(e) => setForm({ ...form, reward: e.target.value })}
                  />
                </div>
              )}

              <div className="form-group">
                <label>How to Reach You (Phone, WhatsApp, or Email)</label>
                <input
                  required
                  placeholder="e.g., WhatsApp: +234..."
                  value={form.contact}
                  onChange={(e) => setForm({ ...form, contact: e.target.value })}
                />
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Publish Alert
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
