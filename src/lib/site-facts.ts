import { FREE_TERM_DAYS, GRACE_DAYS, REMINDER_DAYS } from "@/lib/account-lifecycle";
import { PLAN_LIMITS } from "@/lib/plan-limits";

// What the site tells search engines and AI assistants about FamilyForest. The home
// page FAQ, its structured data and /llms.txt all read this file, so they can't
// disagree. Every statement must be true of the code: update it when the product changes.
// Server only: plan-limits imports the database client.

const free = PLAN_LIMITS.FREE;
const freeTerm = FREE_TERM_DAYS === 365 ? "first year" : `first ${FREE_TERM_DAYS} days`;
const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const reminders = `${REMINDER_DAYS.slice(0, -1).join(", ")} and ${REMINDER_DAYS[REMINDER_DAYS.length - 1]}`;

export const SITE_NAME = "FamilyForest";

export const SITE_SUMMARY =
  "FamilyForest is a private online family tree maker. Build an interactive tree, invite relatives to add what they know, and export it as PDF, SVG or JPEG.";

export const FREE_OFFER = `Free for the ${freeTerm}: ${count(free.trees, "tree")}, up to ${free.members} people and ${count(free.collaborators, "editor")} per tree. No card needed.`;

export const AFTER_FREE_TERM = `After the ${freeTerm}, an account needs a paid plan. Without one it becomes read-only for ${GRACE_DAYS} days and is then deleted, together with the trees it owns. We email you ${reminders} days before the ${freeTerm} ends. The paid Family plan, with unlimited trees and members, isn't available yet.`;

export const SITE_FEATURES = [
  "Interactive family tree graph with generation lanes and colour-coded relationship lines",
  "Searchable list of everyone in the tree",
  "Parents, children, spouses, partners and divorced couples",
  "Dates, birthplaces, biographies and photos for each person",
  "Invitations by email or join link, with Owner, Editor and Viewer roles",
  "Owner approval for new people, and an activity log of changes",
  "Export as SVG or JPEG, and as PDF for Owners and Editors",
  "Light and dark themes, on phones and computers",
];

export const SITE_FAQ: { question: string; answer: string }[] = [
  { question: "What is FamilyForest?", answer: `${SITE_SUMMARY} It runs in your web browser, on a phone or a computer.` },
  { question: "Is FamilyForest free?", answer: FREE_OFFER },
  { question: `What happens after the free ${freeTerm.replace("first ", "")}?`, answer: AFTER_FREE_TERM },
  {
    question: "Who can see my family tree?",
    answer:
      "Trees aren't public. You choose who joins: invite people yourself, or approve those who ask through your join link. Our Privacy Policy explains what we store and why.",
  },
  {
    question: "How do I invite relatives to my family tree?",
    answer:
      "Send an email invitation or share a join link. Editors can add and change people; Viewers can look around the tree. As the Owner, you approve anyone you didn't invite yourself.",
  },
  {
    question: "Can I export or print my family tree?",
    answer:
      "Yes. Everyone with access can download the tree as an SVG or JPEG image. Owners and Editors can also download a PDF, ready to print.",
  },
  {
    question: "Can I try it without an account?",
    answer:
      "Yes. The live demo opens a sample family tree in your browser. You can add people, link them and export the tree without signing up.",
  },
  {
    question: "How do I delete my family tree or account?",
    answer:
      "The Owner can delete a tree from its menu. You can delete your account in Settings, which also deletes every tree you own. Deletion is permanent.",
  },
];
