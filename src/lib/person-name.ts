/** The parts of a person's name. Accounts and family members share the shape. */
export interface NameParts {
  firstName: string;
  middleName: string | null;
  lastName: string;
}

/** "John Michael Pereira": the parts that are set, separated by single spaces. */
export function joinName({ firstName, middleName, lastName }: NameParts): string {
  return [firstName, middleName, lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
}

/**
 * Splits a name that is only known as one text (Google accounts): the last word
 * is the surname, the rest the first name. Middle names aren't guessed.
 */
export function splitName(name: string | null | undefined): NameParts {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return { firstName: words[0] ?? "", middleName: null, lastName: "" };
  return { firstName: words.slice(0, -1).join(" "), middleName: null, lastName: words[words.length - 1] };
}

/** An account's name parts; split from its full name when it has none stored. */
export function accountName(user: {
  name: string | null;
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;
}): NameParts {
  if (!user.firstName) return splitName(user.name);
  return { firstName: user.firstName, middleName: user.middleName, lastName: user.lastName ?? "" };
}

/** What `accountName` needs from a User row. */
export const ACCOUNT_NAME_SELECT = {
  name: true,
  firstName: true,
  middleName: true,
  lastName: true,
} as const;
