import { Button, Text } from "react-email";
import { buttonStyle, EmailLayout, textStyle } from "./Layout";

export interface AccountExpiringEmailProps {
  name: string | null;
  daysLeft: number;
  /** e.g. "December 9, 2027" */
  freeUntil: string;
  pricingUrl: string;
}

export default function AccountExpiringEmail({
  name,
  daysLeft,
  freeUntil,
  pricingUrl,
}: AccountExpiringEmailProps) {
  const when = daysLeft <= 1 ? "tomorrow" : `in ${daysLeft} days`;
  return (
    <EmailLayout preview={`Your free year on FamilyForest ends ${when}.`}>
      <Text style={textStyle}>{name ? `Hi ${name},` : "Hi,"}</Text>
      <Text style={textStyle}>
        Your free year on FamilyForest ends <strong>{when}</strong>, on {freeUntil}. After that your account
        becomes read-only for 30 days: you can still see your family trees, but not change them. If you
        haven&apos;t upgraded by then, the account and the trees you own are deleted.
      </Text>
      <Text style={textStyle}>Upgrade to keep building your tree.</Text>
      <Button href={pricingUrl} style={buttonStyle}>
        See plans
      </Button>
    </EmailLayout>
  );
}

AccountExpiringEmail.PreviewProps = {
  name: "Ana",
  daysLeft: 7,
  freeUntil: "December 9, 2027",
  pricingUrl: "http://localhost:3000/pricing",
} satisfies AccountExpiringEmailProps;
