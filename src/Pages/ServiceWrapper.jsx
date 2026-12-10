import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Loader2, CheckCircle2 } from 'lucide-react';
import { serviceAPI, getImageUrl } from '../Utils/api';
import Analytics from '../Utils/analytics';
import InlineFAQSection from '../Components/home/InlineFAQSection';
import FleetSection from '../Components/home/FleetSection';
import JsonLd from '../seo/JsonLd';
import { organizationSchema, faqSchema, breadcrumbSchema, serviceSchema } from '../seo/schema';
const BASE_URL = 'https://jkexecutivechauffeurs.com';

// ── Airport hero trust-bar items ─────────────────────────────────────────────
const AIRPORT_TRUST_ITEMS = [
    { label: 'TfL Licence No.', value: '010468' },
    { label: '24/7 service', value: null },
    { label: 'Flight monitoring', value: null },
    { label: 'Fixed prices', value: null },
];

// ── Airport service highlight bullets (image 2 reference) ────────────────────
const AIRPORT_HIGHLIGHTS = [
    'First class chauffeur',
    'Free 60 mins airport parking',
    'Free 60 mins waiting time for airport pickups, 15 mins for all others',
    'Includes meet & greet',
    'Free cancellation',
];

// ── AirportHero ───────────────────────────────────────────────────────────────
// Hero with background image, title, two CTAs.
// Combined bar below: trust items + highlight items all in one horizontal strip.
function AirportServiceHero({ service }) {
    const containerVariants = {
        hidden: {},
        show: { transition: { staggerChildren: 0.12 } },
    };
    const itemVariants = {
        hidden: { opacity: 0, y: 24 },
        show:   { opacity: 1, y: 0, transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] } },
    };

    // All items in the single bottom bar: trust first, then highlights
    const allBarItems = [
        ...AIRPORT_TRUST_ITEMS.map(t => t.value ? `${t.label} ${t.value}` : t.label),
        ...AIRPORT_HIGHLIGHTS,
    ];

    return (
        <section
            className="relative w-full"
            style={{ backgroundColor: '#0f0f0f', minHeight: '600px', isolation: 'isolate' }}
        >
            {/* ── Background image — full width, vertically centered ── */}
            {service.image?.url && (
                <img
                    src={getImageUrl(service.image?.url)}
                    alt=""
                    aria-hidden="true"
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        objectPosition: 'center center',
                        zIndex: 0,
                    }}
                />
            )}

            {/* Dark gradient overlay so text stays readable */}
            <div
                className="absolute inset-0"
                style={{
                    zIndex: 1,
                    background: 'linear-gradient(180deg, rgba(10,10,10,0.50) 0%, rgba(18,18,18,0.70) 100%)',
                }}
            />

            {/* Radial gold glow on top of the overlay */}
            <div
                className="pointer-events-none absolute inset-0"
                style={{
                    zIndex: 2,
                    background: 'radial-gradient(ellipse 70% 55% at 50% 0%, rgba(215,183,94,0.13) 0%, transparent 70%)',
                }}
            />

            {/* ── Hero content ── */}
            <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="show"
                className="relative max-w-5xl mx-auto px-5 md:px-10 pt-36 md:pt-48 pb-20 md:pb-28 text-center"
                style={{ zIndex: 10 }}
            >
                {/* Eyebrow */}
                <motion.p
                    variants={itemVariants}
                    className="text-xs md:text-sm uppercase tracking-[0.32em] font-semibold mb-5"
                    style={{ color: 'var(--color-primary)' }}
                >
                    {service.category || 'Airport Travel'}
                </motion.p>

                {/* H1 */}
                <motion.h1
                    variants={itemVariants}
                    className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold text-white leading-[1.07] tracking-tight mb-10"
                >
                    {service.title}
                </motion.h1>

                {/* CTA row */}
                <motion.div
                    variants={itemVariants}
                    className="flex flex-col sm:flex-row items-center justify-center gap-4"
                >
                    <Link
                        to="/booking"
                        onClick={() => Analytics.trackBookingClick('airport_hero_book_transfer', { service_title: service.title })}
                        className="inline-flex items-center justify-center px-8 py-4 font-bold text-sm uppercase tracking-[0.14em] rounded-sm transition-all duration-300"
                        style={{ backgroundColor: 'var(--color-primary)', color: '#111' }}
                        onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--color-primary-hover)'; e.currentTarget.style.boxShadow = '0 6px 28px rgba(215,183,94,0.38)'; }}
                        onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'var(--color-primary)'; e.currentTarget.style.boxShadow = 'none'; }}
                    >
                        Book Your Transfer
                    </Link>
                    <Link
                        to="/booking"
                        onClick={() => Analytics.trackGetPrice({ source: 'airport_hero_get_quote', service_title: service.title })}
                        className="inline-flex items-center justify-center px-8 py-4 font-bold text-sm uppercase tracking-[0.14em] rounded-sm transition-all duration-300"
                        style={{ border: '2px solid var(--color-primary)', color: 'var(--color-primary)', backgroundColor: 'transparent' }}
                        onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'rgba(215,183,94,0.1)'; }}
                        onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                    >
                        Get a Quote
                    </Link>
                </motion.div>
            </motion.div>

            {/* ── Single combined bar ── */}
            <div
                className="border-t w-full"
                style={{ 
                    zIndex: 10,
                    position: 'relative',
                    borderColor: 'rgba(255,255,255,0.1)', 
                    backgroundColor: 'rgba(0,0,0,0.3)',
                    paddingTop: '1.5rem',
                    paddingBottom: '1.5rem',
                }}
            >
                <div className="max-w-6xl mx-auto px-5 md:px-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
                    {allBarItems.map((item, i) => (
                        <React.Fragment key={i}>
                            <span className="text-sm whitespace-nowrap" style={{ color: 'rgba(255,255,255,0.7)' }}>
                                {/* Bold label for trust items (first 4) */}
                                {i < AIRPORT_TRUST_ITEMS.length && i === 0 ? (
                                    <>
                                        <span className="font-bold text-white">TfL Licence No.</span>
                                        {' '}010468
                                    </>
                                ) : item}
                            </span>
                            {i < allBarItems.length - 1 && (
                                <span className="hidden sm:inline select-none" style={{ color: 'rgba(255,255,255,0.18)', fontSize: '1.1rem' }}>|</span>
                            )}
                        </React.Fragment>
                    ))}
                </div>
            </div>
        </section>
    );
}

function ServiceWrapper() {
    const { slug } = useParams();

    const { data, isLoading, isError } = useQuery({
        queryKey: ['service', slug],
        queryFn: () => serviceAPI.getServiceBySlug(slug),
        enabled: !!slug,
    });

    const service = data?.service;

    // Fetch all active services for sidebar category widgets
    const { data: allServicesData } = useQuery({
        queryKey: ['allServicesSidebar'],
        queryFn: () => serviceAPI.getAllServices(1, 100),
        staleTime: 5 * 60 * 1000,
    });

    const allServices = allServicesData?.services || [];
    const categoryOrder = ["Business Travel", "Leisure Travel", "Airport Travel", "Chauffeur Service", "Wedding Service", "Areas"];

    // Group active services by category
    const categoryMap = {};
    allServices.forEach((s) => {
        if (!s.category) return;
        if (!categoryMap[s.category]) {
            categoryMap[s.category] = [];
        }
        categoryMap[s.category].push(s);
    });

    // Preserve preferred category order, append any extra categories found
    const availableCategories = [
        ...categoryOrder.filter((cat) => categoryMap[cat] && categoryMap[cat].length > 0),
        ...Object.keys(categoryMap).filter((cat) => !categoryOrder.includes(cat) && categoryMap[cat].length > 0),
    ];

    // Extract first service & total count for each category
    const categoryFirstServices = availableCategories.map((cat) => ({
        category: cat,
        firstService: categoryMap[cat][0],
        count: categoryMap[cat].length,
    }));

    // Loading State
    if (isLoading) {
        return (
            <main style={{ backgroundColor: 'var(--color-dark)', minHeight: '100vh' }}>
                <div className="flex items-center justify-center pt-44 pb-20">
                    <Loader2 className="w-10 h-10 animate-spin" style={{ color: 'var(--color-primary)' }} />
                </div>
            </main>
        );
    }

    // Error / Not Found State
    if (isError || !service) {
        return (
            <main style={{ backgroundColor: 'var(--color-dark)', minHeight: '100vh' }}>
                <div className="flex flex-col items-center justify-center pt-44 pb-20 px-4">
                    <h2 className="text-2xl font-semibold text-white mb-4">Service Not Found</h2>
                    <p className="text-white/50 mb-8">The service you're looking for doesn't exist or has been removed.</p>
                    <Link
                        to="/services"
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-lg font-semibold transition-all duration-300"
                        style={{ backgroundColor: 'var(--color-primary)', color: 'var(--color-dark)' }}
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Back to Services
                    </Link>
                </div>
            </main>
        );
    }

    const breadcrumbs = [
        { name: 'Home', item: '/' },
        { name: 'Services', item: '/services' },
        { name: service.title, item: `/services/${service.slug}` },
    ];

    const serviceData = {
        name: service.title,
        description: service.description,
        url: `/services/${service.slug}`,
        image: getImageUrl(service.image?.url),
    };

    let customScriptData = null;
    if (service.script) {
        try {
            customScriptData = JSON.parse(service.script);
        } catch (e) {
            console.error("Failed to parse custom service script:", e);
        }
    }

    return (
        <main className="overflow-x-hidden" style={{ backgroundColor: 'var(--color-dark)', minHeight: '100vh' }}>
            <JsonLd data={[
                organizationSchema(),
                faqSchema(service.faqs),
                breadcrumbSchema(breadcrumbs),
                serviceSchema(serviceData),
                customScriptData
            ]} />
            <Helmet>
                <title>{service.meta_title || service.title}</title>
                <meta name="description" content={service.meta_description || service.description} />
            </Helmet>
            {/* ── Hero — Airport Travel gets the full cinematic hero; all others get the standard header ── */}
            {service.category === 'Airport Travel' ? (
                <AirportServiceHero service={service} />
            ) : (
                <header
                    className="pt-36 md:pt-40 pb-8 w-full text-center relative overflow-hidden"
                    style={{
                        background: 'radial-gradient(circle at 50% 0%, rgba(215, 183, 94, 0.15) 0%, rgba(215, 183, 94, 0.05) 45%, transparent 100%)'
                    }}
                >
                    <div className="max-w-6xl mx-auto px-4 md:px-8">
                        {/* Category Label */}
                        <motion.span
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.5 }}
                            className="text-xs uppercase tracking-[0.3em] mb-4 md:mb-6 block font-medium"
                            style={{ color: 'var(--color-primary)' }}
                        >
                            {service.category || 'Luxury Chauffeur'}
                        </motion.span>

                        {/* Main Title */}
                        <motion.h1
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.1, duration: 0.7 }}
                            className="text-3xl md:text-5xl lg:text-[3.25rem] xl:text-6xl font-bold text-white leading-[1.15] tracking-tight"
                        >
                            {service.title}
                        </motion.h1>
                    </div>
                </header>
            )}

            {/* Main Content Section */}
            <div className="max-w-7xl mx-auto px-4 md:px-8 pt-6 pb-12 md:pb-20">
                <div className="grid lg:grid-cols-3 gap-10 md:gap-16">
                    {/* Main Content — 2/3 */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                        className="lg:col-span-2 space-y-8"
                    >
                        {/* Hero Image Showcase — hidden for Airport Travel (shown in hero instead) */}
                        {service.image?.url && service.category !== 'Airport Travel' && (
                            <motion.div
                                initial={{ opacity: 0, y: 16 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.6, delay: 0.2 }}
                                className="w-full mb-8 md:mb-12 rounded-2xl overflow-hidden shadow-2xl h-[260px] sm:h-[360px] md:h-[420px] lg:h-[480px] relative"
                                style={{
                                    border: '1px solid rgba(255,255,255,0.1)',
                                    boxShadow: '0 20px 50px rgba(0,0,0,0.5), 0 0 20px rgba(215, 183, 94, 0.05)'
                                }}
                            >
                                <img
                                    src={getImageUrl(service.image?.url)}
                                    alt={service.title}
                                    className="w-full h-full object-cover"
                                />
                            </motion.div>
                        )}

                        {/* Short Description */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.5 }}
                        >
                            <h2
                                className="text-xl md:text-2xl font-semibold mb-4"
                                style={{ color: 'var(--color-primary)' }}
                            >
                                About This Service
                            </h2>
                            <p className="text-white/70 text-base md:text-lg leading-relaxed">
                                {service.description}
                            </p>
                        </motion.div>

                        {/* Structured Sections (from Blog pattern) OR Long Description (Fallback) */}
                        {service.sections && service.sections.length > 0 ? (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.6 }}
                            >
                                {service.sections.map((section, index) => (
                                    <div key={index} className="mb-8">
                                        {/* Section Heading (H2) */}
                                        {section.heading && (
                                            <h2
                                                className="text-xl md:text-2xl font-semibold mb-3"
                                                style={{ color: 'var(--color-primary)' }}
                                            >
                                                {section.heading}
                                            </h2>
                                        )}

                                        {/* Legacy flat subheading */}
                                        {section.subheading && (
                                            <h3 className="text-lg md:text-xl font-semibold mb-2 text-white">
                                                {section.subheading}
                                            </h3>
                                        )}

                                        {/* Legacy flat text */}
                                        {section.text && (
                                            <div
                                                className="service-section-text text-base leading-relaxed mb-4"
                                                style={{ color: 'rgba(255, 255, 255, 0.7)' }}
                                                dangerouslySetInnerHTML={{
                                                    __html: section.text.includes('<')
                                                        ? section.text
                                                        : section.text.split('\n').filter(l => l.trim()).map(l => `<p>${l}</p>`).join('')
                                                }}
                                            />
                                        )}

                                        {/* Legacy flat list items */}
                                        {section.listItems && section.listItems.length > 0 && (
                                            <ul
                                                className="ml-5 mb-4 space-y-2"
                                                style={{ color: 'rgba(255, 255, 255, 0.7)' }}
                                            >
                                                {section.listItems.map((item, i) => (
                                                    <li
                                                        key={i}
                                                        className="list-disc text-base leading-relaxed"
                                                        dangerouslySetInnerHTML={{ __html: item }}
                                                    />
                                                ))}
                                            </ul>
                                        )}

                                        {/* Subsections — H3 blocks with text + bullets */}
                                        {section.subsections && section.subsections.length > 0 && (
                                            <div className="space-y-6 mt-4">
                                                {section.subsections.map((sub, subIdx) => (
                                                    <div key={subIdx} className="subsection-block">
                                                        {sub.subheading && (
                                                            <h3 className="text-lg md:text-xl font-semibold mb-2 text-white">
                                                                {sub.subheading}
                                                            </h3>
                                                        )}
                                                        {sub.text && (
                                                            <div
                                                                className="service-section-text text-base leading-relaxed mb-3"
                                                                style={{ color: 'rgba(255, 255, 255, 0.7)' }}
                                                                dangerouslySetInnerHTML={{
                                                                    __html: sub.text.includes('<')
                                                                        ? sub.text
                                                                        : sub.text.split('\n').filter(l => l.trim()).map(l => `<p>${l}</p>`).join('')
                                                                }}
                                                            />
                                                        )}
                                                        {sub.listItems && sub.listItems.length > 0 && (
                                                            <ul
                                                                className="ml-5 mb-3 space-y-2"
                                                                style={{ color: 'rgba(255, 255, 255, 0.7)' }}
                                                            >
                                                                {sub.listItems.map((item, i) => (
                                                                    <li
                                                                        key={i}
                                                                        className="list-disc text-base leading-relaxed"
                                                                        dangerouslySetInnerHTML={{ __html: item }}
                                                                    />
                                                                ))}
                                                            </ul>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {/* Section Inline Image */}
                                        {section.image?.url && (
                                            <img
                                                src={getImageUrl(section.image.url)}
                                                alt={section.image.alt || section.heading || 'Service image'}
                                                className="w-full rounded-xl my-4"
                                            />
                                        )}
                                    </div>
                                ))}
                            </motion.div>
                        ) : (
                            /* Fallback to old Long Description pattern */
                            service.longDescription && (
                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.6 }}
                                    className="space-y-4"
                                >
                                    <div
                                        className="w-full h-px"
                                        style={{ background: 'linear-gradient(90deg, var(--color-primary), transparent)' }}
                                    />
                                    <div className="text-white/60 text-base leading-relaxed whitespace-pre-line">
                                        {service.longDescription}
                                    </div>
                                </motion.div>
                            )
                        )}

                        {/* Inline styles for any <a> tags inside text fields */}
                        <style>{`
                            .service-section-text {
                                word-break: break-word;
                                overflow-wrap: break-word;
                                max-width: 100%;
                            }
                            /* Force all pasted rich-text elements to stay within screen width */
                            .service-section-text * {
                                max-width: 100% !important;
                                box-sizing: border-box !important;
                            }
                            /* Ensure pasted tables or flex containers wrap on mobile */
                            @media (max-width: 768px) {
                                .service-section-text table, 
                                .service-section-text tbody, 
                                .service-section-text tr, 
                                .service-section-text td,
                                .service-section-text div {
                                    display: block !important;
                                    width: 100% !important;
                                    min-width: 0 !important;
                                }
                            }
                            .service-section-text a {
                                color: var(--color-primary);
                                text-decoration: underline;
                                text-underline-offset: 2px;
                                transition: opacity 0.2s;
                            }
                            .service-section-text a:hover {
                                opacity: 0.8;
                            }
                            .service-section-text b, .service-section-text strong {
                                color: white;
                                font-weight: 600;
                            }
                        `}</style>

                    </motion.div>

                    {/* Sidebar — 1/3 */}
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.6 }}
                        className="lg:col-span-1"
                    >
                        {/* Mobile: compact horizontal booking strip */}
                        <div
                            className="lg:hidden flex flex-col sm:flex-row items-center gap-4 rounded-2xl p-4 sm:p-5"
                            style={{
                                backgroundColor: 'rgba(255,255,255,0.04)',
                                border: '1px solid rgba(255,255,255,0.08)',
                            }}
                        >
                            <div className="flex-1 min-w-0">
                                <p className="text-white font-semibold text-sm mb-0.5">Ready to Experience?</p>
                                <p className="text-white/50 text-xs leading-relaxed">Book our {service.title} — world-class chauffeur service.</p>
                            </div>
                            <div className="flex flex-col items-center gap-2 flex-shrink-0">
                                <Link
                                    to="/booking"
                                    onClick={() => Analytics.trackBookingClick('service_mobile_book_now', { service_title: service.title })}
                                    className="px-5 py-2.5 rounded-xl font-semibold text-xs uppercase tracking-wider transition-all duration-300 whitespace-nowrap"
                                    style={{ backgroundColor: 'var(--color-primary)', color: 'var(--color-dark)' }}
                                >
                                    Book Now
                                </Link>
                                <a href="tel:+442034759906" onClick={() => Analytics.trackCallClick('service_mobile_phone')} className="text-xs font-medium" style={{ color: 'var(--color-primary)' }}>+44 (0) 203 475 9906</a>
                            </div>
                        </div>

                        {/* Mobile Category Widgets */}
                        {categoryFirstServices.length > 0 && (
                            <div className="lg:hidden mt-6 space-y-6">
                                {/* First Service of Each Category (Image 1 reference style) */}
                                <div
                                    className="rounded-2xl p-5 space-y-4"
                                    style={{
                                        backgroundColor: 'rgba(255,255,255,0.04)',
                                        border: '1px solid rgba(255,255,255,0.08)',
                                    }}
                                >
                                    <div className="flex items-center gap-2.5">
                                        <span
                                            className="w-1.5 h-5 rounded-full inline-block"
                                            style={{ backgroundColor: 'var(--color-primary)' }}
                                        />
                                        <h3 className="text-lg font-bold text-white tracking-tight">
                                            Latest Services
                                        </h3>
                                    </div>

                                    <div className="space-y-4">
                                        {categoryFirstServices.map(({ category, firstService }) => {
                                            const isCurrent = firstService.slug === service.slug;
                                            return (
                                                <div key={category} className="group">
                                                    <Link
                                                        to={`/services/${firstService.slug}`}
                                                        className="flex items-center gap-3.5"
                                                    >
                                                        <div className="w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 bg-white/5 border border-white/10">
                                                            <img
                                                                src={getImageUrl(firstService.image?.url)}
                                                                alt={firstService.title}
                                                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                            />
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <h4
                                                                className={`font-bold text-sm leading-snug line-clamp-2 transition-colors mb-1 ${
                                                                    isCurrent ? 'text-[var(--color-primary)]' : 'text-white group-hover:text-[var(--color-primary)]'
                                                                }`}
                                                            >
                                                                {firstService.title}
                                                            </h4>
                                                            <p className="text-xs text-white/50 mb-2 font-medium">
                                                                {category}
                                                            </p>
                                                            <div
                                                                className="w-8 h-[3px] rounded-full"
                                                                style={{ backgroundColor: 'var(--color-primary)' }}
                                                            />
                                                        </div>
                                                    </Link>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Service Categories (Image 2 reference style) */}
                                <div
                                    className="rounded-2xl p-5 space-y-4"
                                    style={{
                                        backgroundColor: 'rgba(255,255,255,0.04)',
                                        border: '1px solid rgba(255,255,255,0.08)',
                                    }}
                                >
                                    <div className="flex items-center gap-2.5">
                                        <span
                                            className="w-1.5 h-5 rounded-full inline-block"
                                            style={{ backgroundColor: 'var(--color-primary)' }}
                                        />
                                        <h3 className="text-lg font-bold text-white tracking-tight">
                                            Categories
                                        </h3>
                                    </div>

                                    <div className="space-y-2">
                                        {categoryFirstServices.map(({ category, firstService, count }) => {
                                            const isCurrentCategory = service.category === category;
                                            return (
                                                <Link
                                                    key={category}
                                                    to={`/services/${firstService.slug}`}
                                                    className="flex items-center justify-between p-3 rounded-xl transition-all duration-300 group"
                                                    style={{
                                                        backgroundColor: isCurrentCategory ? 'rgba(215,183,94,0.12)' : 'rgba(255,255,255,0.03)',
                                                        border: isCurrentCategory ? '1px solid var(--color-primary)' : '1px solid rgba(255,255,255,0.08)',
                                                    }}
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <div
                                                            className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors"
                                                            style={{
                                                                backgroundColor: isCurrentCategory ? 'var(--color-primary)' : 'rgba(255,255,255,0.08)',
                                                                color: isCurrentCategory ? 'var(--color-dark)' : 'var(--color-primary)',
                                                            }}
                                                        >
                                                            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                                                        </div>
                                                        <span className={`font-semibold text-xs transition-colors ${isCurrentCategory ? 'text-white' : 'text-white/90 group-hover:text-white'}`}>
                                                            {category}
                                                        </span>
                                                    </div>
                                                    <span
                                                        className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                                                        style={{
                                                            backgroundColor: 'rgba(255,255,255,0.08)',
                                                            color: 'rgba(255,255,255,0.7)',
                                                        }}
                                                    >
                                                        {count}
                                                    </span>
                                                </Link>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Desktop: full sticky sidebar */}
                        <div className="hidden lg:block lg:sticky lg:top-32 space-y-6">
                            {/* Booking CTA Card */}
                            <div
                                className="rounded-2xl p-6 md:p-8 space-y-6"
                                style={{
                                    backgroundColor: 'rgba(255,255,255,0.04)',
                                    border: '1px solid rgba(255,255,255,0.08)',
                                }}
                            >
                                <h3 className="text-lg font-semibold text-white">
                                    Ready to Experience?
                                </h3>
                                <p className="text-white/50 text-sm leading-relaxed">
                                    Book our {service.title} and enjoy world-class chauffeur service tailored to your needs.
                                </p>

                                {/* Decorative line */}
                                <div
                                    className="w-12 h-0.5 rounded-full"
                                    style={{ backgroundColor: 'var(--color-primary)' }}
                                />

                                {/* Book Now CTA */}
                                <Link
                                    to="/booking"
                                    onClick={() => Analytics.trackBookingClick('service_page_book_now', { service_title: service.title })}
                                    className="block w-full text-center px-6 py-3.5 rounded-lg font-semibold text-sm uppercase tracking-wider transition-all duration-300"
                                    style={{
                                        backgroundColor: 'var(--color-primary)',
                                        color: 'var(--color-dark)',
                                    }}
                                    onMouseEnter={(e) => {
                                        e.currentTarget.style.backgroundColor = 'var(--color-primary-hover)';
                                        e.currentTarget.style.boxShadow = '0 4px 20px rgba(215,183,94,0.4)';
                                    }}
                                    onMouseLeave={(e) => {
                                        e.currentTarget.style.backgroundColor = 'var(--color-primary)';
                                        e.currentTarget.style.boxShadow = 'none';
                                    }}
                                >
                                    Book Now
                                </Link>

                                {/* Contact info */}
                                <div className="text-center">
                                    <p className="text-white/40 text-xs mb-1">Or call us directly</p>
                                    <a
                                        href="tel:+442034759906"
                                        onClick={() => Analytics.trackCallClick('service_page_phone')}
                                        className="text-sm font-medium transition-colors"
                                        style={{ color: 'var(--color-primary)' }}
                                    >
                                        +44 (0) 203 475 9906
                                    </a>
                                </div>
                            </div>

                            {/* First Service of Each Category Widget (Image 1 reference style) */}
                            {categoryFirstServices.length > 0 && (
                                <div
                                    className="rounded-2xl p-6 space-y-5"
                                    style={{
                                        backgroundColor: 'rgba(255,255,255,0.04)',
                                        border: '1px solid rgba(255,255,255,0.08)',
                                    }}
                                >
                                    <div className="flex items-center gap-2.5">
                                        <span
                                            className="w-1.5 h-6 rounded-full inline-block"
                                            style={{ backgroundColor: 'var(--color-primary)' }}
                                        />
                                        <h3 className="text-xl font-bold text-white tracking-tight">
                                            Latest Services
                                        </h3>
                                    </div>

                                    <div className="space-y-4">
                                        {categoryFirstServices.map(({ category, firstService }) => {
                                            const isCurrent = firstService.slug === service.slug;
                                            return (
                                                <div key={category} className="group">
                                                    <Link
                                                        to={`/services/${firstService.slug}`}
                                                        className="flex items-center gap-3.5"
                                                    >
                                                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden flex-shrink-0 bg-white/5 border border-white/10">
                                                            <img
                                                                src={getImageUrl(firstService.image?.url)}
                                                                alt={firstService.title}
                                                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                            />
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <h4
                                                                className={`font-bold text-sm leading-snug line-clamp-2 transition-colors mb-1 ${
                                                                    isCurrent ? 'text-[var(--color-primary)]' : 'text-white group-hover:text-[var(--color-primary)]'
                                                                }`}
                                                            >
                                                                {firstService.title}
                                                            </h4>
                                                            <p className="text-xs text-white/50 mb-2 font-medium">
                                                                {category}
                                                            </p>
                                                            <div
                                                                className="w-8 h-[3px] rounded-full"
                                                                style={{ backgroundColor: 'var(--color-primary)' }}
                                                            />
                                                        </div>
                                                    </Link>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* Service Categories Widget (Image 2 reference style) */}
                            {categoryFirstServices.length > 0 && (
                                <div
                                    className="rounded-2xl p-6 space-y-5"
                                    style={{
                                        backgroundColor: 'rgba(255,255,255,0.04)',
                                        border: '1px solid rgba(255,255,255,0.08)',
                                    }}
                                >
                                    <div className="flex items-center gap-2.5">
                                        <span
                                            className="w-1.5 h-6 rounded-full inline-block"
                                            style={{ backgroundColor: 'var(--color-primary)' }}
                                        />
                                        <h3 className="text-xl font-bold text-white tracking-tight">
                                            Categories
                                        </h3>
                                    </div>

                                    <div className="space-y-2.5">
                                        {categoryFirstServices.map(({ category, firstService, count }) => {
                                            const isCurrentCategory = service.category === category;
                                            return (
                                                <Link
                                                    key={category}
                                                    to={`/services/${firstService.slug}`}
                                                    className="flex items-center justify-between p-3.5 rounded-xl transition-all duration-300 group"
                                                    style={{
                                                        backgroundColor: isCurrentCategory ? 'rgba(215,183,94,0.12)' : 'rgba(255,255,255,0.03)',
                                                        border: isCurrentCategory ? '1px solid var(--color-primary)' : '1px solid rgba(255,255,255,0.08)',
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        if (!isCurrentCategory) {
                                                            e.currentTarget.style.borderColor = 'rgba(215,183,94,0.5)';
                                                            e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.06)';
                                                        }
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        if (!isCurrentCategory) {
                                                            e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)';
                                                            e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.03)';
                                                        }
                                                    }}
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <div
                                                            className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors"
                                                            style={{
                                                                backgroundColor: isCurrentCategory ? 'var(--color-primary)' : 'rgba(255,255,255,0.08)',
                                                                color: isCurrentCategory ? 'var(--color-dark)' : 'var(--color-primary)',
                                                            }}
                                                        >
                                                            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                                                        </div>
                                                        <span className={`font-semibold text-sm transition-colors ${isCurrentCategory ? 'text-white' : 'text-white/90 group-hover:text-white'}`}>
                                                            {category}
                                                        </span>
                                                    </div>
                                                    <span
                                                        className="px-2.5 py-1 rounded-full text-xs font-semibold"
                                                        style={{
                                                            backgroundColor: 'rgba(255,255,255,0.08)',
                                                            color: 'rgba(255,255,255,0.7)',
                                                        }}
                                                    >
                                                        {count}
                                                    </span>
                                                </Link>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </motion.div>
                </div>
            </div>

            {/* Per-Service FAQ Section — only shown when FAQs exist */}
            {service.faqs && service.faqs.length > 0 && (
                <InlineFAQSection faqs={service.faqs} />
            )}

            {/* Fleet Section — only for Airport Travel */}
            {service.category === 'Airport Travel' && <FleetSection />}

            {/* Bottom CTA Section */}
            <div
                className="py-10 md:py-16"
                style={{
                    background: 'linear-gradient(180deg, var(--color-dark) 0%, rgba(215,183,94,0.05) 50%, var(--color-dark) 100%)',
                }}
            >
                <div className="max-w-3xl mx-auto px-4 md:px-8 text-center">
                    <motion.h2
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        className="text-2xl md:text-3xl font-light text-white mb-4"
                    >
                        Explore More <span className="font-semibold" style={{ color: 'var(--color-primary)' }}>Services</span>
                    </motion.h2>
                    <motion.p
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.1 }}
                        className="text-white/50 mb-8"
                    >
                        Discover our full range of luxury chauffeur services
                    </motion.p>
                    <Link
                        to="/services"
                        className="inline-flex items-center gap-2 px-8 py-3 rounded-lg font-semibold text-sm uppercase tracking-wider transition-all duration-300 border"
                        style={{
                            borderColor: 'var(--color-primary)',
                            color: 'var(--color-primary)',
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = 'var(--color-primary)';
                            e.currentTarget.style.color = 'var(--color-dark)';
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = 'transparent';
                            e.currentTarget.style.color = 'var(--color-primary)';
                        }}
                    >
                        View All Services
                        <ArrowLeft className="w-4 h-4 rotate-180" />
                    </Link>
                </div>
            </div>
        </main>
    );
}

export default ServiceWrapper;
