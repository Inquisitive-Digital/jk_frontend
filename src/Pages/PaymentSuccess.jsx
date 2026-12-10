import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { CheckCircle, AlertCircle, Loader2, Home, RefreshCw } from "lucide-react";
import { paymentAPI, bookingAPI } from "../Utils/api";
import Analytics from "../Utils/analytics";

// sessionStorage stash written in Booking.jsx before confirmPayment.
// Survives the Stripe → Revolut → back redirect (same tab), gone when tab closes.
const STASH_KEY = "jk_pending_payment";

// localStorage dedup flag — prevents the purchase event firing twice for
// the same PaymentIntent (page refresh after redirect, etc.)
const firedKey = (paymentIntentId) => `jk_purchase_fired_${paymentIntentId}`;

const readStash = () => {
  try {
    return JSON.parse(sessionStorage.getItem(STASH_KEY) || "null");
  } catch {
    return null;
  }
};

// Analytics initializes ~3s after page load (GTM is deferred for LCP).
// The purchase event is dropped if fired before init, so wait for it.
const waitForAnalytics = (timeoutMs = 15000) =>
  new Promise((resolve) => {
    const start = Date.now();
    const tick = () => {
      if (Analytics.isInitialized) return resolve(true);
      if (Date.now() - start > timeoutMs) return resolve(false);
      setTimeout(tick, 400);
    };
    tick();
  });

function PaymentSuccess() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // verifying | processing | success | failed
  const [state, setState] = useState("verifying");
  const [details, setDetails] = useState(null);
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;

    const paymentIntentId = searchParams.get("payment_intent");
    const redirectStatus = searchParams.get("redirect_status");

    // No Stripe return params — user wandered here directly
    if (!paymentIntentId) {
      navigate("/booking", { replace: true });
      return;
    }

    handledRef.current = true;

    (async () => {
      const stash = readStash();

      // Consume the stash immediately (atomic — a refresh can't reuse it)
      try { sessionStorage.removeItem(STASH_KEY); } catch {}

      // 1) Verify with our backend (also confirms which Stripe key/mode to use)
      let status = redirectStatus;
      let amount = typeof stash?.amount === "number" ? stash.amount : null;
      try {
        const res = await paymentAPI.getPaymentStatus(paymentIntentId);
        if (res?.success) {
          status = res.status;
          if (typeof res.amount === "number") amount = res.amount;
        }
        // If backend check fails, fall back to Stripe's redirect_status
      } catch (e) {
        console.warn("Payment status check failed, using redirect_status:", e?.message);
      }

      if (status === "succeeded") {
        setDetails({
          amount,
          vehicle: stash?.vehicle,
          bookingId: stash?.bookingId,
          paymentIntentId,
        });

        // 2) Mark booking paid + trigger confirmation emails
        if (stash?.bookingId) {
          try {
            await bookingAPI.updateBookingStatus(stash.bookingId, {
              paymentStatus: "paid",
              paymentIntentId,
            });
          } catch (e) {
            console.error("Error updating booking after redirect:", e);
          }
        }

        // 3) Fire the purchase conversion (once per PaymentIntent)
        let alreadyFired = false;
        try { alreadyFired = !!localStorage.getItem(firedKey(paymentIntentId)); } catch {}

        if (!alreadyFired) {
          try { localStorage.setItem(firedKey(paymentIntentId), "1"); } catch {}
          const ready = await waitForAnalytics();
          if (ready) {
            Analytics.trackPurchase(
              { id: paymentIntentId },
              {
                selectedVehicle: {
                  pricing: { totalPrice: amount },
                  categoryName: stash?.vehicle,
                },
                serviceType: stash?.serviceType,
              }
            );
          } else {
            console.warn("Analytics never initialized — purchase event lost for", paymentIntentId);
          }
        }

        setState("success");
      } else if (status === "processing") {
        setState("processing");
      } else {
        // failed | canceled | anything else
        setDetails({
          amount,
          vehicle: stash?.vehicle,
          bookingId: stash?.bookingId,
          paymentIntentId,
          reason: status,
        });
        const ready = await waitForAnalytics(8000);
        if (ready) {
          Analytics.trackPaymentFailure(
            status === "failed" ? "payment_failed_after_redirect" : "payment_canceled_after_redirect",
            { amount, vehicle: stash?.vehicle }
          );
        }
        setState("failed");
      }
    })();
  }, [searchParams, navigate]);

  // Shared wrapper — pt-36 clears the fixed header (same as /booking page uses pt-32 md:pt-36)
  const pageWrap = "min-h-screen flex flex-col items-center justify-center px-4 pt-36 pb-20";

  if (state === "verifying" || state === "processing") {
    return (
      <div className={pageWrap} style={{ backgroundColor: 'var(--color-dark)' }}>
        <Loader2 size={44} className="animate-spin mb-5" style={{ color: 'var(--color-primary)' }} />
        <p className="font-medium tracking-widest uppercase text-sm" style={{ color: 'var(--color-primary)' }}>
          {state === "processing" ? "Confirming your payment..." : "Verifying payment..."}
        </p>
        <p className="mt-2 text-sm" style={{ color: 'rgba(255,255,255,0.5)' }}>
          Please don't close this page.
        </p>
      </div>
    );
  }

  if (state === "success") {
    return (
      <div className={pageWrap} style={{ backgroundColor: 'var(--color-dark)' }}>
        {/* Icon */}
        <motion.div
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", damping: 15 }}
          className="inline-flex items-center justify-center w-24 h-24 rounded-full mb-6 shadow-lg flex-shrink-0"
          style={{ background: 'linear-gradient(135deg, var(--color-primary), #c9a84c)', boxShadow: '0 8px 30px rgba(215,183,94,0.3)' }}
        >
          <CheckCircle size={50} style={{ color: 'var(--color-dark)' }} />
        </motion.div>

        {/* Heading */}
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-3xl md:text-4xl font-bold text-white mb-3 text-center"
        >
          Booking Confirmed!
        </motion.h1>

        {/* Sub-heading */}
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="text-lg text-center"
          style={{ color: 'rgba(255,255,255,0.75)' }}
        >
          Your payment was successful.
        </motion.p>

        {/* Details card */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="mt-6 rounded-xl p-5 w-full max-w-md space-y-3"
          style={{ backgroundColor: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
        >
          {details?.amount != null && (
            <div className="flex justify-between items-center text-sm">
              <span style={{ color: 'rgba(255,255,255,0.6)' }}>Amount paid</span>
              <span className="text-white font-semibold">£{Number(details.amount).toFixed(2)}</span>
            </div>
          )}
          {details?.vehicle && (
            <div className="flex justify-between items-center text-sm">
              <span style={{ color: 'rgba(255,255,255,0.6)' }}>Vehicle</span>
              <span className="text-white font-medium">{details.vehicle}</span>
            </div>
          )}
          <div className="flex justify-between items-center text-sm gap-4">
            <span className="flex-shrink-0" style={{ color: 'rgba(255,255,255,0.6)' }}>Payment reference</span>
            <span
              className="text-white font-mono text-xs text-right break-all"
              style={{ wordBreak: 'break-all' }}
            >
              {details?.paymentIntentId}
            </span>
          </div>
        </motion.div>

        {/* Email note */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="mt-6 max-w-md text-center text-sm"
          style={{ color: 'rgba(255,255,255,0.5)' }}
        >
          A confirmation email with your booking details is on its way. Thank you for choosing us!
        </motion.p>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="mt-8"
        >
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-8 py-4 rounded-xl font-semibold text-lg shadow-lg transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
            style={{ backgroundColor: 'var(--color-primary)', color: 'var(--color-dark)' }}
          >
            <Home size={20} />
            Back to Home
          </Link>
        </motion.div>
      </div>
    );
  }

  // state === "failed"
  return (
    <div className={pageWrap} style={{ backgroundColor: 'var(--color-dark)' }}>
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", damping: 15 }}
        className="inline-flex items-center justify-center w-20 h-20 rounded-full mb-6 flex-shrink-0"
        style={{ backgroundColor: 'rgba(239,68,68,0.1)' }}
      >
        <AlertCircle size={44} style={{ color: '#ef4444' }} />
      </motion.div>

      <h1 className="text-2xl md:text-3xl font-bold text-white mb-3 text-center">
        Payment Not Completed
      </h1>
      <p className="mb-2 max-w-md text-center" style={{ color: 'rgba(255,255,255,0.6)' }}>
        Your payment didn't go through{details?.reason ? ` (status: ${details.reason})` : ""}. No money has been taken.
      </p>

      <button
        onClick={() => navigate("/booking", { replace: true })}
        className="mt-6 inline-flex items-center gap-2 px-8 py-4 rounded-xl font-semibold text-lg shadow-lg transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
        style={{ backgroundColor: 'var(--color-primary)', color: 'var(--color-dark)' }}
      >
        <RefreshCw size={20} />
        Try Again
      </button>
    </div>
  );
}

export default PaymentSuccess;
