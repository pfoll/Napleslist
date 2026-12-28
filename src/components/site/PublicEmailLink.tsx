import {
  PUBLIC_CONTACT_EMAIL,
  PUBLIC_CONTACT_MAILTO,
} from "@/lib/public-contact";

export function PublicEmailLink({ className }: { className?: string }) {
  return (
    <a href={PUBLIC_CONTACT_MAILTO} className={className}>
      {PUBLIC_CONTACT_EMAIL}
    </a>
  );
}
