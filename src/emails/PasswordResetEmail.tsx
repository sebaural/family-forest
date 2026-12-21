import { Button, Text } from "react-email";
import { buttonStyle, EmailLayout, mutedStyle, textStyle } from "./Layout";

export interface PasswordResetEmailProps {
  name: string | null;
  resetUrl: string;
  ttlMinutes: number;
}

export default function PasswordResetEmail({ name, resetUrl, ttlMinutes }: PasswordResetEmailProps) {
  return (
    <EmailLayout preview="Reset your FamilyForest password.">
      <Text style={textStyle}>{name ? `Hi ${name},` : "Hi,"}</Text>
      <Text style={textStyle}>
        Someone asked to reset the password for your FamilyForest account. Use the button below to
        choose a new one. The link works once and expires in {ttlMinutes} minutes.
      </Text>
      <Button href={resetUrl} style={buttonStyle}>
        Reset password
      </Button>
      <Text style={{ ...mutedStyle, marginTop: "16px" }}>
        If you didn&apos;t ask for this, you can ignore this email. Your password stays the same.
      </Text>
    </EmailLayout>
  );
}

PasswordResetEmail.PreviewProps = {
  name: "Ada",
  resetUrl: "http://localhost:3000/auth/reset-password?token=example",
  ttlMinutes: 60,
} satisfies PasswordResetEmailProps;
