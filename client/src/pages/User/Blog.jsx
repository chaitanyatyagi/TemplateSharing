import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Card from "../../components/blogCard";
import ErrorState from "../../components/ErrorState";
import BlogService from "../../api/blog";
import { getServerAssetUrl } from "../../utils/assetUrl";
import { htmlToText } from "../../utils/htmlText";

// Sort newest-first by creation time (falls back to _id order).
const byNewest = (a, b) =>
  new Date(b.createdAt || 0) - new Date(a.createdAt || 0);

const Blog = () => {
  const navigate = useNavigate();
  const [category, setCategory] = useState("all");
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchBlogs = useCallback(async () => {
    try {
      setLoading(true); setError(null);
      // Fetch a large page so the derived category filters cover the whole catalog.
      const res = await BlogService.getAllBlogs(1, 200);
      if (res.status === "Success") setBlogs((res.blogs || []).slice().sort(byNewest));
      else setError(res.message || "Failed to fetch blogs");
    } catch (err) { setError(err.message || "Failed to fetch blogs"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchBlogs(); }, [fetchBlogs]);

  // Filters are derived from categories that actually exist — any category an
  // admin publishes under shows up automatically (no hardcoded list).
  const categories = useMemo(() => {
    const seen = new Map();
    for (const b of blogs) {
      const raw = (b.type || "").trim();
      if (!raw) continue;
      const key = raw.toLowerCase();
      if (!seen.has(key)) seen.set(key, raw);
    }
    return Array.from(seen.entries())
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([value, label]) => ({ value, label }));
  }, [blogs]);

  const visible = useMemo(() => {
    if (category === "all") return blogs;
    return blogs.filter((b) => (b.type || "").trim().toLowerCase() === category);
  }, [blogs, category]);

  return (
    <div className="min-h-screen flex flex-col bg-cream text-ink">
      <Navbar />
      <section className="flex-1 max-w-[1320px] w-full mx-auto px-5 sm:px-8 lg:px-12 pt-10 md:pt-20 pb-16 md:pb-28">
        <div className="flex flex-wrap gap-x-16 gap-y-6 items-end justify-between animate-rise">
          <div className="flex-1 basis-[520px]">
            <div className="flex items-center gap-3 font-mono text-[12px] font-medium tracking-[.08em] text-muted2 mb-[18px]">
              <span className="w-9 h-px bg-ink" />INSIGHTS &amp; GUIDES
            </div>
            <h1 className="font-display text-[clamp(36px,5.5vw,60px)] leading-[.95] tracking-[-.02em] m-0">
              Accelerate your <em className="not-italic text-terracotta">growth</em>
            </h1>
          </div>
          <p className="basis-[360px] flex-[0_1_360px] text-[17px] text-bodytext m-0">
            The latest AI updates and skill shifts, broken down into strategies you can actually use.
          </p>
        </div>

        <div className="my-10 md:my-12 border-t border-ink border-b border-b-line py-[18px] flex flex-wrap gap-x-8 gap-y-4 items-center justify-between">
          <div className="flex items-baseline gap-3.5">
            <h2 className="font-display text-[22px] m-0">Latest Blogs</h2>
            {!loading && !error && <span className="font-mono text-[12px] text-muted2">{String(visible.length).padStart(2, "0")} articles</span>}
          </div>
          {!loading && !error && categories.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {[{ value: "all", label: "All" }, ...categories].map((o) => {
                const active = category === o.value;
                return (
                  <button key={o.value} onClick={() => setCategory(o.value)}
                    className={`h-10 px-4 rounded-xl border text-sm font-medium capitalize transition-all ${active ? "bg-ink text-cream border-ink" : "bg-transparent text-ink border-line hover:border-ink"}`}>
                    {o.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {error ? (
          <ErrorState
            title="We couldn't load articles"
            message="The server didn't respond. Check your connection and try again."
            onRetry={fetchBlogs}
            secondaryLabel="Back to home"
            onSecondary={() => navigate("/")}
          />
        ) : !loading && visible.length === 0 ? (
          <ErrorState
            variant="empty"
            title="No articles in this category yet"
            message="Try a different category or check back soon."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-7 gap-y-14">
            {loading
              ? Array.from({ length: 8 }).map((_, i) => <div key={i} className="aspect-[16/9] rounded-2xl border border-line bg-creamAlt animate-pulse" />)
              : visible.map((b) => (
                  <Card key={b._id} id={b._id} title={b.name} description={htmlToText(b.content).slice(0, 110) + "…"}
                    category={b.type} likesCount={b.likesCount || 0} isLiked={b.likedByMe || false}
                    imageUrl={getServerAssetUrl(b.imageUrl || b.imageUrls?.thumbnail)} useOptimizedLoading />
                ))}
          </div>
        )}
      </section>
      <Footer />
    </div>
  );
};

export default Blog;
