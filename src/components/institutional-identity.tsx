import Image from "next/image";
import { publicAsset, type Institution } from "@/modules/settings/institution";

export function BrandName({ name, logo }: { name: string; logo?: string }) {
  return (
    <span className="wordmark brand-name">
      {logo && <Image src={logo} width={40} height={40} alt="" unoptimized />}
      <span>{name}</span>
    </span>
  );
}

export function InstitutionalFooter({ settings }: { settings: Institution }) {
  const { footerText, contactEmail, contactPhone, contactAddress, officialUrl, socialLinks, legalLinks } = settings;
  if (!footerText && !contactEmail && !contactPhone && !contactAddress && !officialUrl
      && !socialLinks.length && !legalLinks.length) return null;
  return (
    <footer className="institution-footer">
      {footerText && <p>{footerText}</p>}
      {(contactEmail || contactPhone || contactAddress) && (
        <address>
          {contactEmail && <a href={"mailto:" + contactEmail}>{contactEmail}</a>}
          {contactPhone && <a href={"tel:" + contactPhone.replace(/[(). -]/g, "")}>{contactPhone}</a>}
          {contactAddress && <span>{contactAddress}</span>}
        </address>
      )}
      {(officialUrl || socialLinks.length > 0 || legalLinks.length > 0) && (
        <nav aria-label="Enlaces institucionales">
          {officialUrl && <a href={officialUrl}>Página oficial</a>}
          {[...socialLinks, ...legalLinks].map(({ label, url }, index) => <a key={index} href={url}>{label}</a>)}
        </nav>
      )}
    </footer>
  );
}

export function WelcomeImage({ id }: { id: string | null }) {
  const src = publicAsset(id);
  return src && <Image src={src} alt="" fill sizes="(max-width: 650px) 100vw, 55vw" className="institution-image" unoptimized />;
}
