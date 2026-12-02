import { shopServiceIcon, type ShopIcon } from "@/app/_lib/shopServiceCatalog";
import type { ShopService, ShopTheme } from "@/app/_lib/userBrandShop";
import { SHOP_CSS } from "./shopStyles";

export type ShopViewProps = {
  theme?: ShopTheme;
  name: string;
  tagline: string;
  about: string;
  hours: string;
  offText?: string;
  services: ShopService[];
  phone: string;
  wa: string;
  email: string;
  address: string;
  website: string;
  logoUrl: string;
  accent: string;
  onAccent: string;
  footerText: string;
  showCredit: boolean;
};

const ICONS: Record<ShopIcon, string> = {
  copy: "M7 8V3h10v5M7 17H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-3M7 14h10v7H7z",
  photo: "M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 17a3.5 3.5 0 1 0 0-7 3.500 3.500 0 0 0 0 7z",
  card: "M3 5h18v14H3zM8.500 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.500 16c.5-3 5.500-3 6 0M14 9h4M14 13h4",
  scan: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M3 12h18",
  online: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  type: "M5 3h10l4 4v14H5zM15 3v4h4M8 12h8M8 16h5",
  design: "M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3",
  money: "M3 7h18v10H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 10v4M18 10v4",
  mobile: "M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2",
  bind: "M7 3h12v18H7zM4 6h5M4 10h5M4 14h5M4 18h5",
  other: "M5 13l4 4L19 7",
};

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const PIN = "M12 21s7-6.200 7-11.500a7 7 0 1 0-14 0C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z";
const PHONE = "M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z";
const MAIL = "M3 6h18v12H3zM3 7l9 7 9-7";
const CLOCK = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2";

function Spark() {
  return (
    <svg className="sp-spark" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />
    </svg>
  );
}

/** The shop counter: printer with a page coming out, photo strip and an ID card. */
function CounterArt() {
  return (
    <svg className="sp-art" viewBox="0 0 440 340" aria-hidden="true">
      <circle cx="232" cy="164" r="150" fill="#fff" opacity=".12" />
      <g transform="rotate(-9 82 112)">
        <rect x="44" y="36" width="76" height="168" rx="8" fill="#fff" />
        {[46, 98, 150].map((y) => (
          <g key={y}>
            <rect x="52" y={y} width="60" height="46" rx="4" fill="#cfe3ff" />
            <circle cx="82" cy={y + 18} r="10" fill="#14213d" />
            <path d={`M62 ${y + 46}c2-22 38-22 40 0z`} fill="#14213d" />
          </g>
        ))}
      </g>
      <rect x="160" y="48" width="150" height="112" rx="8" fill="#fff" />
      <path d="M180 76h110M180 96h110M180 116h72" stroke="#b9c4d6" strokeWidth="8" strokeLinecap="round" />
      <rect x="112" y="142" width="246" height="112" rx="20" fill="#14213d" />
      <rect x="140" y="158" width="190" height="12" rx="6" fill="#000" opacity=".45" />
      <circle cx="326" cy="196" r="7" fill="#ffc145" />
      <circle cx="304" cy="196" r="7" fill="#4ade80" />
      <path d="M154 216h162l14 86H140z" fill="#fff" />
      <rect x="168" y="232" width="62" height="46" rx="4" fill="#ffc145" />
      <path d="M244 238h56M244 254h56M244 270h34M170 290h128" stroke="#b9c4d6" strokeWidth="7" strokeLinecap="round" />
      <g transform="rotate(8 362 280)">
        <rect x="304" y="244" width="120" height="78" rx="10" fill="#ffc145" />
        <rect x="316" y="258" width="34" height="40" rx="5" fill="#fff" />
        <path d="M362 264h48M362 278h48M362 292h30" stroke="#14213d" strokeWidth="6" strokeLinecap="round" />
      </g>
      <path d="M40 270l8 16 16 8-16 8-8 16-8-16-16-8 16-8zM384 56l6 12 12 6-12 6-6 12-6-12-12-6 12-6z" fill="#ffc145" />
    </svg>
  );
}

export default function ShopView(props: ShopViewProps) {
  const { name, tagline, about, hours, services, phone, wa, email, address, website, logoUrl, accent, onAccent, offText = "" } = props;
  const tel = phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : "";
  const waLink = (text?: string) => `https://wa.me/${wa}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
  const mapUrl = address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : "";
  const hasContact = Boolean(phone || email || address || website || hours || offText);

  const actions = (
    <>
      {wa ? <a className="sp-btn sp-btn-wa" href={waLink()} target="_blank" rel="noopener noreferrer"><Icon d="M4 20l1.500-4.500A8 8 0 1 1 8.500 18.500zM9 10h6M9 13h4" />WhatsApp করুন</a> : null}
      {phone ? <a className="sp-btn sp-btn-call" href={tel}><Icon d={PHONE} />ফোন করুন</a> : null}
    </>
  );

  return (
    <main className="shop-page" data-theme={props.theme || "color"} lang="bn" style={{ "--sp-accent": accent, "--sp-on": onAccent } as React.CSSProperties}>
      <style dangerouslySetInnerHTML={{ __html: SHOP_CSS }} />

      <header className="sp-hero">
        <div className="sp-wrap">
          <nav className="sp-top">
            <span className="sp-brand">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoUrl} alt="" referrerPolicy="no-referrer" />
              ) : (
                <b aria-hidden="true">{Array.from(name)[0]?.toUpperCase()}</b>
              )}
              <span>{name}</span>
            </span>
            <span className="sp-links">
              {services.length ? <a href="#services">সার্ভিস</a> : null}
              {about ? <a href="#about">আমাদের সম্পর্কে</a> : null}
              {hasContact ? <a href="#contact">যোগাযোগ</a> : null}
            </span>
          </nav>
          <div className="sp-hero-grid">
            <div>
              <h1>{name}</h1>
              {tagline ? <p className="sp-tagline">{tagline}</p> : null}
              {hours || offText ? (
                <p className="sp-hours">
                  <Icon d={CLOCK} />
                  {hours ? <span>{hours}</span> : null}
                  {offText ? <b className="sp-off">{offText}</b> : null}
                </p>
              ) : null}
              <div className="sp-actions">{actions}</div>
              {address ? <a className="sp-where" href={mapUrl} target="_blank" rel="noopener noreferrer"><Icon d={PIN} />{address}</a> : null}
            </div>
            <CounterArt />
          </div>
        </div>
        <svg className="sp-wave" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 40C240 100 480 0 760 34s480 60 680 6v50H0z" />
        </svg>
      </header>

      {services.length ? (
        <section id="services" className="sp-section">
          <div className="sp-wrap">
            <h2>আমাদের সার্ভিস</h2>
            <p className="sp-sub">যে কাজটি দরকার, বেছে নিয়ে যোগাযোগ করুন।</p>
            <ul className="sp-services">
              {services.map((service, index) => (
                <li key={`${service.name}-${index}`}>
                  <span className="sp-icon"><Icon d={ICONS[shopServiceIcon(service.name)]} /></span>
                  <h3>{service.name}</h3>
                  <div className="sp-card-foot">
                    {service.price ? <strong>{service.price}</strong> : <span>দাম জেনে নিন</span>}
                    {wa ? (
                      <a href={waLink(`আমি "${service.name}" সার্ভিসটি সম্পর্কে জানতে চাই।`)} target="_blank" rel="noopener noreferrer" aria-label={`${service.name} সম্পর্কে WhatsApp করুন`}>জিজ্ঞেস করুন</a>
                    ) : phone ? <a href={tel}>ফোন করুন</a> : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {about ? (
        <section id="about" className="sp-section sp-about">
          <div className="sp-wrap">
            <span className="sp-about-icon"><Icon d="M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20c0-7 12-7 12 0M16 5a3 3 0 0 1 0 6M18 15c2 1 3 2.500 3 5" /></span>
            <h2>আমাদের সম্পর্কে</h2>
            <p>{about}</p>
          </div>
        </section>
      ) : null}

      {hasContact ? (
        <section id="contact" className="sp-section sp-contact">
          <div className="sp-wrap">
            <h2>যোগাযোগ করুন</h2>
            <dl>
              {phone ? <div><Icon d={PHONE} /><dt>ফোন</dt><dd><a href={tel}>{phone}</a></dd></div> : null}
              {address ? <div><Icon d={PIN} /><dt>ঠিকানা</dt><dd><a href={mapUrl} target="_blank" rel="noopener noreferrer">{address}</a></dd></div> : null}
              {hours || offText ? (
                <div>
                  <Icon d={CLOCK} />
                  <dt>{hours ? "খোলার সময়" : "সাপ্তাহিক ছুটি"}</dt>
                  {hours ? <dd>{hours}</dd> : null}
                  {offText ? <dd className="sp-off-line">{offText}</dd> : null}
                </div>
              ) : null}
              {email ? <div><Icon d={MAIL} /><dt>ইমেইল</dt><dd><a href={`mailto:${email}`}>{email}</a></dd></div> : null}
              {website ? <div><Icon d={ICONS.online} /><dt>ওয়েবসাইট</dt><dd><a href={website} target="_blank" rel="noopener noreferrer nofollow">{website.replace(/^https?:\/\//, "").replace(/\/$/, "")}</a></dd></div> : null}
            </dl>
            {mapUrl ? <a className="sp-btn sp-btn-map" href={mapUrl} target="_blank" rel="noopener noreferrer"><Icon d={PIN} />ম্যাপে লোকেশন দেখুন</a> : null}
          </div>
        </section>
      ) : null}

      <footer className="sp-footer">
        <svg className="sp-footer-wave" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 0h1440v18c-220 44-470 40-720 18S230 2 0 40z" />
        </svg>
        {props.footerText ? (
          <p className="sp-footer-text">
            <Spark />
            <span>{props.footerText}</span>
            <Spark />
          </p>
        ) : null}
        <p className="sp-footer-meta">
          <span>© {new Date().getFullYear()} {name}</span>
          {props.showCredit ? <span>Powered by Seba Lagbe</span> : null}
        </p>
      </footer>

      {wa || phone ? <div className="sp-mobile-bar">{actions}</div> : null}
    </main>
  );
}
