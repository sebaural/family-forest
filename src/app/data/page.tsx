import { InfoLink, InfoList, InfoPage, InfoSection, SupportEmail } from "@/components/landing/InfoPage";
import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata({
  title: "Export or delete your data · FamilyForest",
  description:
    "How to download your family tree from FamilyForest as a PDF, SVG or JPEG, and how to delete people, trees or your whole account.",
  path: "/data",
});

export default function DataPage() {
  return (
    <InfoPage
      title="Export or delete your data"
      intro="Your family history is yours. You can take a picture of your tree with you, or remove your data, whenever you like."
    >
      <InfoSection id="export" title="Export your tree">
        <p>You can download any tree you have access to as a picture that looks just like it does in the app:</p>
        <ol className="list-decimal space-y-2 pl-5 marker:font-medium marker:text-emerald-600">
          <li>
            Open the tree from <InfoLink href="/dashboard">your trees</InfoLink>. It opens in the Graph view.
          </li>
          <li>
            Open the <strong>Export tree</strong> menu (on a phone, the ⋮ menu).
          </li>
          <li>
            Choose <strong>SVG image</strong> (stays sharp at any size), <strong>JPEG image</strong> (easy to share
            and open anywhere) or, for Owners and Editors, <strong>PDF</strong> (ready to print).
          </li>
        </ol>
        <p>
          The picture covers the whole tree, in the light or dark theme you are using. It&apos;s a picture, so it
          doesn&apos;t include details that aren&apos;t shown on the cards, such as biographies.
        </p>
      </InfoSection>

      <InfoSection id="delete" title="Delete your data">
        <InfoList>
          <li>
            <strong>One person:</strong> open them in the tree and choose Delete member. Owners and Editors can do
            this.
          </li>
          <li>
            <strong>A whole tree:</strong> choose Delete tree in the tree&apos;s menu. Only its owner can do this.
            Everyone it was shared with loses access.
          </li>
          <li>
            <strong>Your account:</strong> go to <InfoLink href="/settings/danger">Settings › Danger zone</InfoLink>{" "}
            and choose Delete my account. This also deletes every tree you own, with its people, photos and
            history.
          </li>
        </InfoList>
        <p>
          <strong>Deletion is permanent and we can&apos;t undo it.</strong> Export your trees first if you want to
          keep a picture of them.
        </p>
      </InfoSection>

      <InfoSection id="what-stays" title="What stays after you delete your account">
        <p>Trees that belong to other people stay with them. They may still contain:</p>
        <InfoList>
          <li>your entry as a family member</li>
          <li>people, photos and details you added</li>
          <li>
            past activity log entries, which the tree&apos;s Owner can see, and invitations that mention your name or
            email address
          </li>
        </InfoList>
        <p>
          To have these removed, ask the tree&apos;s owner, or contact us at <SupportEmail />.
        </p>
      </InfoSection>
    </InfoPage>
  );
}
