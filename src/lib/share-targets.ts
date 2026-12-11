/** The networks the Share menu links to, as plain share URLs: no third-party scripts. */

export type ShareTargetId =
  "whatsapp" | "facebook" | "x" | "reddit" | "email" | "telegram" | "pinterest" | "sms";

export interface ShareTarget {
  id: ShareTargetId;
  label: string;
  href: string;
  /** mailto: and sms: hand off to an app instead of opening a tab. */
  external: boolean;
}

export interface ShareContent {
  url: string;
  /** A short title, e.g. for an email subject or a Reddit post. */
  title: string;
  /** The message that goes with the link. */
  text: string;
}

export function shareTargets({ url, title, text }: ShareContent): ShareTarget[] {
  const e = encodeURIComponent;
  const withUrl = `${text} ${url}`;
  return [
    { id: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${e(withUrl)}`, external: true },
    {
      id: "facebook",
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${e(url)}`,
      external: true,
    },
    { id: "x", label: "X", href: `https://x.com/intent/post?text=${e(text)}&url=${e(url)}`, external: true },
    {
      id: "reddit",
      label: "Reddit",
      href: `https://www.reddit.com/submit?url=${e(url)}&title=${e(title)}`,
      external: true,
    },
    {
      id: "email",
      label: "Email",
      href: `mailto:?subject=${e(title)}&body=${e(`${text}\n\n${url}`)}`,
      external: false,
    },
    {
      id: "telegram",
      label: "Telegram",
      href: `https://t.me/share/url?url=${e(url)}&text=${e(text)}`,
      external: true,
    },
    {
      id: "pinterest",
      label: "Pinterest",
      href: `https://www.pinterest.com/pin/create/button/?url=${e(url)}&description=${e(text)}`,
      external: true,
    },
    // "sms:?&body=" is the form both iOS and Android accept.
    { id: "sms", label: "Text message", href: `sms:?&body=${e(withUrl)}`, external: false },
  ];
}

/** The message shared with a tree's join link. */
export function treeShareContent(url: string, treeName: string): ShareContent {
  return {
    url,
    title: `Join our family tree on FamilyForest`,
    text: `Join our family tree “${treeName}” on FamilyForest`,
  };
}
