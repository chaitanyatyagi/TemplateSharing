import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Trash2, ShoppingCart, CheckCircle2, XCircle, ArrowLeft, Download, ShieldCheck, AlertCircle, ArrowRight, RefreshCw } from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { getProfile } from "../../api/auth";
import OrderService from "../../api/order";
import { computeOrderTotals } from "../../utils/pricing";

const emptyBilling = { userName: "", userEmail: "", userPhone: "", userCity: "", userState: "", userCountry: "India", userZip: "" };

const Cart = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { items, removeItem, clear } = useCart();
  const { subtotal, gst, platformFee, total, paidUnits } = computeOrderTotals(items);

  const [step, setStep] = useState("cart"); // cart | checkout | success | failed
  const [billing, setBilling] = useState(emptyBilling);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState(null);
  const [failInfo, setFailInfo] = useState({ message: "", reference: "" });
  const [paidSuccess, setPaidSuccess] = useState(false);
  const [redirectIn, setRedirectIn] = useState(5);

  // After a final outcome, count down and auto-redirect: success → profile
  // (to download purchases), failure → home (cart is kept so they can retry).
  useEffect(() => {
    if (step !== "success" && step !== "failed") return;
    setRedirectIn(5);
    const dest = step === "success" ? "/profile" : "/";
    const tick = setInterval(() => setRedirectIn((n) => Math.max(0, n - 1)), 1000);
    const to = setTimeout(() => navigate(dest), 5000);
    return () => { clearInterval(tick); clearTimeout(to); };
  }, [step, navigate]);

  useEffect(() => {
    if (!user) return;
    setBilling((p) => ({ ...p, userName: p.userName || user.displayName || "", userEmail: p.userEmail || user.email || "", userPhone: p.userPhone || user.phoneNumber || "" }));
    getProfile().then((res) => {
      if (res.status === "Success" && res.user) {
        const pr = res.user;
        setBilling((p) => ({ ...p, userCity: p.userCity || pr.city || "", userState: p.userState || pr.state || "", userZip: p.userZip || pr.pincode || "", userPhone: p.userPhone || pr.contact || "" }));
      }
    }).catch((e) => console.error(e));
  }, [user]);

  const changeBilling = (e) => setBilling((p) => ({ ...p, [e.target.name]: e.target.value }));

  // Shared price breakdown rows (GST + platform fee only shown on paid orders).
  const breakdown = (
    <div className="flex flex-col gap-2.5">
      <div className="flex justify-between text-sm text-muted2"><span>Subtotal</span><span className="font-mono text-ink">₹{subtotal.toFixed(2)}</span></div>
      {total > 0 && (
        <>
          <div className="flex justify-between text-sm text-muted2"><span>GST (18%)</span><span className="font-mono text-ink">₹{gst.toFixed(2)}</span></div>
          <div className="flex justify-between text-sm text-muted2">
            <span>Platform fee <span className="text-faint">(₹{3} × {paidUnits})</span></span>
            <span className="font-mono text-ink">₹{platformFee.toFixed(2)}</span>
          </div>
        </>
      )}
    </div>
  );

  const openRazorpay = (order, rzp) => {
    if (!window.Razorpay) { setError("Payment library failed to load. Please refresh and try again."); return; }
    const options = {
      key: rzp.keyId, amount: rzp.amount, currency: rzp.currency, name: "SmartTemp",
      description: `Order ${order.orderId}`, order_id: rzp.orderId,
      prefill: { name: billing.userName, email: billing.userEmail, contact: billing.userPhone },
      theme: { color: "#2344D0" },
      handler: async (rp) => {
        try {
          setPlacing(true); setError(null);
          const res = await OrderService.verifyPayment({ orderId: order._id, razorpay_order_id: rp.razorpay_order_id, razorpay_payment_id: rp.razorpay_payment_id, razorpay_signature: rp.razorpay_signature });
          if (res.status === "Success") { clear(); setPaidSuccess(true); setStep("success"); }
          else { setFailInfo({ message: res.message || "We couldn't verify your payment.", reference: order.orderId }); setStep("failed"); }
        } catch (err) {
          setFailInfo({ message: err.message || "We couldn't verify your payment.", reference: order.orderId }); setStep("failed");
        } finally { setPlacing(false); }
      },
      modal: { ondismiss: async () => { setPlacing(false); try { await OrderService.markPaymentFailed(order._id); } catch { /* ignore */ } setFailInfo({ message: "You closed the payment window before it completed.", reference: order.orderId }); setStep("failed"); } },
    };
    const obj = new window.Razorpay(options);
    obj.on("payment.failed", async (resp) => { setPlacing(false); try { await OrderService.markPaymentFailed(order._id); } catch { /* ignore */ } setFailInfo({ message: resp?.error?.description || "The payment could not be processed.", reference: order.orderId }); setStep("failed"); });
    obj.open();
  };

  const placeOrder = async (e) => {
    e.preventDefault();
    try {
      setPlacing(true); setError(null);
      const orderItems = items.map((i) => ({ templateId: i.templateId, quantity: i.quantity }));
      const res = await OrderService.createOrder(orderItems, billing);
      if (res.status !== "Success") { setError(res.message || "Failed to place order"); return; }
      if (!res.requiresPayment) { clear(); setPaidSuccess(false); setStep("success"); return; }
      openRazorpay(res.order, res.razorpay);
    } catch (err) { setError(err.message || "Failed to place order"); }
    finally { setPlacing(false); }
  };

  const input = "h-11 border-0 border-b border-ink bg-transparent text-[16px] outline-none focus:border-terracotta transition-colors placeholder-faint min-w-0";

  if (step === "success") {
    return (
      <div className="min-h-screen flex flex-col bg-cream text-ink">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center text-center px-5 gap-[18px] animate-rise">
          <div className="w-[84px] h-[84px] rounded-full bg-okBg border border-successGreen flex items-center justify-center"><CheckCircle2 size={40} className="text-successGreen" /></div>
          <h2 className="font-display text-[clamp(32px,4vw,46px)] leading-none m-0">{paidSuccess ? "Payment successful!" : "Order confirmed!"}</h2>
          <p className="max-w-[440px] text-bodytext m-0">Your order is confirmed. Your templates are on the way to your inbox and ready to download from your profile.</p>
          <div className="flex flex-wrap gap-3 justify-center mt-2">
            <button onClick={() => navigate("/profile")} className="h-[54px] px-6 rounded-full bg-ink text-cream font-semibold hover:bg-terracotta transition-colors">View my downloads</button>
            <button onClick={() => navigate("/templates")} className="h-[54px] px-6 rounded-full border border-ink font-semibold hover:bg-ink hover:text-cream transition-colors">Continue shopping</button>
          </div>
          <p className="font-mono text-[12px] text-muted2 mt-1.5">Taking you to your downloads in {redirectIn}s…</p>
        </div>
        <Footer />
      </div>
    );
  }

  if (step === "failed") {
    return (
      <div className="min-h-screen flex flex-col bg-cream text-ink">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center text-center px-5 gap-[18px] animate-rise">
          <div className="w-[84px] h-[84px] rounded-full bg-errBg border border-errBorder flex items-center justify-center"><XCircle size={40} className="text-err" /></div>
          <h2 className="font-display text-[clamp(32px,4vw,46px)] leading-none m-0">Payment didn't go through</h2>
          <p className="max-w-[460px] text-bodytext m-0">{failInfo.message} You haven't been charged, and your cart has been saved so you can try again.</p>
          {failInfo.reference && (
            <div className="font-mono text-[12px] text-muted2 bg-paper border border-line rounded-full px-4 py-1.5">Reference: {failInfo.reference}</div>
          )}
          <div className="flex flex-wrap gap-3 justify-center mt-2">
            <button onClick={() => { setError(null); setStep("checkout"); }} className="h-[54px] px-6 rounded-full bg-terracotta text-cream font-semibold flex items-center gap-2 hover:bg-ink transition-colors"><RefreshCw size={17} /> Try again</button>
            <button onClick={() => navigate("/")} className="h-[54px] px-6 rounded-full border border-ink font-semibold hover:bg-ink hover:text-cream transition-colors">Go to home</button>
          </div>
          <p className="font-mono text-[12px] text-muted2 mt-1.5">Taking you home in {redirectIn}s…</p>
        </div>
        <Footer />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="min-h-screen flex flex-col bg-cream text-ink">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center text-center px-5 gap-4 animate-rise">
          <ShoppingCart size={40} className="text-terracotta" />
          <h2 className="font-display text-[36px] leading-none m-0">Your cart is empty</h2>
          <p className="text-bodytext m-0">Add some templates to get started.</p>
          <button onClick={() => navigate("/templates")} className="mt-2 h-[54px] px-6 rounded-full bg-ink text-cream font-semibold hover:bg-terracotta transition-colors">Browse templates</button>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-cream text-ink">
      <Navbar />
      <div className="flex-1 max-w-[1320px] w-full mx-auto px-5 sm:px-8 lg:px-12 pt-8 pb-16 md:pb-28">
        <button onClick={() => navigate("/templates")} className="flex items-center gap-2 py-2 mb-7 text-sm font-medium text-muted2 hover:text-ink hover:gap-3.5 transition-all"><ArrowLeft size={16} /> Continue shopping</button>

        <div className="flex items-baseline gap-[18px] flex-wrap border-b border-ink pb-6 animate-rise">
          <h1 className="font-display text-[clamp(34px,5vw,52px)] leading-[.95] tracking-[-.02em] m-0">Shopping cart</h1>
          <span className="font-mono text-[13px] text-muted2">{items.length} {items.length === 1 ? "item" : "items"}</span>
        </div>

        <div className="flex flex-wrap gap-8 md:gap-16 items-start">
          {/* Items */}
          <div className="flex-[2_1_520px] min-w-0">
            {items.map((item) => (
              <div key={item.templateId} className="flex flex-wrap gap-5 py-7 border-b border-line">
                <div onClick={() => navigate(`/templates/${item.templateId}`)} className="w-[132px] aspect-[4/3] rounded-xl border border-line overflow-hidden cursor-pointer shrink-0 bg-[repeating-linear-gradient(135deg,#EEF1F7_0_7px,#E6EAF2_7px_14px)]">
                  {item.image && <img src={item.image} alt={item.title} className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.opacity = 0; }} />}
                </div>
                <div className="flex-1 basis-[240px] min-w-0 flex flex-col gap-3.5">
                  <div className="flex justify-between gap-3">
                    <div>
                      <div className="font-mono text-[11px] font-medium tracking-[.1em] uppercase text-terracotta">{item.category}</div>
                      <h3 onClick={() => navigate(`/templates/${item.templateId}`)} className="font-display text-[22px] leading-[1.1] mt-1 cursor-pointer hover:text-terracotta transition-colors m-0">{item.title}</h3>
                    </div>
                    <button onClick={() => removeItem(item.templateId)} aria-label="Remove" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[#F4DEDA] transition-colors shrink-0"><Trash2 size={18} className="text-muted2" /></button>
                  </div>
                  <div className="flex justify-end items-end">
                    <div className="font-display text-[30px] leading-none">{item.price > 0 ? `₹${item.price}` : "Free"}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Summary */}
          <aside className="flex-1 basis-[340px] min-w-0 lg:sticky lg:top-24 mt-7 bg-paper border border-ink rounded-2xl p-7 flex flex-col gap-[18px]">
            {step === "cart" ? (
              <>
                <h2 className="font-display text-[25px] m-0">Order summary</h2>
                {breakdown}
                <div className="flex justify-between items-baseline border-t border-ink pt-4"><span className="font-semibold">Total</span><span className="font-display text-[40px] leading-none">{total <= 0 ? "Free" : `₹${total.toFixed(2)}`}</span></div>
                <button onClick={() => setStep("checkout")} className="h-14 rounded-full bg-ink text-cream font-semibold flex items-center justify-center gap-2.5 hover:bg-terracotta hover:gap-4 active:scale-[.98] transition-all">Proceed to checkout <ArrowRight size={17} /></button>
                <div className="flex flex-col gap-2.5 border-t border-line pt-4 text-sm text-bodytext">
                  <span className="flex gap-2.5 items-center"><Download size={16} className="text-terracotta" /> Instant download after purchase</span>
                  <span className="flex gap-2.5 items-center"><ShieldCheck size={16} className="text-terracotta" /> Delivered to your email</span>
                </div>
              </>
            ) : (
              <>
                <h2 className="font-display text-[25px] m-0">Billing details</h2>
                {error && (
                  <div className="flex items-start gap-2.5 p-4 rounded-[14px] bg-errBg border border-errBorder animate-shake">
                    <AlertCircle size={18} className="shrink-0 mt-0.5 text-err" />
                    <div>
                      <p className="font-semibold text-errInk text-sm m-0">Payment didn't go through</p>
                      <p className="text-errText text-sm mt-0.5 m-0">{error}</p>
                      <p className="text-errText/80 text-[13px] mt-1.5 m-0">You haven't been charged and your cart is saved.</p>
                    </div>
                  </div>
                )}
                <form onSubmit={placeOrder} className="flex flex-col gap-5 animate-fadeIn">
                  <input type="text" name="userName" placeholder="Full name" value={billing.userName} onChange={changeBilling} className={input} required />
                  <input type="email" name="userEmail" placeholder="Email" value={billing.userEmail} onChange={changeBilling} className={input} required />
                  <input type="tel" name="userPhone" placeholder="Phone number" value={billing.userPhone} onChange={changeBilling} className={input} required />
                  <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-5">
                    <input type="text" name="userCity" placeholder="City" value={billing.userCity} onChange={changeBilling} className={input} required />
                    <input type="text" name="userState" placeholder="State" value={billing.userState} onChange={changeBilling} className={input} required />
                    <input type="text" name="userCountry" placeholder="Country" value={billing.userCountry} onChange={changeBilling} className={input} required />
                    <input type="text" name="userZip" placeholder="ZIP / Postal code" value={billing.userZip} onChange={changeBilling} className={input} required />
                  </div>
                  <div className="pt-1">{breakdown}</div>
                  <div className="flex justify-between items-baseline border-t border-ink pt-4"><span className="font-semibold">Total</span><span className="font-display text-[40px] leading-none">{total <= 0 ? "Free" : `₹${total.toFixed(2)}`}</span></div>
                  <button type="submit" disabled={placing} className="h-14 rounded-full bg-terracotta text-paper font-semibold hover:bg-ink active:scale-[.98] transition-all disabled:opacity-60">
                    {placing ? "Processing…" : total <= 0 ? "Get it free" : `Pay ₹${total.toFixed(2)}`}
                  </button>
                  <button type="button" onClick={() => setStep("cart")} disabled={placing} className="h-[52px] rounded-full border border-line text-muted2 font-semibold hover:border-ink hover:text-ink transition-colors">Back to cart</button>
                </form>
              </>
            )}
          </aside>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Cart;
