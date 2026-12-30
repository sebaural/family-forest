import { AnalyticsOptOut } from "@/components/analytics/AnalyticsOptOut";
import { InfoLink, InfoList, InfoPage, InfoSection, SupportEmail } from "@/components/landing/InfoPage";
import { env } from "@/env";
import { FREE_TERM_DAYS, GRACE_DAYS } from "@/lib/account-lifecycle";
import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata({
  title: "Privacy Policy · FamilyForest",
  description:
    "What FamilyForest stores about you and your family tree, why, who can see it, and how to correct or remove it.",
  path: "/privacy",
});

// Every statement here describes what the code does. Update it when data, providers or retention change.
export default function PrivacyPage() {
  return (
    <InfoPage
      title="Privacy Policy"
      updated="December 29, 2026"
      intro="Family history is personal. This page explains what FamilyForest stores, why, who can see it, and how you can remove it."
    >
      <InfoSection title="What we store">
        <InfoList>
          <li>
            <strong>Your account:</strong> your name, email address, profile picture and notification settings, plus
            your date of birth, gender, birthplace and bio if you add them. Your profile details also appear on your
            own person in the trees you belong to, where others with access can see them. If
            you use a password, we store only a scrambled (hashed) version. If you sign in with Google, we store
            the sign-in details Google gives us.
          </li>
          <li>
            <strong>Your devices:</strong> the browser type, IP address and times of each sign-in, so you can
            review your sessions in Settings and sign devices out.
          </li>
          <li>
            <strong>Your family trees:</strong> what you and your collaborators add about people: names, birth and
            death dates, birthplaces, gender, biographies, photos and relationships.
          </li>
          <li>
            <strong>Sharing:</strong> the email addresses you invite, who has access to each tree, and an activity
            log of who changed what in it, which the tree&apos;s Owner can see.
          </li>
        </InfoList>
      </InfoSection>

      <InfoSection title="How we use it">
        <p>
          We use this information to run FamilyForest: to sign you in, show and share your trees, keep accounts
          secure, and send emails about your account and trees. You can turn off the optional emails in Settings.
        </p>
        <p>
          We show no ads and use no advertising trackers. We use Google Analytics to see how our
          public pages (home, pricing, demo, privacy, data and contact) are used. It doesn&apos;t run on your family
          trees, your settings, or the sign-in, invitation and password pages.
        </p>
      </InfoSection>

      <InfoSection title="Who can see your trees">
        <p>
          Trees are private. A tree is visible to its owner and to the people who have been given access. A join
          link lets someone ask for access; the owner has to approve them first.
        </p>
        <p>
          Photos are stored at web addresses that aren&apos;t listed anywhere, but they aren&apos;t password-protected:
          anyone who has the exact link to a photo can open it.
        </p>
      </InfoSection>

      <InfoSection title="Services that help us run FamilyForest">
        <p>These companies process data for us, only as needed for the job listed:</p>
        <InfoList>
          <li>
            <strong>Vercel:</strong> hosts the website and app
          </li>
          <li>
            <strong>Supabase:</strong> database and live updates between collaborators
          </li>
          <li>
            <strong>Cloudflare:</strong> photo storage
          </li>
          <li>
            <strong>Resend:</strong> sends our emails
          </li>
          <li>
            <strong>Google:</strong> sign-in, only if you choose to sign in with Google; and Tag Manager and
            Analytics on our public pages, unless you turn analytics off
          </li>
        </InfoList>
        <p>They may process data in countries other than yours.</p>
      </InfoSection>

      <InfoSection title="Cookies and browser storage">
        <p>
          We use cookies to keep you signed in. Your browser also stores display preferences, such as the light or dark theme,
          and your choice about analytics.
        </p>
        <p>
          Google Analytics cookies (their names start with <code>_ga</code>) are set when you visit our
          public pages. You can turn analytics off here at any time, which also removes those cookies.
        </p>
        {env.NEXT_PUBLIC_GTM_ID && <AnalyticsOptOut />}
      </InfoSection>

      <InfoSection title="How long we keep it">
        <p>
          We keep your data while your account exists. Accounts are free for {FREE_TERM_DAYS} days. After that, an
          account without a paid plan becomes read-only for {GRACE_DAYS} days and is then deleted, together with
          the trees it owns. We email reminders 30, 7 and 1 days before the free year ends.
        </p>
        <p>
          You can delete your account sooner at any time. Our providers&apos; backups may hold deleted data for a
          limited time afterwards. See <InfoLink href="/data">Export or delete your data</InfoLink> for what is
          removed and what stays.
        </p>
      </InfoSection>

      <InfoSection title="Information about your relatives">
        <p>
          A family tree describes other people, some of them living and some of them children. Please add details
          about living people only if they would be comfortable with it, and take extra care with children.
        </p>
        <p>
          If someone has added information about you and you want it corrected or removed, ask the tree&apos;s owner,
          or contact us at <SupportEmail />.
        </p>
      </InfoSection>

      <InfoSection title="Your choices and rights">
        <p>
          You can view and correct your details in the app, export your tree as an image, and delete your account
          yourself. Depending on where you live, you may also have the right to ask for a copy of your data, to
          object to how it is used, or to complain to your data protection authority.
        </p>
      </InfoSection>

      <InfoSection title="Changes and contact">
        <p>
          If this policy changes, we will update this page and the date at the top. For privacy questions or
          requests, contact FamilyForest at <SupportEmail />.
        </p>
      </InfoSection>
    </InfoPage>
  );
}
