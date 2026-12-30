import {
  InfoLink,
  InfoList,
  InfoPage,
  InfoSection,
  SupportEmail,
  supportEmail,
} from "@/components/landing/InfoPage";
import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata({
  title: "Contact and support · FamilyForest",
  description:
    "Get help with FamilyForest, the private online family tree maker: your account, your family trees, invitations and privacy requests.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <InfoPage
      title="Contact and support"
      intro="Questions, problems or a privacy request? Here is how to get help."
    >
      <InfoSection title="Email us">
        {supportEmail ? (
          <>
            <p>
              Write to <SupportEmail />. It helps if you include:
            </p>
            <InfoList>
              <li>the email address of your FamilyForest account</li>
              <li>what you were trying to do, and what happened instead</li>
              <li>the device and browser you use, and a screenshot if you have one</li>
            </InfoList>
            <p>Never send us your password. We will never ask for it.</p>
          </>
        ) : (
          <p>Our support email isn&apos;t available yet. In the meantime, the links below cover the most common needs.</p>
        )}
      </InfoSection>

      <InfoSection title="Quick help">
        <InfoList>
          <li>
            Can&apos;t sign in? <InfoLink href="/auth/forgot-password">Reset your password</InfoLink>.
          </li>
          <li>
            Want a picture of your tree, or to remove your data?{" "}
            <InfoLink href="/data">Export or delete your data</InfoLink>.
          </li>
          <li>
            Wondering what we store and who sees it? Read our <InfoLink href="/privacy">Privacy Policy</InfoLink>.
          </li>
          <li>
            Need access to a relative&apos;s tree? Ask its owner to invite you or send you a join link.
          </li>
        </InfoList>
      </InfoSection>
    </InfoPage>
  );
}
