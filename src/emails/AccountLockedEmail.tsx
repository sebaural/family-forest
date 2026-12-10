import { Button, Text } from "react-email";
import { buttonStyle, EmailLayout, textStyle } from "./Layout";

export interface AccountLockedEmailProps {
  name: string | null;
  /** e.g. "January 8, 2028" */
  deleteAt: string;
  pricingUrl: string;
}

export default function AccountLockedEmail({ name, deleteAt, pricingUrl }: AccountLockedEmailProps) {
  return (
    <EmailLayout preview={`Your FamilyForest account is read-only until you upgrade.`}>
      <Text style={textStyle}>{name ? `Hi ${name},` : "Hi,"}</Text>
      <Text style={textStyle}>
        Your free year on FamilyForest has ended, so your account is now <strong>read-only</strong>. You can
        still open your family trees, but nobody can change the trees you own.
      </Text>
      <Text style={textStyle}>
        Upgrade before <strong>{deleteAt}</strong> to keep everything. After that date your account and the
        trees you own are deleted for good.
      </Text>
      <Button href={pricingUrl} style={buttonStyle}>
        Upgrade now
      </Button>
    </EmailLayout>
  );
}

AccountLockedEmail.PreviewProps = {
  name: "Ana",
  deleteAt: "January 8, 2028",
  pricingUrl: "http://localhost:3000/pricing",
} satisfies AccountLockedEmailProps;
