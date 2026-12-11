import React, { useState, useEffect, useRef } from "react";
import { useGoogleMaps } from "../Context/GoogleMapsContext";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "react-router-dom";
import { Helmet } from 'react-helmet-async';
import { useBooking } from "../Context/BookingContext";
import Locations from "../Components/booking/Locations";
import CarsSelection from "../Components/booking/CarsSelection";
import UserDetails from "../Components/booking/UserDetails";
import Payment from "../Components/booking/Payment";
import StickyBookingSummary from "../Components/booking/StickyBookingSummary";
import GetAQuoteForm from "../Components/booking/GetAQuoteForm";

import { paymentAPI, bookingAPI } from "../Utils/api";
import Analytics from "../Utils/analytics";

// Libraries are managed globally via GoogleMapsProvider in App.jsx

// Step configurations - 4 steps including payment
const STEPS = [
  { id: 1, label: "Locations", description: "Where would you like to go?" },
  { id: 2, label: "Cars", description: "Choose your vehicle" },
  { id: 3, label: "Details", description: "Tell us about yourself" },
  { id: 4, label: "Payment", description: "Complete your booking" },
];

function Booking() {
  const { isLoaded } = useGoogleMaps();

  const location = useLocation();
  const { bookingData, updateBooking, resetBooking, isFromHero, hasValidLocations } = useBooking();

  // Use context data as source of truth, initialize from context
  const [currentStep, setCurrentStep] = useState(() => {
    // If coming from hero with valid locations, start at step 2
    if (location.state?.startStep === 2 && hasValidLocations()) {
      return 2;
    }
    return 1;
  });
  const [clientSecret, setClientSecret] = useState(null);
  const [isLoadingPayment, setIsLoadingPayment] = useState(false);
  const [isTestMode, setIsTestMode] = useState(false);
  const [presentmentCurrency, setPresentmentCurrency] = useState('gbp');
  const [paymentCurrencyInfo, setPaymentCurrencyInfo] = useState(null);
  const userDetailsRef = useRef(null);

  // ── Payment failure tracking refs ──────────────────────────────
  const paymentCompletedRef = useRef(false);  // true when Stripe payment succeeds
  const failureFiredRef = useRef(false);      // true when any failure event already fired (prevents duplicates)
  const currentStepRef = useRef(currentStep); // latest step (for unmount cleanup)
  const bookingDataRef = useRef(bookingData); // latest data  (for unmount cleanup)

  // Keep refs in sync with state
  useEffect(() => { currentStepRef.current = currentStep; }, [currentStep]);
  useEffect(() => { bookingDataRef.current = bookingData; }, [bookingData]);

  // Reset guards when entering step 4
  useEffect(() => {
    if (currentStep === 4) {
      paymentCompletedRef.current = false;
      failureFiredRef.current = false;
    }
  }, [currentStep]);

  // Track step-4 abandonment via browser Back button (popstate)
  useEffect(() => {
    if (currentStep !== 4 || !clientSecret) return;

    const handlePopState = () => {
      if (!paymentCompletedRef.current && !failureFiredRef.current) {
        failureFiredRef.current = true;
        Analytics.trackPaymentFailure("user_navigated_back_from_payment", {
          amount: bookingData.selectedVehicle?.pricing?.totalPrice,
          vehicle: bookingData.selectedVehicle?.categoryName,
          reason: "browser_back_button",
        });
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [currentStep, clientSecret, bookingData]);

  // Fire payment_failure when Booking page unmounts while on step 4
  // Covers: user clicks header nav link, types a new URL, or any React Router navigation
  useEffect(() => {
    return () => {
      if (
        currentStepRef.current === 4 &&
        !paymentCompletedRef.current &&
        !failureFiredRef.current
      ) {
        Analytics.trackPaymentFailure("payment_abandoned", {
          amount: bookingDataRef.current?.selectedVehicle?.pricing?.totalPrice,
          vehicle: bookingDataRef.current?.selectedVehicle?.categoryName,
          reason: "user_navigated_away_from_payment",
        });
      }
    };
  }, []);

  const goToStep = (step) => {
    setCurrentStep(step);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const buildBookingPayload = (formData = null) => {
    const isHourly = bookingData.serviceType === "hourly";

    const passengerDetails = formData?.passengerDetails || bookingData.passengerDetails;
    const flightDetails = formData?.flightDetails || bookingData.flightDetails;
    const specialInstructions = formData?.specialInstructions ?? bookingData.specialInstructions;

    return {
      pickup: {
        address: bookingData.pickup,
      },
      dropoff: {
        address: isHourly ? bookingData.pickup : bookingData.dropoff,
      },
      pickupDate: bookingData.pickupDate instanceof Date
        ? `${bookingData.pickupDate.getFullYear()}-${String(bookingData.pickupDate.getMonth() + 1).padStart(2, '0')}-${String(bookingData.pickupDate.getDate()).padStart(2, '0')}`
        : bookingData.pickupDate,
      pickupTime: bookingData.pickupTime,
      serviceType: bookingData.serviceType,
      journeyInfo: {
        ...bookingData.journeyInfo,
        hours: isHourly ? (bookingData.hours || 3) : undefined,
      },
      vehicleId: bookingData.selectedVehicle?._id,
      vehicleDetails: {
        categoryName: bookingData.selectedVehicle?.categoryName,
        categoryDetails: bookingData.selectedVehicle?.categoryDetails,
        numberOfPassengers: bookingData.selectedVehicle?.numberOfPassengers,
        numberOfBigLuggage: bookingData.selectedVehicle?.numberOfBigLuggage,
      },
      pricing: bookingData.selectedVehicle?.pricing,
      passengerDetails: passengerDetails,
      isBookingForSomeoneElse: passengerDetails?.isBookingForSomeoneElse || false,
      guestDetails: passengerDetails?.isBookingForSomeoneElse
        ? {
          firstName: passengerDetails?.guestFirstName,
          lastName: passengerDetails?.guestLastName,
          email: passengerDetails?.guestEmail,
          countryCode: passengerDetails?.guestCountryCode,
          phone: passengerDetails?.guestPhone,
        }
        : null,
      isAirportPickup: flightDetails?.isAirportPickup || false,
      flightDetails: flightDetails?.isAirportPickup
        ? {
          flightNumber: flightDetails?.flightNumber,
          nameBoard: flightDetails?.nameBoard,
        }
        : null,
      specialInstructions: specialInstructions,
    };
  };

  // Handle UserDetails form submission - CREATE LEAD + CREATE PAYMENT INTENT + GO TO PAYMENT
  const handleUserDetailsSubmit = async (formData = null) => {
    //  TRACK: Inquiry Generated — user clicked "Proceed to Payment"
    Analytics.trackInquiryGenerated(bookingData);

    const existingBookingId = bookingData.savedBookingId;
    const currentPassengerDetails = formData?.passengerDetails || bookingData.passengerDetails;

    // If booking already exists (user went back and re-submitted)
    // Always send the full payload so DB stays in sync with any location/vehicle/date changes
    if (existingBookingId) {
      setIsLoadingPayment(true);
      try {
        await bookingAPI.updateBookingDetails(existingBookingId, {
          ...buildBookingPayload(formData),
          originalEmail: bookingData.originalEmail,
        });
        // Keep originalEmail in sync in case it changed
        updateBooking("originalEmail", currentPassengerDetails?.email);
        console.log("Booking fully updated with latest details (location, vehicle, passenger, date)");
      } catch (error) {
        console.error("Error updating booking:", error);
        // Don't block payment flow if update fails — log and continue
      } finally {
        setIsLoadingPayment(false);
      }

      // Create payment intent and go to payment — pass formData so Stripe gets fresh customer info
      await createPaymentIntentAndProceed(existingBookingId, formData);
      return;
    }

    // NEW LEAD - Create booking + Create payment intent + Go to payment
    setIsLoadingPayment(true);
    try {
      // Step 1: Create booking
      const bookingPayload = {
        ...buildBookingPayload(formData),
        paymentStatus: "pending",
        status: "pending",
      };

      console.log("Creating booking with payload:", bookingPayload);
      const bookingResponse = await bookingAPI.createBooking(bookingPayload);

      if (!bookingResponse.success) {
        throw new Error("Failed to save booking");
      }

      const savedBookingId = bookingResponse.data._id;
      const originalEmail = currentPassengerDetails?.email;

      updateBooking("savedBookingId", savedBookingId);
      updateBooking("originalEmail", originalEmail);

      console.log("Lead saved with ID:", savedBookingId);

      // Step 2: Create payment intent and proceed — pass formData so Stripe gets fresh customer info
      await createPaymentIntentAndProceed(savedBookingId, formData);
    } catch (error) {
      console.error("Error creating lead:", error);
      alert("Something went wrong. Please try again.");
    } finally {
      setIsLoadingPayment(false);
    }
  };

  // Helper function to create payment intent and navigate to payment step
  // formData is passed directly from UserDetails so we don't rely on potentially-stale React state
  const createPaymentIntentAndProceed = async (bookingId = null, formData = null, displayCurrency = null) => {
    const totalAmount = bookingData.selectedVehicle?.pricing?.totalPrice;
    const savedBookingId = bookingId || bookingData.savedBookingId;

    if (!totalAmount) {
      alert("Invalid booking amount");
      return;
    }

    if (!savedBookingId) {
      alert("Booking not found. Please try again.");
      return;
    }

    // Merge fresh formData into bookingData so Stripe gets up-to-date customer info.
    // React state (bookingData) may still be stale at this point because updateData() is async.
    const mergedBookingData = formData
      ? {
        ...bookingData,
        passengerDetails: formData.passengerDetails || bookingData.passengerDetails,
        specialInstructions: formData.specialInstructions ?? bookingData.specialInstructions,
        isAirportPickup: formData.flightDetails?.isAirportPickup || bookingData.isAirportPickup,
        isBookingForSomeoneElse:
          formData.passengerDetails?.isBookingForSomeoneElse ||
          bookingData.isBookingForSomeoneElse,
        guestDetails: formData.passengerDetails?.isBookingForSomeoneElse
          ? {
            firstName: formData.passengerDetails?.guestFirstName,
            lastName: formData.passengerDetails?.guestLastName,
            email: formData.passengerDetails?.guestEmail,
            countryCode: formData.passengerDetails?.guestCountryCode,
            phone: formData.passengerDetails?.guestPhone,
          }
          : bookingData.guestDetails,
        flightDetails: formData.flightDetails?.isAirportPickup
          ? {
            flightNumber: formData.flightDetails?.flightNumber,
            nameBoard: formData.flightDetails?.nameBoard,
          }
          : bookingData.flightDetails,
      }
      : bookingData;

    try {
      const response = await paymentAPI.createPaymentIntent({
        amount: totalAmount,
        currency: displayCurrency || presentmentCurrency || 'gbp',
        bookingData: mergedBookingData,
        bookingId: savedBookingId,
      });

      if (response.success) {
        // ── Stash essentials for redirect-based payment methods (Revolut Pay etc.)
        // The redirect does a full page reload — React state is lost, so the
        // /booking/success return page needs this to fire the purchase event
        // and mark the booking paid.
        const pendingPricing = mergedBookingData.selectedVehicle?.pricing;
        const pendingChildren = mergedBookingData.passengerDetails?.numberOfChildren || 0;
        const childSeatCharge =
          pendingChildren * (pendingPricing?.additionalCharges?.childSeatPrice || 0);
        try {
          sessionStorage.setItem(
            "jk_pending_payment",
            JSON.stringify({
              bookingId: savedBookingId,
              paymentIntentId: response.paymentIntentId,
              amount: (pendingPricing?.totalPrice || 0) + childSeatCharge,
              vehicle: mergedBookingData.selectedVehicle?.categoryName,
              serviceType: mergedBookingData.serviceType,
            })
          );
        } catch (e) {
          console.warn("Could not stash pending payment info:", e);
        }

        setClientSecret(response.clientSecret);
        setIsTestMode(response.isTestMode || false);
        // Store currency conversion info so Payment.jsx can display correct totals
        setPaymentCurrencyInfo({
          currency: response.currency  || 'gbp',
          amount:   response.amount    || totalAmount,
          symbol:   response.symbol    || '£',
          rate:     response.exchangeRate || 1,
        });
        setPresentmentCurrency(response.currency || displayCurrency || 'gbp');
        if (currentStep !== 4) setCurrentStep(4);
        if (currentStep !== 4) window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        alert("Failed to initialize payment. Please try again.");
      }
    } catch (error) {
      console.error("Error creating payment intent:", error);
      alert("Something went wrong. Please try again.");
    }
  };
  // Called by Payment.jsx when user picks a different currency
  // Re-creates the Stripe PaymentIntent in the new currency without re-submitting the whole form
  const handleCurrencyChange = async (newCurrency) => {
    if (newCurrency === presentmentCurrency) return;
    const bookingId = bookingData.savedBookingId;
    if (!bookingId) return;
    setIsLoadingPayment(true);
    try {
      await createPaymentIntentAndProceed(bookingId, null, newCurrency);
      // createPaymentIntentAndProceed already calls setPresentmentCurrency + setPaymentCurrencyInfo
      // But we stay on step 4 - patch setCurrentStep to avoid navigating away
    } catch (err) {
      console.error('Currency switch failed:', err);
    } finally {
      setIsLoadingPayment(false);
    }
  };


  const handlePaymentSuccess = async (paymentIntent) => {
    // 🔥 TRACK: Purchase — Stripe confirmed payment succeeded
    Analytics.trackPurchase(paymentIntent, bookingData);

    // In-page (card) success: consume the stash meant for the redirect path
    // and mark this intent as conversion-fired so it can never double-fire
    try { sessionStorage.removeItem("jk_pending_payment"); } catch {}
    try {
      if (paymentIntent?.id) {
        localStorage.setItem(`jk_purchase_fired_${paymentIntent.id}`, "1");
      }
    } catch {}

    try {
      const bookingId = bookingData.savedBookingId;

      if (bookingId) {
        await bookingAPI.updateBookingStatus(bookingId, {
          paymentStatus: "paid",
          paymentIntentId: paymentIntent.id,
        });
        console.log("Booking confirmed! Confirmation emails sent.");
      } else {
        console.error("No booking ID found to update");
      }
    } catch (error) {
      console.error("Error updating booking:", error);
    }
  };

  if (!isLoaded) {
    return (
      <div className="h-screen flex flex-col items-center justify-center" style={{ backgroundColor: 'var(--color-dark)' }}>
        <div className="relative">
          <div className="w-16 h-16 border-4 rounded-full animate-pulse" style={{ borderColor: 'rgba(215,183,94,0.2)' }}></div>
          <div className="absolute inset-0 w-16 h-16 border-4 rounded-full border-t-transparent animate-spin" style={{ borderColor: 'var(--color-primary)', borderTopColor: 'transparent' }}></div>
        </div>
        <p className="mt-6 font-medium tracking-widest uppercase text-sm" style={{ color: 'var(--color-primary)' }}>
          Loading Booking Engine...
        </p>
      </div>
    );
  }

  const currentStepConfig = STEPS.find((s) => s.id === currentStep);

  const stickyVehicle = bookingData.selectedVehicle
    ? {
      name: bookingData.selectedVehicle.categoryName,
      price: bookingData.selectedVehicle.pricing?.totalPrice,
      class: bookingData.selectedVehicle.categoryDetails,
      pax: bookingData.selectedVehicle.numberOfPassengers,
      luggage: bookingData.selectedVehicle.numberOfBigLuggage,
      enableGetAQuote: bookingData.selectedVehicle.enableGetAQuote || false,
    }
    : null;

  const stickyPassengerName = [
    bookingData.passengerDetails?.firstName,
    bookingData.passengerDetails?.lastName,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="min-h-screen font-sans pb-20 lg:pb-0" style={{ backgroundColor: 'var(--color-dark)', color: '#fff' }}>
      <Helmet>
        <title>Book Chauffeur Service London Easy Online Booking</title>
        <meta name="description" content="Book your luxury chauffeur service in London with JK Executive Chauffeurs. Fast, easy online booking for airport transfers, corporate travel & events." />
      </Helmet>

      {/* --- STEPS INDICATOR --- */}
      <div className="pt-32 md:pt-36 pb-6" style={{ backgroundColor: 'var(--color-dark)' }}>
        <div className="max-w-7xl mx-auto px-4 lg:px-8">
          <div className="flex items-center space-x-1 lg:space-x-4 text-sm justify-center">
            {STEPS.map((step, index) => (
              <React.Fragment key={step.id}>
                {index > 0 && (
                  <div
                    className="w-8 lg:w-16 h-0.5 rounded-full transition-all duration-500"
                    style={{
                      background: currentStep >= step.id
                        ? 'linear-gradient(to right, var(--color-primary), var(--color-primary))'
                        : 'rgba(255,255,255,0.15)'
                    }}
                  ></div>
                )}
                <div
                  className={`flex items-center gap-1 lg:gap-2 transition-all duration-300 ${currentStep >= step.id ? "font-semibold" : ""}`}
                  style={{ color: currentStep >= step.id ? '#fff' : 'rgba(255,255,255,0.35)' }}
                >
                  <span
                    className="flex items-center justify-center w-8 h-8 lg:w-10 lg:h-10 rounded-full text-sm font-bold border-2 transition-all duration-300"
                    style={
                      currentStep > step.id
                        ? {
                          backgroundColor: 'var(--color-primary)',
                          color: 'var(--color-dark)',
                          borderColor: 'var(--color-primary)',
                          boxShadow: '0 4px 14px rgba(215,183,94,0.3)'
                        }
                        : currentStep === step.id
                          ? {
                            backgroundColor: 'rgba(215,183,94,0.15)',
                            color: 'var(--color-primary)',
                            borderColor: 'var(--color-primary)',
                            boxShadow: '0 4px 14px rgba(215,183,94,0.2)'
                          }
                          : {
                            backgroundColor: 'transparent',
                            borderColor: 'rgba(255,255,255,0.15)',
                            color: 'rgba(255,255,255,0.35)'
                          }
                    }
                  >
                    {currentStep > step.id ? "✓" : step.id}
                  </span>
                  <span className="hidden lg:inline uppercase text-xs tracking-wide">
                    {step.label}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      {/* --- TWO-COLUMN LAYOUT --- */}
      <div className="max-w-7xl mx-auto mt-0 px-4 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:gap-8">

          {/* LEFT: Main content */}
          <div className={`w-full min-w-0 ${currentStep === 4 || currentStep === 1 ? "" : "lg:w-[60%]"} ${currentStep === 2 || currentStep === 3 ? "lg:pb-0 pb-24" : ""}`}>
            <AnimatePresence mode="wait">
              {currentStep === 1 && (
                <motion.div
                  key="step-1"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ duration: 0.3 }}
                >
                  <Locations
                    data={bookingData}
                    updateData={updateBooking}
                    onNext={() => goToStep(2)}
                  />
                </motion.div>
              )}

              {currentStep === 2 && (
                <motion.div
                  key="step-2"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.3 }}
                >
                  <CarsSelection
                    data={bookingData}
                    updateData={updateBooking}
                    onNext={() => goToStep(3)}
                    onBack={() => goToStep(1)}
                  />
                </motion.div>
              )}

              {currentStep === 3 && (
                <motion.div
                  key="step-3"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.3 }}
                >
                  <UserDetails
                    ref={userDetailsRef}
                    data={bookingData}
                    updateData={updateBooking}
                    onNext={handleUserDetailsSubmit}
                    onBack={() => goToStep(2)}
                    isLoading={isLoadingPayment}
                  />
                </motion.div>
              )}

              {currentStep === 4 && (
                <motion.div
                  key="step-4"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.3 }}
                >
                  <Payment
                    data={bookingData}
                    clientSecret={clientSecret}
                    onBack={() => {
                      // TRACK: user clicked "Edit Details" — going back from payment step
                      if (!paymentCompletedRef.current && !failureFiredRef.current) {
                        failureFiredRef.current = true;
                        Analytics.trackPaymentFailure("user_went_back_from_payment", {
                          amount: bookingData.selectedVehicle?.pricing?.totalPrice,
                          vehicle: bookingData.selectedVehicle?.categoryName,
                          reason: "user_clicked_back_button",
                        });
                      }
                      goToStep(3);
                    }}
                    onPaymentSuccess={(paymentIntent) => {
                      paymentCompletedRef.current = true;
                      failureFiredRef.current = true; // prevent unmount cleanup from firing
                      handlePaymentSuccess(paymentIntent);
                    }}
                    onPaymentFailure={(reason, extra) =>
                      Analytics.trackPaymentFailure(reason, {
                        amount: bookingData.selectedVehicle?.pricing?.totalPrice,
                        vehicle: bookingData.selectedVehicle?.categoryName,
                        ...extra,
                      })
                    }
                    onComplete={() => {
                      resetBooking();
                      setClientSecret(null);
                      setCurrentStep(1);
                    }}
                    isLoadingIntent={isLoadingPayment}
                    isTestMode={isTestMode}
                    presentmentCurrency={presentmentCurrency}
                    paymentCurrencyInfo={paymentCurrencyInfo}
                    onCurrencyChange={handleCurrencyChange}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* RIGHT: Sticky summary — hidden on Step 1 and payment step */}
          {currentStep !== 1 && currentStep !== 4 && (
            <div className="hidden lg:block lg:w-[40%]">
              <div className="sticky top-32">
                {currentStep === 2 && stickyVehicle?.enableGetAQuote ? (
                  /* Quote-enabled vehicle selected: show quote form instead of summary */
                  <GetAQuoteForm
                    vehicle={bookingData.selectedVehicle}
                    bookingData={bookingData}
                  />
                ) : (
                  <StickyBookingSummary
                    from={bookingData.pickup}
                    to={bookingData.dropoff}
                    date={bookingData.pickupDate}
                    time={bookingData.pickupTime}
                    vehicle={stickyVehicle}
                    passengerName={stickyPassengerName || null}
                    extras={[]}
                    currentStep={currentStep}
                    onGoBack={() => goToStep(currentStep - 1)}
                    onContinue={
                      currentStep === 3
                        ? () => userDetailsRef.current?.submit()
                        : () => goToStep(currentStep + 1)
                    }
                    continueLabel={currentStep === 3 ? "PROCEED TO PAYMENT" : "CONTINUE"}
                    isLoading={currentStep === 3 ? isLoadingPayment : false}
                    distance={bookingData.journeyInfo?.distanceMiles ? `${bookingData.journeyInfo.distanceMiles.toFixed(1)} mi` : null}
                    hours={bookingData.hours}
                    serviceType={bookingData.serviceType}
                  />
                )}
              </div>
            </div>
          )}


        </div>
      </div>
    </div>
  );
}

export default Booking;
