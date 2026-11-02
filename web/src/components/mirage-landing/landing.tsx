"use client";

import {
  type CSSProperties,
  type PointerEvent,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { IconType } from "react-icons";
import { FaLinkedinIn } from "react-icons/fa6";
import {
  LuActivity, LuArrowUpRight, LuBellRing, LuGift,
  LuRadar, LuServer, LuSettings2,
  LuSparkles, LuTerminal, LuUserRound, LuZap,
} from "react-icons/lu";
import { SiDiscord, SiInstagram, SiReddit, SiX, SiYoutube } from "react-icons/si";
import { FeatureArtwork } from "./card-art";
import cardStyles from "./cards.module.css";
import { Bloop, type BloopExpression } from "./components/Bloop";
import "./landing-theme.css";

const columns = [
  {
    title: "Product",
    links: ["Download", "Security", "Support"],
  },
  {
    title: "Resources",
    links: ["Explore", "Learn", "Blog", "Docs", "Taxes"],
  },
  {
    title: "Company",
    links: ["About", "Careers", "Press Kit", "Merch Store"],
  },
  {
    title: "Socials",
    links: ["X.com", "LinkedIn", "Instagram", "Reddit", "YouTube"],
  },
];

const socialIcons: Record<string, IconType> = {
  "X.com": SiX,
  LinkedIn: FaLinkedinIn,
  Instagram: SiInstagram,
  Reddit: SiReddit,
  YouTube: SiYoutube,
};

function SocialBrandIcon({ name }: { name: string }) {
  const Icon = socialIcons[name];
  return Icon ? <Icon aria-hidden="true" className="phantom-social-mark" /> : null;
}

const navItems = [
  { label: "Features", href: "#feature-cards", menu: [{ label: "Get started", href: "#feature-cards" }, { label: "Security", href: "#feature-cards" }, { label: "Selfhost", href: "#feature-cards" }] },
  { label: "Pricing", href: "#pricing", menu: [{ label: "Plus", href: "#pricing" }, { label: "Max", href: "#pricing" }, { label: "Selfhost", href: "#pricing" }] },
  { label: "Blog", href: "#blog" },
  { label: "Terms", href: "#terms", menu: [{ label: "Notice", href: "#terms" }, { label: "Agreement", href: "#terms" }] },
  { label: "Status", href: "#status", menu: [{ label: "Uptime", href: "#status" }, { label: "Sharding", href: "#status" }] },
  { label: "Support", href: "#support" },
];

const heroMessages = [
  "¿Alguien recomienda una optativa?",
  "Busco equipo para el proyecto de programación.",
  "¿Ya salieron los horarios del semestre?",
  "Intercambio libro de cálculo.",
  "¿Qué tal está la clase de bases de datos?",
  "Nos vemos en la biblioteca.",
  "¿Quién va al evento del viernes?",
  "Tengo apuntes de álgebra para compartir.",
];

function MirageMark({ expression = "whisk" }: { expression?: BloopExpression }) {
  return <Bloop className="phantom-mark" expression={expression} compact />;
}

function ArrowUpRightIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path
        d="M7 17 17 7m0 0H9m8 0v8"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.2"
      />
    </svg>
  );
}

function ShuffleIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path
        d="M16 3h5v5M4 20l6.5-6.5M21 3l-7.5 7.5M4 4h2.5c2.2 0 3.7 1 5 3M16 21h5v-5M13.5 13.5l2.2 2.8c.9 1.1 2.1 1.7 3.5 1.7H21"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function ArrowLeftIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path
        d="m15 18-6-6 6-6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.3"
      />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path
        d="m9 18 6-6-6-6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.3"
      />
    </svg>
  );
}

function getStageProgress(value: number, start: number, end: number) {
  return Math.min(1, Math.max(0, (value - start) / (end - start)));
}

function easeOutBack(value: number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;

  return 1 + c3 * Math.pow(value - 1, 3) + c1 * Math.pow(value - 1, 2);
}

function getTitleOpacity(value: number) {
  if (value < 0.34) {
    return getStageProgress(value, 0, 0.34) * 0.09;
  }

  if (value < 0.72) {
    return 0.09 + getStageProgress(value, 0.34, 0.72) * 0.34;
  }

  return 0.43 + getStageProgress(value, 0.72, 1) * 0.57;
}

const tradingCards = [
  { label: "Activity tracker", title: "Know what is happening.", description: "Incoming and outgoing messages, together in one clear feed.", variant: "purple", visual: "activity", icon: LuActivity },
  { label: "Nitro sniper", title: "Never miss the drop.", description: "A dedicated module for the moments that move fast.", variant: "dark", visual: "nitro", icon: LuGift },
  { label: "Smart modules", title: "Catch the right signals.", description: "Keywords, notifications and giveaways, tuned to you.", variant: "cream", visual: "modules", icon: LuBellRing },
  { label: "Profile studio", title: "Make your presence yours.", description: "Shape your RPC, profile and dynamic bio in one place.", variant: "black", visual: "profile", icon: LuUserRound },
  { label: "Stalker", title: "Stay in the loop.", description: "Get notified when a tracked user's activity changes.", variant: "green", visual: "stalker", icon: LuRadar },
  { label: "Useful commands", title: "Answers, one slash away.", description: "Find people, servers, roles, avatars and banners in seconds.", variant: "blue", visual: "commands", icon: LuTerminal },
  { label: "Settings", title: "Your setup. Your rules.", description: "Fine-tune the tools and alerts that matter to you.", variant: "lavender", visual: "settings", icon: LuSettings2 },
] as const;

const pricingPlans = [
  { name: "Plus", line: "A little more room to make Mirage yours.", price: "5.99", icon: LuZap, variant: "plus" },
  { name: "Max", line: "More power for the way you use Mirage.", price: "9.99", icon: LuSparkles, variant: "max" },
  { name: "Selfhost", line: "Your space, your rules.", price: null, icon: LuServer, variant: "selfhost" },
] as const;

function MirageNav({ forceDark = false, onGreen = false }: { forceDark?: boolean; onGreen?: boolean }) {
  const navRef = useRef<HTMLElement | null>(null);
  const itemRefs = useRef<Array<HTMLLIElement | null>>([]);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [menuDirection, setMenuDirection] = useState<"left" | "right" | "none">("none");
  const [menuMetrics, setMenuMetrics] = useState({ height: 0, left: 0, width: 148 });

  const activeItem = activeIndex === null ? null : navItems[activeIndex];
  const activeMenu = activeItem?.menu ?? [];

  function keepOpen() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }

  function scheduleClose() {
    keepOpen();
    closeTimer.current = setTimeout(() => setActiveIndex(null), 110);
  }

  function openMenu(index: number) {
    keepOpen();
    if (!navItems[index].menu) {
      setActiveIndex(null);
      setMenuDirection("none");
      return;
    }

    setMenuDirection(
      activeIndex === null || activeIndex === index
        ? "none"
        : activeIndex < index ? "left" : "right",
    );
    setActiveIndex(index);
  }

  useLayoutEffect(() => {
    if (activeIndex === null || !navRef.current) return;
    const activeElement = itemRefs.current[activeIndex];
    if (!activeElement) return;

    const navRect = navRef.current.getBoundingClientRect();
    const itemRect = activeElement.getBoundingClientRect();
    setMenuMetrics({
      height: activeMenu.length * 37 + 24,
      left: itemRect.left - navRect.left + itemRect.width / 2,
      width: Math.max(148, Math.min(220, (activeItem?.label.length ?? 0) * 12 + 112)),
    });
  }, [activeIndex, activeItem?.label, activeMenu.length]);

  useEffect(() => () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);

  return (
    <header
      className="phantom-pill-header"
      data-theme={forceDark ? "dark" : "light"}
      data-green={onGreen ? "true" : "false"}
    >
      <div className="phantom-header-bar">
        <a className="phantom-brand" href="#">
          <MirageMark />
          <span>mirage</span>
        </a>

        <nav
          aria-label="Primary"
          className="phantom-pill-nav"
          onMouseEnter={keepOpen}
          onMouseLeave={scheduleClose}
          ref={navRef}
        >
          <ul>
            {navItems.map((item, index) => (
              <li
                className="phantom-pill-item"
                key={item.label}
                onFocus={() => openMenu(index)}
                onMouseEnter={() => openMenu(index)}
                ref={(node) => { itemRefs.current[index] = node; }}
              >
                <a
                  aria-expanded={activeIndex === index}
                  className="phantom-pill-link"
                  href={item.href}
                  onClick={(event) => {
                    if (item.menu) {
                      event.preventDefault();
                      openMenu(index);
                    } else {
                      setActiveIndex(null);
                    }
                  }}
                >
                  <span>{item.label}</span>
                  {item.menu && (
                    <span className="phantom-chevron" aria-hidden="true">
                      <svg fill="none" viewBox="0 0 24 24"><path d="M20 9L12 17L4 9" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></svg>
                    </span>
                  )}
                </a>
              </li>
            ))}
          </ul>

          <div
            className="phantom-pill-menu"
            data-direction={menuDirection}
            data-open={activeMenu.length > 0}
            onMouseEnter={keepOpen}
            style={{
              height: `${menuMetrics.height}px`,
              left: `${menuMetrics.left}px`,
              width: `${menuMetrics.width}px`,
            }}
          >
            <div className="phantom-pill-menu-content" key={activeItem?.label}>
              {activeMenu.map((link) => (
                <a href={link.href} key={link.label} onClick={() => setActiveIndex(null)}>{link.label}</a>
              ))}
            </div>
          </div>
        </nav>

        <div className="phantom-header-actions">
          <a aria-label="Login with Discord" className="phantom-discord-button" href={new URL('/auth/discord', process.env.NEXT_PUBLIC_DASHBOARD_URL ?? "http://localhost:3001").href}>
            <span aria-hidden="true" className="discord-particles"><i /><i /><i /><i /><i /></span>
            <span className="discord-button-content">
              <SiDiscord aria-hidden="true" className="discord-clyde" />
              <span className="discord-login-label">Login with</span>
              <span aria-hidden="true" className="discord-wordmark" />
            </span>
          </a>
        </div>
      </div>
    </header>
  );
}

function TradingToolsReveal({
  heroCardRef,
}: {
  heroCardRef: RefObject<HTMLDivElement | null>;
}) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    let frame = 0;

    function updateProgress() {
      frame = 0;

      if (!heroCardRef.current || !sectionRef.current) {
        return;
      }

      const heroRect = heroCardRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const nextProgress = Math.min(
        3,
        Math.max(
          0,
          (viewportHeight * 0.77 - heroRect.bottom) / (viewportHeight * 0.36),
        ),
      );

      setScrollProgress(Number(nextProgress.toFixed(3)));
    }

    function requestUpdate() {
      if (frame) {
        return;
      }

      frame = window.requestAnimationFrame(updateProgress);
    }

    updateProgress();
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);

    return () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
      }

      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", requestUpdate);
    };
  }, [heroCardRef]);

  const titleProgress = getStageProgress(scrollProgress, 0.12, 1.05);
  const buttonProgress = getStageProgress(scrollProgress, 0.3, 1.22);
  const revealStyle = {
    "--tools-copy-y": `${-110 + getStageProgress(scrollProgress, 0, 1) * 80}px`,
    "--tools-button-opacity": buttonProgress,
    "--tools-button-scale": 0.96 + buttonProgress * 0.04,
    "--tools-button-y": `${(1 - buttonProgress) * 8}px`,
    "--tools-title-opacity": getTitleOpacity(Math.sqrt(titleProgress)),
    "--tools-title-scale": 0.9 + titleProgress * 0.1,
    "--tools-title-y": `${(1 - titleProgress) * 8}px`,
  } as CSSProperties;

  return (
    <section className="phantom-tools-section" id="features" ref={sectionRef} style={revealStyle}>
      <div className="phantom-tools-sticky">
        <div className="phantom-tools-copy">
          <h2>
            <span className="phantom-tools-line phantom-tools-line-one">
              The best tools
            </span>
            <span className="phantom-tools-line phantom-tools-line-two">
              <span>for our</span>
              <MirageMark expression="playful" />
              <span>users</span>
            </span>
          </h2>

          <a className="phantom-tools-link" href="#">
            See more
            <ArrowUpRightIcon />
          </a>
        </div>

      </div>
    </section>
  );
}

function handleDirectionalBounce(event: PointerEvent<HTMLElement>) {
  const card = event.currentTarget;
  if (event.buttons || card.classList.contains("is-hover-bouncing")) return;
  const rect = card.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width - 0.5;
  const y = (event.clientY - rect.top) / rect.height - 0.5;
  let hoverX = x < -0.18 ? 12 : x > 0.18 ? -12 : 0;
  let hoverY = y < -0.18 ? 12 : y > 0.18 ? -12 : 0;

  if (hoverX !== 0 && hoverY === 0) hoverY = 4;

  if (hoverX === 0 && hoverY === 0) {
    if (Math.abs(x) > Math.abs(y)) {
      hoverX = x < 0 ? 12 : -12;
      hoverY = 4;
    } else {
      hoverY = y < 0 ? 12 : -12;
    }
  }

  card.style.setProperty("--card-hover-x", `${hoverX}px`);
  card.style.setProperty("--card-hover-y", `${hoverY}px`);
  card.classList.add("is-hover-bouncing");
}

function handleBounceEnd(event: React.AnimationEvent<HTMLElement>) {
  if (event.animationName === "phantom-card-direction-bounce") {
    event.currentTarget.classList.remove("is-hover-bouncing");
  }
}

function TradingCardsSection({
  cardsWindowRef,
  cardsSectionRef,
  isDark,
}: {
  cardsWindowRef: RefObject<HTMLDivElement | null>;
  cardsSectionRef: RefObject<HTMLElement | null>;
  isDark: boolean;
}) {
  const dragStartX = useRef(0);
  const dragStartY = useRef(0);
  const lastDragY = useRef(0);
  const dragAxis = useRef<"horizontal" | "vertical" | null>(null);
  const dragSamples = useRef<Array<{ x: number; time: number }>>([]);
  const hasOpenedCards = useRef(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [openProgress, setOpenProgress] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(1440);

  useEffect(() => {
    let frame = 0;

    function updateCardsProgress() {
      frame = 0;

      if (!cardsSectionRef.current) {
        return;
      }

      const rect = cardsSectionRef.current.getBoundingClientRect();
      const nextProgress = Math.min(
        1,
        Math.max(0, (window.innerHeight * 0.42 - rect.top) / (window.innerHeight * 0.36)),
      );
      if (nextProgress >= 0.98) {
        hasOpenedCards.current = true;
      }

      setViewportWidth(window.innerWidth);
      setOpenProgress(hasOpenedCards.current ? 1 : Number(nextProgress.toFixed(3)));
    }

    function requestUpdate() {
      if (frame) {
        return;
      }

      frame = window.requestAnimationFrame(updateCardsProgress);
    }

    updateCardsProgress();
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);

    return () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
      }

      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", requestUpdate);
    };
  }, [cardsSectionRef]);

  function moveCards(direction: -1 | 1) {
    setActiveIndex((currentIndex) =>
      Math.min(tradingCards.length - 1, Math.max(0, currentIndex + direction)),
    );
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    dragStartX.current = event.clientX;
    dragStartY.current = event.clientY;
    lastDragY.current = event.clientY;
    dragAxis.current = null;
    dragSamples.current = [{ x: event.clientX, time: performance.now() }];
    setDragOffset(0);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
      return;
    }

    const deltaX = event.clientX - dragStartX.current;
    const deltaY = event.clientY - dragStartY.current;

    if (!dragAxis.current) {
      if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < 6) return;
      dragAxis.current = Math.abs(deltaY) > Math.abs(deltaX) ? "vertical" : "horizontal";
      setIsDragging(dragAxis.current === "horizontal");
    }

    if (dragAxis.current === "vertical") {
      if (event.pointerType === "mouse") window.scrollBy(0, lastDragY.current - event.clientY);
      lastDragY.current = event.clientY;
      return;
    }

    const now = performance.now();
    dragSamples.current.push({ x: event.clientX, time: now });
    dragSamples.current = dragSamples.current.filter((sample) => now - sample.time <= 120);

    const cardStep = window.innerWidth <= 900 ? 300 : 500;
    const minOffset = -(tradingCards.length - 1 - activeIndex) * cardStep;
    const maxOffset = activeIndex * cardStep;
    setDragOffset(Math.max(minOffset, Math.min(maxOffset, deltaX)));
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
      return;
    }

    const finalOffset = event.clientX - dragStartX.current;
    const wasHorizontal = dragAxis.current === "horizontal";
    const now = performance.now();
    const samples = dragSamples.current;
    const firstSample = samples[0];
    const lastSample = samples[samples.length - 1];
    const velocity = lastSample && firstSample && now - lastSample.time < 80
      ? (lastSample.x - firstSample.x) / Math.max(1, lastSample.time - firstSample.time)
      : 0;
    dragAxis.current = null;
    dragSamples.current = [];
    event.currentTarget.releasePointerCapture(event.pointerId);
    setIsDragging(false);
    setDragOffset(0);

    if (wasHorizontal) {
      const cardStep = window.innerWidth <= 900 ? 300 : 500;
      const momentum = Math.max(-cardStep * 1.75, Math.min(cardStep * 1.75, velocity * 220));
      const projectedOffset = finalOffset + momentum;
      if (Math.abs(projectedOffset) >= 64) {
        const cardsMoved = Math.max(1, Math.round(Math.abs(projectedOffset) / cardStep));
        setActiveIndex((index) =>
          Math.max(0, Math.min(tradingCards.length - 1, index + Math.sign(-projectedOffset) * cardsMoved)),
        );
      }
    }
  }

  function handlePointerCancel(event: PointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragAxis.current = null;
    dragSamples.current = [];
    setIsDragging(false);
    setDragOffset(0);
  }

  const isMobile = viewportWidth <= 900;
  const cardWidth = isMobile ? 282 : 468;
  const cardGap = isMobile ? 18 : 32;
  const railPadding = isMobile ? 12 : 220;
  const cardStep = cardWidth + cardGap;
  const firstFinalCenter = railPadding + cardWidth / 2;
  const stackCenter = viewportWidth / 2;
  const closedProgress = Math.max(0, 1 - easeOutBack(openProgress));
  const carouselReady = openProgress > 0.55 ? 1 : openProgress / 0.55;
  const carouselOffset = (-activeIndex * cardStep + dragOffset) * carouselReady;

  return (
    <section
      className="phantom-trading-cards-section"
      data-theme={isDark ? "dark" : "light"}
      id="feature-cards"
      ref={cardsSectionRef}
      style={
        {
          "--cards-open": openProgress,
          "--rail-x": `${carouselOffset}px`,
        } as CSSProperties
      }
    >
      <div className="phantom-cards-sticky">
        <div className="phantom-cards-controls">
          <div className="phantom-tools-chip">
            <ShuffleIcon />
            <span>Features</span>
          </div>

          <div className="phantom-tools-arrows">
            <button
              aria-label="Previous card"
              disabled={activeIndex === 0}
              onClick={() => moveCards(-1)}
              type="button"
            >
              <ArrowLeftIcon />
            </button>
            <button
              aria-label="Next card"
              disabled={activeIndex === tradingCards.length - 1}
              onClick={() => moveCards(1)}
              type="button"
            >
              <ArrowRightIcon />
            </button>
          </div>
        </div>

        <div
          className="phantom-trading-window"
          data-dragging={isDragging}
          onPointerCancel={handlePointerCancel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          ref={cardsWindowRef}
        >
          <div className="phantom-trading-rail">
            {tradingCards.map((card, index) => {
              const stackX =
                (stackCenter + index * (isMobile ? 12 : 24) -
                  (firstFinalCenter + index * cardStep)) *
                closedProgress;
              const stackY = -Math.min(index, 5) * (isMobile ? 5 : 7) * closedProgress;
              const stackScale = 1 - Math.min(index, 5) * 0.025 * closedProgress;
              const stackRotate = Math.min(index, 5) * 1.25 * closedProgress;

              return (
                <div
                  className="phantom-feature-card-shell"
                  key={card.title}
                  style={
                    {
                      "--card-stack-rotate": `${stackRotate}deg`,
                      "--card-stack-scale": stackScale,
                      "--card-stack-x": `${stackX}px`,
                      "--card-stack-y": `${stackY}px`,
                      zIndex: tradingCards.length - index,
                    } as CSSProperties
                  }
                >
                  <article
                    className={`phantom-feature-card ${cardStyles.card}`}
                    data-art={card.visual}
                    onAnimationEnd={handleBounceEnd}
                    onPointerEnter={handleDirectionalBounce}
                    style={
                      {
                        "--card-hover-x": "0px",
                        "--card-hover-y": "0px",
                      } as CSSProperties
                    }
                  >
                    <div className={cardStyles.copy}>
                      <span className={cardStyles.eyebrow}><card.icon aria-hidden="true" />{card.label}</span>
                      <h3>{card.title}</h3>
                      <p>{card.description}</p>
                    </div>
                    <FeatureArtwork visual={card.visual} />
                  </article>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function SecurityRevealSection({
  cardsWindowRef,
  isDark,
}: {
  cardsWindowRef: RefObject<HTMLDivElement | null>;
  isDark: boolean;
}) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    let frame = 0;

    function updateProgress() {
      frame = 0;

      if (!cardsWindowRef.current || !sectionRef.current) {
        return;
      }

      const cardsRect = cardsWindowRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const nextProgress = Math.min(
        3,
        Math.max(
          0,
          (viewportHeight * 0.77 - cardsRect.bottom) / (viewportHeight * 0.36),
        ),
      );

      setScrollProgress(Number(nextProgress.toFixed(3)));
    }

    function requestUpdate() {
      if (frame) {
        return;
      }

      frame = window.requestAnimationFrame(updateProgress);
    }

    updateProgress();
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);

    return () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
      }

      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", requestUpdate);
    };
  }, [cardsWindowRef]);

  const titleProgress = getStageProgress(scrollProgress, 0.12, 1.05);
  const buttonProgress = getStageProgress(scrollProgress, 0.3, 1.22);
  const settleProgress = getStageProgress(scrollProgress, 0, 1);
  const revealStyle = {
    "--security-copy-y": `${-180 + 52 * settleProgress + 128 * settleProgress * settleProgress}px`,
    "--security-button-opacity": buttonProgress,
    "--security-button-scale": 0.96 + buttonProgress * 0.04,
    "--security-button-y": `${(1 - buttonProgress) * 8}px`,
    "--security-title-opacity": getTitleOpacity(Math.sqrt(titleProgress)),
    "--security-title-scale": 0.9 + titleProgress * 0.1,
    "--security-title-y": `${(1 - titleProgress) * 8}px`,
  } as CSSProperties;

  return (
    <section className="phantom-security-section" data-theme={isDark ? "dark" : "light"} id="benefits" ref={sectionRef} style={revealStyle}>
      <div className="phantom-security-sticky">
        <div className="phantom-security-copy">
          <h2>
            <span>The best prices</span>
            <span className="phantom-security-line">
              <span>on the</span>
              <MirageMark expression="playful" />
              <span>market</span>
            </span>
          </h2>

          <a className="phantom-security-link" href="#">
            See more
            <ArrowUpRightIcon />
          </a>
        </div>
      </div>
    </section>
  );
}

function PricingSection({ isLight }: { isLight: boolean }) {
  return (
    <section className="phantom-pricing-section" data-theme={isLight ? "light" : "dark"} id="pricing">
      <div className="phantom-pricing-inner">
        <div className="phantom-pricing-heading">
          <p>Pricing</p>
          <h2>Find your fit.</h2>
        </div>
        <div className="phantom-pricing-grid">
          {pricingPlans.map((plan) => (
            <article
              className={`phantom-feature-card ${cardStyles.plan}`}
              data-plan={plan.variant}
              key={plan.name}
              onAnimationEnd={handleBounceEnd}
              onPointerEnter={handleDirectionalBounce}
            >
              <div className={cardStyles.planTop}>
                <span><MirageMark /> mirage</span>
                <small>{plan.price ? "MEMBERSHIP" : "SELF-MANAGED"}</small>
              </div>
              <div>
                <h3>{plan.name}</h3>
                <p>{plan.line}</p>
              </div>
              <div className={cardStyles.planArt} aria-hidden="true">
                {plan.variant === "plus" ? <span className={cardStyles.plusEmblem}><i /><b /></span> : plan.variant === "max" ? <span className={cardStyles.maxEmblem}><MirageMark /></span> : <span className={cardStyles.hostEmblem}><i /><i /><i /></span>}
              </div>
              {plan.price ? <div className={cardStyles.planPrice}><strong><span>$</span>{plan.price}</strong><small>per month</small></div> : <div className={cardStyles.planSoon}><strong>Coming soon</strong><small>Made for your own setup.</small></div>}
              <div className={cardStyles.planBottom}>
                {plan.price ? <a href={process.env.NEXT_PUBLIC_DASHBOARD_URL ?? "http://localhost:3001/dashboard"} aria-label={`Open dashboard for ${plan.name}`}><SiDiscord /> Get {plan.name} <LuArrowUpRight /></a> : <span>On the way <LuTerminal /></span>}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalRevealSection({
  introRef,
  isLight,
}: {
  introRef: RefObject<HTMLParagraphElement | null>;
  isLight: boolean;
}) {
  return (
    <section className="phantom-final-section" data-theme={isLight ? "light" : "dark"} id="get-started">
      <div className="phantom-final-copy">
        <p ref={introRef}>Trusted by a big community of active users.</p>
        <h2>
          <span>Get started.</span>
          <span className="phantom-final-line"><span>Get</span><MirageMark expression="playful" /><span>Mirage.</span></span>
        </h2>
        <a href="#">
          Get Mirage
          <LuArrowUpRight aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}

export default function Home() {
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const heroCardRef = useRef<HTMLDivElement | null>(null);
  const cardsWindowRef = useRef<HTMLDivElement | null>(null);
  const cardsSectionRef = useRef<HTMLElement | null>(null);
  const finalIntroRef = useRef<HTMLParagraphElement | null>(null);
  const [cardsDark, setCardsDark] = useState(false);
  const [pricingLight, setPricingLight] = useState(false);
  const [heroProgress, setHeroProgress] = useState(0);

  useEffect(() => {
    let frame = 0;

    function updateHero() {
      frame = 0;
      const section = heroSectionRef.current;
      const card = heroCardRef.current;
      if (!section || !card) return;

      const sectionRect = section.getBoundingClientRect();
      const cardTop = Number.parseFloat(window.getComputedStyle(card).top) || 0;
      const travel = Math.max(1, sectionRect.height - card.offsetHeight - cardTop);
      const nextProgress = Math.min(1, Math.max(0, -sectionRect.top / travel));
      setHeroProgress((current) => Math.abs(current - nextProgress) < 0.002 ? current : nextProgress);
    }

    function requestUpdate() {
      if (!frame) frame = window.requestAnimationFrame(updateHero);
    }

    updateHero();
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", requestUpdate);
    };
  }, []);

  useEffect(() => {
    let frame = 0;

    function updateTheme() {
      frame = 0;
      const cardsRect = cardsSectionRef.current?.getBoundingClientRect();
      const finalIntroRect = finalIntroRef.current?.getBoundingClientRect();
      const nextCardsDark = Boolean(cardsRect && -cardsRect.top >= window.innerHeight * 0.18);
      const nextPricingLight = Boolean(finalIntroRect && finalIntroRect.top <= window.innerHeight - 12);
      setCardsDark((current) => current === nextCardsDark ? current : nextCardsDark);
      setPricingLight((current) => current === nextPricingLight ? current : nextPricingLight);
    }

    function requestUpdate() {
      if (frame) return;
      frame = window.requestAnimationFrame(updateTheme);
    }

    updateTheme();
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", requestUpdate);
    };
  }, []);

  const isDark = cardsDark && !pricingLight;

  return (
    <main className="phantom-page" data-theme={isDark ? "dark" : "light"}>
      <MirageNav forceDark={isDark} onGreen={pricingLight} />

      <section className="phantom-hero-section" ref={heroSectionRef}>
        <div className="phantom-hero-card" ref={heroCardRef}>
          <div className="phantom-hero-copy">
            <h1>¿Qué está pasando en la UABC?</h1>
          </div>
          <div className="phantom-hero-messages" aria-label="Ejemplos de conversaciones de la comunidad">
            {heroMessages.map((message, index) => {
              const progress = getStageProgress(heroProgress, 0.07 + index * 0.105, 0.21 + index * 0.105);
              return (
                <div
                  className={`phantom-hero-message phantom-hero-message-${index + 1}`}
                  key={message}
                  style={{ opacity: progress, transform: `translateY(${(1 - progress) * 20}px) scale(${0.96 + progress * 0.04})` }}
                >
                  {message}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <TradingToolsReveal heroCardRef={heroCardRef} />

      <TradingCardsSection
        cardsWindowRef={cardsWindowRef}
        cardsSectionRef={cardsSectionRef}
        isDark={isDark}
      />

      <SecurityRevealSection cardsWindowRef={cardsWindowRef} isDark={isDark} />
      <PricingSection isLight={pricingLight} />
      <FinalRevealSection introRef={finalIntroRef} isLight={pricingLight} />

      <section className="phantom-footer-shell">
        <div className="phantom-card">
          <div className="phantom-logo-slot" role="img" aria-label="Mirage">
            <MirageMark />
          </div>

          <form className="phantom-newsletter">
            <input
              aria-label="Email"
              className="phantom-email"
              placeholder="Enter your email"
              suppressHydrationWarning
              type="email"
            />
            <div className="phantom-newsletter-row">
              <p>Sign up for our newsletter and join the growing Mirage community.</p>
              <button type="button">Sign up</button>
            </div>
          </form>

          <nav className="phantom-columns" aria-label="Footer">
            {columns.map((column) => (
              <div className="phantom-column" key={column.title}>
                <h2>{column.title}</h2>
                <ul>
                  {column.links.map((link) => (
                    <li key={link}>
                      <a
                        href="#"
                        id={link === "Blog" || link === "Support" ? link.toLowerCase() : undefined}
                      >
                        {column.title === "Socials" && <SocialBrandIcon name={link} />}
                        {link}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          <a className="phantom-status" href="#" id="status">
            <span />
            Operational
          </a>
        </div>

        <div className="phantom-legal">
          <p>{"\u00A9 Mirage 2026"}</p>
          <div>
            <a href="#" id="terms">Terms</a>
            <a href="#">Privacy</a>
            <button type="button">Cookie Preferences</button>
          </div>
        </div>
      </section>
    </main>
  );
}
